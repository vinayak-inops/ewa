import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { Check, ChevronDown, Search, X } from "lucide-react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { useSelector } from "react-redux"
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const MON_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const DOW_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const ATTENDANCE_URL = process.env.EXPO_PUBLIC_ATTENDANCE_SEARCH_URL ?? "muster/muster/search"

// ── Types ─────────────────────────────────────────────────────────────────────

interface FormErrors {
  attendanceDate?: string
  typeOfMovement?: string
  punchedTimeStr?: string
  remarks?: string
}

interface Props {
  onClose: () => void
  prefillEmployeeId?: string
  prefillDate?: string
  onSuccess?: () => void
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function thirtyDaysAgoStr() {
  const d = new Date(); d.setDate(d.getDate() - 30)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function nowTimeStr() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

function formatDisplayDate(iso: string) {
  if (!iso) return ""
  const [yyyy, mm, dd] = iso.split("-")
  if (!yyyy || !mm || !dd) return iso
  return `${dd} ${MON_SHORT[parseInt(mm, 10) - 1]} ${yyyy}`
}

function formatDayLabel(iso: string) {
  if (!iso) return ""
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return formatDisplayDate(iso)
  return `${String(d.getDate()).padStart(2,"0")} ${MON_SHORT[d.getMonth()]}, ${DOW_SHORT[d.getDay()]}`
}

function dateDiffHelp(attDate: string, punchDate: string): { text: string; warn: boolean } {
  if (!attDate || !punchDate || attDate === punchDate) return { text: "Same as attendance date", warn: false }
  const a = new Date(attDate), p = new Date(punchDate)
  const diff = Math.round((p.getTime() - a.getTime()) / 86400000)
  if (diff === 1) return { text: "Day after attendance date (e.g. night shift)", warn: false }
  return { text: "Different from attendance date — please check", warn: true }
}

function getInitials(id: string) {
  if (!id) return "?"
  const parts = id.trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return id.slice(0, 2).toUpperCase()
}

function validate(fields: {
  attendanceDate: string; typeOfMovement: string; punchedTimeStr: string; remarks: string
}): FormErrors {
  const e: FormErrors = {}
  if (!fields.attendanceDate) e.attendanceDate = "Attendance date is required"
  else {
    const selected = new Date(fields.attendanceDate)
    const today = new Date(); today.setHours(23, 59, 59, 999)
    const limit = new Date(); limit.setDate(limit.getDate() - 30)
    if (selected > today) e.attendanceDate = "Attendance date cannot be in the future"
    else if (selected < limit) e.attendanceDate = "Attendance date cannot be more than 30 days old"
  }
  if (!fields.typeOfMovement) e.typeOfMovement = "Type of movement is required"
  if (!fields.punchedTimeStr || !/^\d{2}:\d{2}/.test(fields.punchedTimeStr)) e.punchedTimeStr = "Enter a valid punched time (HH:mm)"
  if (!fields.remarks.trim()) e.remarks = "Remarks are required"
  else if (fields.remarks.trim().length < 10) e.remarks = "Remarks must be at least 10 characters"
  else if (fields.remarks.trim().length > 500) e.remarks = "Remarks must not exceed 500 characters"
  return e
}

// ── Date Picker ───────────────────────────────────────────────────────────────

function DatePickerModal({ visible, onClose, onSelect, minDate, maxDate, title, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void
  minDate?: string; maxDate?: string; title: string; selected: string
}) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  const minObj = useMemo(() => { const d = minDate ? new Date(minDate) : new Date(0); d.setHours(0,0,0,0); return d }, [minDate])
  const maxObj = useMemo(() => { const d = maxDate ? new Date(maxDate) : new Date(9999,11,31); d.setHours(23,59,59,999); return d }, [maxDate])

  const days = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate()
    const today = new Date(); today.setHours(0,0,0,0)
    return Array.from({ length: count }, (_, i) => {
      const d = i + 1
      const date = new Date(year, month, d); date.setHours(0,0,0,0)
      return { d, disabled: date < minObj || date > maxObj, isToday: date.getTime() === today.getTime() }
    })
  }, [year, month, minObj, maxObj])

  const blanks = Array(new Date(year, month, 1).getDay()).fill(null)
  const prev = () => month === 0 ? (setMonth(11), setYear(y => y - 1)) : setMonth(m => m - 1)
  const next = () => month === 11 ? (setMonth(0), setYear(y => y + 1)) : setMonth(m => m + 1)

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.45)", alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }} onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()} style={{ backgroundColor: "#fff", borderRadius: 20, width: "100%", maxWidth: 340, overflow: "hidden" }}>
          <View style={{ backgroundColor: "#14213a", paddingHorizontal: 14, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}>
                <X size={13} color="#fff" />
              </View>
            </TouchableOpacity>
          </View>
          <View style={{ padding: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <TouchableOpacity onPress={prev} style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" }}>
                <ChevronDown size={14} color="#374151" style={{ transform: [{ rotate: "90deg" }] }} />
              </TouchableOpacity>
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#0f172a" }}>{MONTHS[month]} {year}</Text>
              <TouchableOpacity onPress={next} style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" }}>
                <ChevronDown size={14} color="#374151" style={{ transform: [{ rotate: "-90deg" }] }} />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: "row", marginBottom: 4 }}>
              {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                <View key={d} style={{ flex: 1, alignItems: "center" }}>
                  <Text style={{ fontSize: 10, fontWeight: "700", color: "#94a3b8" }}>{d}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {blanks.map((_, i) => <View key={`b${i}`} style={{ width: "14.285%" }} />)}
              {days.map(({ d, disabled, isToday }) => {
                const iso = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
                const sel = iso === selected
                return (
                  <View key={d} style={{ width: "14.285%", alignItems: "center", paddingVertical: 2 }}>
                    <TouchableOpacity
                      disabled={disabled}
                      onPress={() => { onSelect(iso); onClose() }}
                      style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: sel ? "#14213a" : isToday ? "#e8f3ec" : "transparent", opacity: disabled ? 0.25 : 1 }}
                    >
                      <Text style={{ fontSize: 11, color: sel ? "#fff" : isToday ? "#1f6b3f" : "#374151", fontWeight: sel ? "700" : "400" }}>{d}</Text>
                    </TouchableOpacity>
                  </View>
                )
              })}
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

// ── Picker Modal ──────────────────────────────────────────────────────────────

function PickerModal({ visible, onClose, title, options, onSelect, selectedValue, loading }: {
  visible: boolean; onClose: () => void; title: string
  options: { value: string; label: string }[]
  onSelect: (value: string) => void
  selectedValue: string; loading?: boolean
}) {
  const [search, setSearch] = useState("")
  const filtered = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase()) ||
    o.value.toLowerCase().includes(search.toLowerCase())
  )
  useEffect(() => { if (!visible) setSearch("") }, [visible])

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "70%" }}>
          <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: "#e2e8f0", alignSelf: "center", marginTop: 10, marginBottom: 4 }} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: "#0f172a" }}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" }}>
                <X size={13} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>
          <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}>
            <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#f8fafc", borderRadius: 8, borderWidth: 1, borderColor: "#e2e8f0", paddingHorizontal: 10, height: 38, gap: 8 }}>
              <Search size={13} color="#9ca3af" />
              <TextInput value={search} onChangeText={setSearch} placeholder="Search..." placeholderTextColor="#9ca3af"
                style={{ flex: 1, fontSize: 13, color: "#0f172a" }} />
            </View>
          </View>
          {loading ? (
            <View style={{ paddingVertical: 32, alignItems: "center" }}>
              <ActivityIndicator size="small" color="#14213a" />
              <Text style={{ fontSize: 12, color: "#9ca3af", marginTop: 6 }}>Loading...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <View style={{ paddingVertical: 32, alignItems: "center" }}>
              <Text style={{ fontSize: 12, color: "#9ca3af" }}>No options found</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={item => item.value}
              style={{ maxHeight: 300 }}
              renderItem={({ item }) => {
                const sel = item.value === selectedValue
                return (
                  <TouchableOpacity
                    onPress={() => { onSelect(item.value); onClose() }}
                    style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: "#f8fafc", backgroundColor: sel ? "#f0f4ff" : "transparent" }}
                  >
                    <Text style={{ fontSize: 13, color: sel ? "#14213a" : "#374151", fontWeight: sel ? "700" : "400", flex: 1 }}>{item.label}</Text>
                    {sel && <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: "#14213a", alignItems: "center", justifyContent: "center" }}><Check size={10} color="#fff" /></View>}
                  </TouchableOpacity>
                )
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  )
}

// ── Field pieces ──────────────────────────────────────────────────────────────

function FieldLabel({ text, required = true }: { text: string; required?: boolean }) {
  return (
    <Text style={{ fontSize: 12, fontWeight: "500", color: "#1b2333", marginBottom: 6 }}>
      {text}{required && <Text style={{ color: "#c53030" }}> *</Text>}
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text style={{ marginTop: 4, fontSize: 11, color: "#b91c1c" }}>{msg}</Text>
}

// ── Input row: icon (green) + content ─────────────────────────────────────────

function InputRow({ icon, children, error }: { icon: React.ReactNode; children: React.ReactNode; error?: boolean }) {
  return (
    <View style={{
      flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderRadius: 10, paddingHorizontal: 12,
      borderColor: error ? "#fca5a5" : "#e7eaf0",
      backgroundColor: error ? "#fff5f5" : "#fff",
    }}>
      {icon}
      {children}
    </View>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function PunchFormPopup({ onClose, prefillEmployeeId = "", prefillDate = "", onSuccess }: Props) {
  const insets = useSafeAreaInsets()
  const jwtEmployeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const employeeID = prefillEmployeeId || jwtEmployeeId
  const initials = getInitials(employeeID)

  const [attendanceDate, setAttendanceDate] = useState(prefillDate || todayStr())
  const [typeOfMovement, setTypeOfMovement] = useState("")
  const [punchedDate, setPunchedDate] = useState(prefillDate || todayStr())
  const [punchedTimeStr, setPunchedTimeStr] = useState("")
  const [inOut, setInOut] = useState<"I" | "O">("I")
  const [remarks, setRemarks] = useState("")
  const [missingHint, setMissingHint] = useState<{ dir: "I" | "O"; dayLabel: string } | null>(null)

  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [successData, setSuccessData] = useState<{ employeeID: string; attendanceDate: string } | null>(null)
  const [currentTime, setCurrentTime] = useState(nowTimeStr())

  const [showAttendancePicker, setShowAttendancePicker] = useState(false)
  const [showPunchedDatePicker, setShowPunchedDatePicker] = useState(false)
  const [showMovementPicker, setShowMovementPicker] = useState(false)

  const pulseAnim = useRef(new Animated.Value(0)).current

  // Update clock every 30s for transaction time display
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(nowTimeStr()), 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (prefillDate) { setAttendanceDate(prefillDate); setPunchedDate(prefillDate) }
  }, [prefillDate])

  // ── Fetch recent attendance for "Forgot punch" feature ───────────────────────
  const currentMonth = new Date().getMonth() + 1
  const { data: attendanceData } = useGetRequest<any[]>({
    url: ATTENDANCE_URL, method: "POST",
    data: [{ field: "month", value: currentMonth, operator: "eq" }],
    enabled: Boolean(tenantCode),
  })

  const handleForgotPunch = () => {
    if (!Array.isArray(attendanceData)) { setShowAttendancePicker(true); return }
    // Find most recent day with a missing punch
    const today = new Date()
    for (let daysBack = 0; daysBack < 30; daysBack++) {
      const d = new Date(today); d.setDate(d.getDate() - daysBack)
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`
      const record = attendanceData.find((r: any) => {
        const dk = (r.date || r.attendanceDate || "").slice(0, 10)
        return dk === key
      }) as any
      if (record) {
        const pd = record.punchDetails
        const inPunches = Array.isArray(pd?.inPunches) ? pd.inPunches : []
        const outPunches = Array.isArray(pd?.outPunches) ? pd.outPunches : []
        const missingIn = inPunches.length === 0
        const missingOut = outPunches.length === 0
        if (missingIn || missingOut) {
          const dir = missingIn ? "I" : "O"
          setAttendanceDate(key)
          setPunchedDate(key)
          setInOut(dir)
          setMissingHint({ dir, dayLabel: formatDayLabel(key) })
          return
        }
      }
    }
    setShowAttendancePicker(true)
  }

  const handleAttendanceChange = (iso: string) => {
    setAttendanceDate(iso)
    setPunchedDate(iso)
    setMissingHint(null)
    if (submitted) setErrors(p => ({ ...p, attendanceDate: undefined }))
  }

  // ── Fetch reasonCodes ────────────────────────────────────────────────────────
  const { data: orgData, loading: orgLoading } = useGetRequest<any[]>({
    url: "organization/search", method: "POST",
    data: [{ field: "tenantCode", operator: "eq", value: tenantCode }],
    enabled: Boolean(tenantCode),
  })

  const reasonCodes = useMemo((): { value: string; label: string }[] => {
    if (!Array.isArray(orgData) || orgData.length === 0) return []
    const codes = orgData[0]?.reasonCodes
    if (!Array.isArray(codes)) return []
    return codes.map((r: any) => ({ value: r.reasonCode ?? "", label: r.reasonName ?? r.reasonCode ?? "" }))
  }, [orgData])

  // ── Pulse animation ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!showSuccess) return
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [showSuccess])

  // ── POST ─────────────────────────────────────────────────────────────────────
  const { post, loading: posting } = usePostRequest<any>({
    url: "forgotPunchApplication",
    onSuccess: () => setShowSuccess(true),
    onError: (err) => setErrors(p => ({ ...p, remarks: (err as any)?.message || "Submission failed. Please try again." })),
  })

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate({ attendanceDate, typeOfMovement, punchedTimeStr, remarks })
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSuccessData({ employeeID, attendanceDate: formatDisplayDate(attendanceDate) })

    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const yyyy = ist.getFullYear(), mm = pad(ist.getMonth() + 1), dd = pad(ist.getDate())
    const hh = pad(ist.getHours()), mi = pad(ist.getMinutes()), ss = pad(ist.getSeconds())
    const txTime = nowTimeStr()
    const punchedTimeFull = punchedTimeStr.length === 5 ? `${punchedTimeStr}:00` : punchedTimeStr
    const transTimeFull = `${txTime}:00`

    post({
      tenant: tenantCode, action: "insert", id: null, event: "application",
      collectionName: "forgotPunchApplication",
      data: {
        tenantCode, organizationCode: tenantCode,
        workflowName: "forgotPunch Application",
        stateEvent: "NEXT", workflowState: "INITIATED",
        uploadedBy: jwtEmployeeId, createdBy: jwtEmployeeId,
        createdOn: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        uploadTime: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        appliedDate: `${yyyy}-${mm}-${dd}`,
        employeeID, attendanceDate,
        punchedTime: `${punchedDate}T${punchedTimeFull}`,
        transactionTime: `${attendanceDate}T${transTimeFull}`,
        inOut, typeOfMovement, remarks: remarks.trim(),
        isDeleted: false,
      },
    })
  }

  const handleClose = () => { setErrors({}); setSubmitted(false); onClose() }

  const dateHelp = dateDiffHelp(attendanceDate, punchedDate)
  const movementLabel = reasonCodes.find(r => r.value === typeOfMovement)?.label || typeOfMovement
  const hasErrors = submitted && Object.values(errors).some(Boolean)

  // ── Success screen ───────────────────────────────────────────────────────────

  if (showSuccess) {
    const rippleScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.28] })
    const rippleOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.03] })
    return (
      <View style={{ flex: 1, backgroundColor: "#f3f5f9" }}>
        <StatusBar barStyle="light-content" backgroundColor="#14213a" />
        <SafeAreaView edges={["top"]} style={{ backgroundColor: "#14213a" }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 18 }}>
            <Pressable hitSlop={10} onPress={() => { setShowSuccess(false); onSuccess?.(); handleClose() }} style={{ marginRight: 12 }}>
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#fff" }}>Punch apply</Text>
              <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>Request submitted successfully</Text>
            </View>
          </View>
        </SafeAreaView>
        <ScrollView contentContainerStyle={{ padding: 20, alignItems: "center" }} showsVerticalScrollIndicator={false}>
          <View style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: "#1f6b3f", alignItems: "center", justifyContent: "center", marginBottom: 20, shadowColor: "#1f6b3f", shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}>
            <Animated.View pointerEvents="none" style={{ position: "absolute", width: 152, height: 152, borderRadius: 76, backgroundColor: "#9cc7ad", opacity: rippleOpacity, transform: [{ scale: rippleScale }] }} />
            <Ionicons name="checkmark" size={42} color="#fff" />
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: "#1b2333", textAlign: "center", marginBottom: 8 }}>Request Submitted</Text>
          <Text style={{ fontSize: 13, color: "#7a8499", textAlign: "center", lineHeight: 20, paddingHorizontal: 22, marginBottom: 24 }}>
            Your punch application has been submitted and is now pending approval.
          </Text>
          <View style={{ width: "100%", backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#e7eaf0", padding: 16 }}>
            {[
              { label: "Employee ID", value: successData?.employeeID || "—" },
              { label: "Attendance Date", value: successData?.attendanceDate || "—" },
              { label: "Punched Time", value: punchedTimeStr },
              { label: "In / Out", value: inOut === "I" ? "In (I)" : "Out (O)" },
            ].map((row, i, arr) => (
              <View key={row.label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: i < arr.length - 1 ? 1 : 0, borderBottomColor: "#f1f5f9" }}>
                <Text style={{ fontSize: 12, color: "#7a8499" }}>{row.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#14213a" }}>{row.value}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity
            style={{ marginTop: 20, width: "100%", backgroundColor: "#1f6b3f", borderRadius: 12, paddingVertical: 15, alignItems: "center" }}
            onPress={() => { setShowSuccess(false); onSuccess?.(); handleClose() }}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>Back to applications</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    )
  }

  // ── Form ─────────────────────────────────────────────────────────────────────

  return (
    <View style={{ flex: 1, backgroundColor: "#f3f5f9" }}>
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />

      {/* ── Header — same pattern as index.tsx ── */}
      <SafeAreaView edges={["top"]} style={{ backgroundColor: "#14213a" }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 18 }}>
          <Pressable hitSlop={10} onPress={handleClose} style={{ marginRight: 12 }}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "600", color: "#fff" }}>Punch apply</Text>
            <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>Fix a missed or wrong punch</Text>
          </View>
          <TouchableOpacity
            onPress={handleForgotPunch}
            style={{ backgroundColor: "#2a3a5c", paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20 }}
          >
            <Text style={{ color: "#fff", fontSize: 11, fontWeight: "600" }}>Forgot punch</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 20) + 80 }}
      >
        {/* ── Employee card ── */}
        <View style={{
          marginTop: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e7eaf0",
          borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
          shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1,
        }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#e8f3ec", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#1f6b3f", fontWeight: "700", fontSize: 13 }}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: "#1b2333" }}>{employeeID || "—"}</Text>
            <Text style={{ fontSize: 12, color: "#7a8499", marginTop: 1 }}>{tenantCode || "—"}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: "#e7eaf0", borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 }}>
            <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
            <Text style={{ fontSize: 11, fontWeight: "500", color: "#7a8499" }}>Auto</Text>
          </View>
        </View>

        {/* ── Punch details section ── */}
        <Text style={{ fontSize: 11, fontWeight: "700", letterSpacing: 0.6, color: "#7a8499", textTransform: "uppercase", marginTop: 20, marginBottom: 10 }}>
          Punch details
        </Text>

        <View style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#e7eaf0", borderRadius: 14, padding: 14, shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>

          {/* Attendance date */}
          <View style={{ marginBottom: 14 }}>
            <FieldLabel text="Attendance date" />
            <TouchableOpacity onPress={() => setShowAttendancePicker(true)} activeOpacity={0.75}>
              <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.attendanceDate}>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", color: attendanceDate ? "#1b2333" : "#9ca3af", paddingVertical: 12 }}>
                  {attendanceDate ? formatDayLabel(attendanceDate) : "Select date"}
                </Text>
                <ChevronDown size={14} color="#9ca3af" />
              </InputRow>
            </TouchableOpacity>
            <ErrText msg={errors.attendanceDate} />
          </View>

          {/* Type of movement */}
          <View style={{ marginBottom: 14 }}>
            <FieldLabel text="Type of movement" />
            <TouchableOpacity
              onPress={() => { if (reasonCodes.length > 0) setShowMovementPicker(true) }}
              activeOpacity={0.75}
            >
              <InputRow icon={<Ionicons name="pricetag-outline" size={16} color="#1f6b3f" />} error={!!errors.typeOfMovement}>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", color: movementLabel ? "#1b2333" : "#9ca3af", paddingVertical: 12 }} numberOfLines={1}>
                  {orgLoading ? "Loading..." : movementLabel || (reasonCodes.length === 0 ? "No reasons configured" : "Select reason")}
                </Text>
                {orgLoading ? <ActivityIndicator size="small" color="#14213a" /> : <ChevronDown size={14} color="#9ca3af" />}
              </InputRow>
            </TouchableOpacity>
            <ErrText msg={errors.typeOfMovement} />
          </View>

          {/* Punched date + time — 2 columns */}
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 0 }}>
            <View style={{ flex: 1 }}>
              <FieldLabel text="Punched date" />
              <TouchableOpacity onPress={() => setShowPunchedDatePicker(true)} activeOpacity={0.75}>
                <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />}>
                  <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", color: punchedDate ? "#1b2333" : "#9ca3af", paddingVertical: 12 }}>
                    {punchedDate ? formatDayLabel(punchedDate) : "Select date"}
                  </Text>
                  <ChevronDown size={14} color="#9ca3af" />
                </InputRow>
              </TouchableOpacity>
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel text="Punched time" />
              <InputRow icon={<Ionicons name="time-outline" size={16} color="#1f6b3f" />} error={!!errors.punchedTimeStr}>
                <TextInput
                  value={punchedTimeStr}
                  onChangeText={v => {
                    setPunchedTimeStr(v)
                    if (submitted) setErrors(p => ({ ...p, punchedTimeStr: /^\d{2}:\d{2}/.test(v) ? undefined : "Enter valid time" }))
                  }}
                  placeholder="18:00"
                  placeholderTextColor="#9ca3af"
                  keyboardType="numbers-and-punctuation"
                  style={{ flex: 1, fontSize: 14, fontWeight: "600", color: "#1b2333", paddingVertical: 12 }}
                />
              </InputRow>
              <ErrText msg={errors.punchedTimeStr} />
            </View>
          </View>

          {/* Date help text */}
          <Text style={{ fontSize: 11, color: dateHelp.warn ? "#b7791f" : "#7a8499", marginTop: 6, marginBottom: 14 }}>
            {dateHelp.text}
          </Text>

          {/* In / Out toggle */}
          <FieldLabel text="In / Out" />
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(["I", "O"] as const).map(v => {
              const active = inOut === v
              const isIn = v === "I"
              return (
                <TouchableOpacity
                  key={v}
                  onPress={() => { setInOut(v); setMissingHint(null) }}
                  activeOpacity={0.75}
                  style={{
                    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
                    paddingVertical: 12, borderRadius: 10, borderWidth: 1,
                    borderColor: active ? "#1f6b3f" : "#e7eaf0",
                    backgroundColor: active ? "#e8f3ec" : "#fff",
                  }}
                >
                  <Ionicons name={isIn ? "enter-outline" : "exit-outline"} size={16} color={active ? "#1f6b3f" : "#7a8499"} />
                  <Text style={{ fontSize: 14, fontWeight: "600", color: active ? "#1f6b3f" : "#1b2333" }}>
                    {isIn ? "In (I)" : "Out (O)"}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* "Picked for you" hint */}
          {missingHint && (
            <Text style={{ fontSize: 11, fontWeight: "600", color: "#1f6b3f", marginTop: 8 }}>
              Picked for you: your punch <Text style={{ color: "#c53030" }}>{missingHint.dir === "I" ? "in" : "out"}</Text> is{" "}
              <Text style={{ color: "#c53030" }}>missing</Text> on{" "}
              <Text style={{ color: "#3b5bdb" }}>{missingHint.dayLabel}</Text>
            </Text>
          )}

          {/* Transaction time — display only */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderTopColor: "#e7eaf0", marginTop: 14, paddingTop: 12 }}>
            <Ionicons name="time-outline" size={18} color="#1f6b3f" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#1b2333" }}>Transaction time</Text>
              <Text style={{ fontSize: 11, color: "#7a8499" }}>
                Set automatically <Text style={{ color: "#3b5bdb", fontStyle: "normal" }}>when you submit</Text>
              </Text>
            </View>
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#1b2333" }}>Today, {currentTime}</Text>
          </View>
        </View>

        {/* ── Remarks section ── */}
        <Text style={{ fontSize: 11, fontWeight: "700", letterSpacing: 0.6, color: "#7a8499", textTransform: "uppercase", marginTop: 20, marginBottom: 10 }}>
          Remarks
        </Text>

        <View style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#e7eaf0", borderRadius: 14, padding: 14, shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
          <FieldLabel text="Remarks" />
          <TextInput
            value={remarks}
            onChangeText={v => {
              setRemarks(v)
              if (submitted) {
                const e = !v.trim() ? "Remarks are required"
                  : v.trim().length < 10 ? "Minimum 10 characters"
                  : v.trim().length > 500 ? "Maximum 500 characters"
                  : undefined
                setErrors(p => ({ ...p, remarks: e }))
              }
            }}
            placeholder="E.g. Forgot to punch out at the main gate"
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            maxLength={500}
            style={{
              minHeight: 90, borderWidth: 1, borderRadius: 10, padding: 12,
              borderColor: errors.remarks ? "#fca5a5" : "#e7eaf0",
              backgroundColor: errors.remarks ? "#fff5f5" : "#f3f5f9",
              fontSize: 13, color: "#1b2333",
            }}
          />
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
            <ErrText msg={errors.remarks} />
            <Text style={{ fontSize: 11, color: remarks.length > 500 ? "#ef4444" : "#9ca3af", marginLeft: "auto" }}>
              {remarks.length} characters
            </Text>
          </View>
        </View>

        {/* Error summary */}
        {hasErrors && (
          <View style={{ marginTop: 12, backgroundColor: "#fff5f5", borderWidth: 1, borderColor: "#fecaca", borderRadius: 10, padding: 12 }}>
            {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
              <Text key={k} style={{ fontSize: 11, color: "#b91c1c", marginBottom: 2 }}>• {v}</Text>
            ))}
          </View>
        )}
      </ScrollView>

      {/* ── Fixed submit footer ── */}
      <SafeAreaView edges={["bottom"]} style={{ backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#e7eaf0" }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18 }}>
          <TouchableOpacity
            style={{ backgroundColor: "#1f6b3f", borderRadius: 12, paddingVertical: 15, alignItems: "center", justifyContent: "center", flexDirection: "row", opacity: posting ? 0.7 : 1 }}
            onPress={handleSubmit}
            disabled={posting}
          >
            {posting
              ? <><ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} /><Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>Submitting...</Text></>
              : <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>Submit request</Text>
            }
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Date pickers */}
      <DatePickerModal
        visible={showAttendancePicker} onClose={() => setShowAttendancePicker(false)}
        title="Attendance Date" selected={attendanceDate}
        minDate={thirtyDaysAgoStr()} maxDate={todayStr()}
        onSelect={handleAttendanceChange}
      />
      <DatePickerModal
        visible={showPunchedDatePicker} onClose={() => setShowPunchedDatePicker(false)}
        title="Punched Date" selected={punchedDate}
        minDate={thirtyDaysAgoStr()} maxDate={todayStr()}
        onSelect={v => setPunchedDate(v)}
      />
      <PickerModal
        visible={showMovementPicker} onClose={() => setShowMovementPicker(false)}
        title="Type of Movement"
        options={reasonCodes} selectedValue={typeOfMovement} loading={orgLoading}
        onSelect={v => { setTypeOfMovement(v); if (submitted) setErrors(p => ({ ...p, typeOfMovement: undefined })) }}
      />
    </View>
  )
}
