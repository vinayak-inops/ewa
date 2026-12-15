import PunchSubmitSuccess from "./punch-submit-success"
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
    if (selected > today) e.attendanceDate = "Attendance date cannot be in the future"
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-slate-900/50 justify-end">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="bg-white rounded-t-3xl">
          {/* Handle */}
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />

          {/* Header */}
          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-1">
            <Text className="text-base font-bold text-[#1b2333]">{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-7 h-7 rounded-full bg-slate-100 items-center justify-center">
                <X size={13} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>

          <View className="px-4 pb-7">
            {/* Month navigation */}
            <View className="flex-row items-center justify-between py-3.5">
              <TouchableOpacity onPress={prev} className="w-9 h-9 rounded-xl bg-[#f3f5f9] items-center justify-center">
                <View className="rotate-90">
                  <ChevronDown size={16} color="#1b2333" />
                </View>
              </TouchableOpacity>
              <Text className="text-[15px] font-bold text-[#1b2333]">{MONTHS[month]} {year}</Text>
              <TouchableOpacity onPress={next} className="w-9 h-9 rounded-xl bg-[#f3f5f9] items-center justify-center">
                <View className="-rotate-90">
                  <ChevronDown size={16} color="#1b2333" />
                </View>
              </TouchableOpacity>
            </View>

            {/* Day-of-week headers */}
            <View className="flex-row mb-1.5">
              {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                <View key={d} className="flex-1 items-center">
                  <Text className="text-[11px] font-semibold text-slate-400">{d}</Text>
                </View>
              ))}
            </View>

            {/* Day grid */}
            <View className="flex-row flex-wrap">
              {blanks.map((_, i) => <View key={`b${i}`} className="w-[14.285%]" />)}
              {days.map(({ d, disabled, isToday }) => {
                const iso = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
                const sel = iso === selected
                return (
                  <View key={d} className="w-[14.285%] items-center py-0.5">
                    <TouchableOpacity
                      disabled={disabled}
                      onPress={() => { onSelect(iso); onClose() }}
                      className={`w-9 h-9 rounded-full items-center justify-center ${sel ? "bg-[#1f6b3f]" : isToday ? "bg-[#e8f3ec]" : ""} ${disabled ? "opacity-30" : "opacity-100"}`}
                    >
                      <Text className={`text-[13px] ${sel ? "font-bold text-white" : isToday ? "font-bold text-[#1f6b3f]" : "font-normal text-[#1b2333]"}`}>
                        {d}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )
              })}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  )
}

// ── Time Picker Modal ─────────────────────────────────────────────────────────

function TimePickerModal({ visible, onClose, onSelect, value }: {
  visible: boolean; onClose: () => void
  onSelect: (time: string) => void; value: string
}) {
  const hours   = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"))
  const minutes = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"]

  const parseValue = (v: string) => {
    const [hh, mm] = v.split(":")
    const h24 = parseInt(hh || "0", 10)
    const rawMin = parseInt(mm || "0", 10)
    const nearestMin = minutes.reduce((a, b) =>
      Math.abs(parseInt(b) - rawMin) < Math.abs(parseInt(a) - rawMin) ? b : a
    )
    return {
      h12: String(h24 % 12 || 12).padStart(2, "0"),
      min: nearestMin,
      ampm: h24 >= 12 ? "PM" : "AM" as "AM" | "PM",
    }
  }

  const init = parseValue(value || "09:00")
  const [selHour, setSelHour] = useState(init.h12)
  const [selMin,  setSelMin]  = useState(init.min)
  const [ampm,    setAmpm]    = useState<"AM"|"PM">(init.ampm)

  useEffect(() => {
    if (!visible) return
    const p = parseValue(value || "09:00")
    setSelHour(p.h12); setSelMin(p.min); setAmpm(p.ampm)
  }, [visible])

  const handleConfirm = () => {
    const h = parseInt(selHour, 10)
    const h24 = ampm === "AM" ? (h === 12 ? 0 : h) : (h === 12 ? 12 : h + 12)
    onSelect(`${String(h24).padStart(2, "0")}:${selMin}`)
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-slate-900/50 justify-end">
        <View className="bg-white rounded-t-[20px]">
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />

          {/* Header */}
          <View className="flex-row items-center justify-between px-4 py-3.5 border-b border-slate-100">
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text className="text-sm text-[#7a8499]">Cancel</Text>
            </TouchableOpacity>
            <Text className="text-[15px] font-bold text-[#1b2333]">Select time</Text>
            <TouchableOpacity onPress={handleConfirm} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text className="text-sm font-bold text-[#1f6b3f]">Done</Text>
            </TouchableOpacity>
          </View>

          {/* AM / PM toggle */}
          <View className="flex-row self-center my-2.5 bg-slate-100 rounded-[10px] p-[3px]">
            {(["AM", "PM"] as const).map(p => (
              <TouchableOpacity
                key={p} onPress={() => setAmpm(p)}
                className={`py-[7px] px-9 rounded-lg items-center ${ampm === p ? "bg-white" : ""}`}
              >
                <Text className={`text-[13px] font-bold ${ampm === p ? "text-[#1b2333]" : "text-[#7a8499]"}`}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Two columns: Hours | Minutes */}
          <View className="flex-row justify-center px-3 pb-5 gap-1.5">
            {/* Hour column */}
            <View className="w-[90px]">
              <Text className="text-[10px] font-bold text-[#7a8499] uppercase tracking-wide mb-1 px-2.5">Hour</Text>
              <ScrollView className="max-h-[200px]" showsVerticalScrollIndicator={false}>
                {hours.map(h => {
                  const sel = h === selHour
                  return (
                    <TouchableOpacity
                      key={h} onPress={() => setSelHour(h)}
                      className={`py-[7px] px-2.5 rounded-lg flex-row justify-between items-center ${sel ? "bg-[#e8f3ec]" : ""}`}
                    >
                      <Text className={`text-sm ${sel ? "font-bold text-[#1f6b3f]" : "font-normal text-[#1b2333]"}`}>{h}</Text>
                      {sel && <Ionicons name="checkmark" size={14} color="#1f6b3f" />}
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </View>

            {/* Divider */}
            <View className="w-px bg-[#e7eaf0]" />

            {/* Minute column */}
            <View className="w-[90px]">
              <Text className="text-[10px] font-bold text-[#7a8499] uppercase tracking-wide mb-1 px-2.5">Minute</Text>
              <ScrollView className="max-h-[200px]" showsVerticalScrollIndicator={false}>
                {minutes.map(m => {
                  const sel = m === selMin
                  return (
                    <TouchableOpacity
                      key={m} onPress={() => setSelMin(m)}
                      className={`py-[7px] px-2.5 rounded-lg flex-row justify-between items-center ${sel ? "bg-[#e8f3ec]" : ""}`}
                    >
                      <Text className={`text-sm ${sel ? "font-bold text-[#1f6b3f]" : "font-normal text-[#1b2333]"}`}>{m}</Text>
                      {sel && <Ionicons name="checkmark" size={14} color="#1f6b3f" />}
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </View>
          </View>
        </View>
      </View>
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
      <View className="flex-1 bg-slate-900/50 justify-end">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="bg-white rounded-t-3xl max-h-[75%]">
          {/* Handle */}
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />

          {/* Header */}
          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-3">
            <Text className="text-base font-bold text-[#1b2333]">{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-7 h-7 rounded-full bg-slate-100 items-center justify-center">
                <X size={13} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View className="px-4 pb-2.5">
            <View className="flex-row items-center bg-[#f3f5f9] rounded-xl px-3 h-[42px] gap-2">
              <Search size={14} color="#94a3b8" />
              <TextInput
                value={search} onChangeText={setSearch}
                placeholder="Search..." placeholderTextColor="#94a3b8"
                className="flex-1 text-sm text-[#1b2333]"
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch("")} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                  <X size={13} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* List */}
          {loading ? (
            <View className="py-10 items-center">
              <ActivityIndicator size="small" color="#1f6b3f" />
              <Text className="text-xs text-slate-400 mt-2">Loading...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <View className="py-10 items-center">
              <Text className="text-[13px] text-slate-400">No options found</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={item => item.value}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 28 }}
              renderItem={({ item, index }) => {
                const sel = item.value === selectedValue
                return (
                  <TouchableOpacity
                    onPress={() => { onSelect(item.value); onClose() }}
                    className={`flex-row items-center justify-between px-5 py-3.5 mx-3 rounded-xl ${sel ? "bg-[#e8f3ec]" : ""} ${index === 0 ? "mt-1" : "mt-0"}`}
                  >
                    <Text className={`text-sm flex-1 ${sel ? "font-semibold text-[#1f6b3f]" : "font-normal text-gray-700"}`}>
                      {item.label}
                    </Text>
                    {sel && (
                      <View className="w-5 h-5 rounded-full bg-[#1f6b3f] items-center justify-center">
                        <Check size={11} color="#fff" />
                      </View>
                    )}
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
    <Text className="text-xs font-medium text-[#1b2333] mb-1.5">
      {text}{required && <Text className="text-[#c53030]"> *</Text>}
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text className="mt-1 text-[11px] text-red-700">{msg}</Text>
}

// ── Input row: icon (green) + content ─────────────────────────────────────────

function InputRow({ icon, children, error }: { icon: React.ReactNode; children: React.ReactNode; error?: boolean }) {
  return (
    <View className={`flex-row items-center gap-2 border rounded-[10px] px-3 ${error ? "border-red-300 bg-red-50" : "border-[#e7eaf0] bg-white"}`}>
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

  const { data: profile } = useGetRequest<Record<string, any>>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: { employeeID, tenantCode, organizationCode: tenantCode },
    enabled: !!(tenantCode && employeeID),
    onSuccess: () => {},
    onError: () => {},
  })

  const fullName = useMemo(() => {
    const parts = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean)
    return parts.join(" ") || employeeID
  }, [profile, employeeID])

  const designation = profile?.deployment?.designation?.designationName || ""
  const dept        = profile?.deployment?.department?.departmentName || ""
  const subLabel    = [designation, dept].filter(Boolean).join(" · ") || tenantCode

  const initials = getInitials(fullName)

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
  const [submittedId, setSubmittedId] = useState("")
  const [successData, setSuccessData] = useState<{ employeeID: string; attendanceDate: string } | null>(null)
  const [currentTime, setCurrentTime] = useState(nowTimeStr())

  const [showAttendancePicker, setShowAttendancePicker] = useState(false)
  const [showPunchedDatePicker, setShowPunchedDatePicker] = useState(false)
  const [showMovementPicker, setShowMovementPicker] = useState(false)
  const [showTimePicker, setShowTimePicker] = useState(false)

  const pulseAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(nowTimeStr()), 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (prefillDate) { setAttendanceDate(prefillDate); setPunchedDate(prefillDate) }
  }, [prefillDate])

  const currentMonth = new Date().getMonth() + 1
  const { data: attendanceData } = useGetRequest<any[]>({
    url: ATTENDANCE_URL, method: "POST",
    data: [{ field: "month", value: currentMonth, operator: "eq" }],
    enabled: Boolean(tenantCode),
  })

  const handleForgotPunch = () => {
    if (!Array.isArray(attendanceData)) { setShowAttendancePicker(true); return }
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

  useEffect(() => {
    if (!showSuccess) return
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [showSuccess])

  const { post, loading: posting } = usePostRequest<any>({
    url: "forgotPunchApplication",
    onSuccess: (data: any) => { setSubmittedId(data?._id || data?.id || ""); setShowSuccess(true) },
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
    return (
      <PunchSubmitSuccess
        attendanceDate={successData?.attendanceDate}
        punchedTime={punchedTimeStr}
        inOut={inOut}
        onDone={() => { setShowSuccess(false); onSuccess?.(); handleClose() }}
      />
    )
  }

  // ── Form ─────────────────────────────────────────────────────────────────────

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />

      {/* Header */}
      <SafeAreaView edges={["top"]} className="bg-[#14213a]">
        <View className="flex-row items-center px-4 pt-3.5 pb-[18px]">
          <Pressable hitSlop={10} onPress={handleClose} className="mr-3">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-base font-semibold text-white">Punch apply</Text>
            <Text className="text-xs text-white/70 mt-0.5">Fix a missed or wrong punch</Text>
          </View>
          <TouchableOpacity
            onPress={handleForgotPunch}
            className="bg-[#2a3a5c] px-[11px] py-[7px] rounded-2xl"
          >
            <Text className="text-white text-[11px] font-semibold">Forgot punch</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 20) + 80 }}
      >
        {/* Employee card */}
        <View
          className="mt-4 bg-white border border-[#e7eaf0] rounded-2xl flex-row items-center gap-3 p-3.5"
          style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
        >
          <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
            <Text className="text-[#1f6b3f] font-bold text-[13px]">{initials}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-bold text-[#1b2333]">{fullName}</Text>
            <Text className="text-xs text-[#7a8499] mt-px">{employeeID}{subLabel ? `  ·  ${subLabel}` : ""}</Text>
          </View>
          <View className="flex-row items-center gap-1 border border-[#e7eaf0] rounded-2xl px-2 py-1">
            <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
            <Text className="text-[11px] font-medium text-[#7a8499]">Auto</Text>
          </View>
        </View>

        {/* Punch details section label */}
        <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">
          Punch details
        </Text>

        <View
          className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
          style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
        >
          {/* Attendance date */}
          <View className="mb-3.5">
            <FieldLabel text="Attendance date" />
            <TouchableOpacity onPress={() => setShowAttendancePicker(true)} activeOpacity={0.75}>
              <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.attendanceDate}>
                <Text className={`flex-1 text-sm font-semibold py-3 ${attendanceDate ? "text-[#1b2333]" : "text-gray-400"}`}>
                  {attendanceDate ? formatDayLabel(attendanceDate) : "Select date"}
                </Text>
                <ChevronDown size={14} color="#9ca3af" />
              </InputRow>
            </TouchableOpacity>
            <ErrText msg={errors.attendanceDate} />
          </View>

          {/* Type of movement */}
          <View className="mb-3.5">
            <FieldLabel text="Type of movement" />
            <TouchableOpacity
              onPress={() => { if (reasonCodes.length > 0) setShowMovementPicker(true) }}
              activeOpacity={0.75}
            >
              <InputRow icon={<Ionicons name="pricetag-outline" size={16} color="#1f6b3f" />} error={!!errors.typeOfMovement}>
                <Text className={`flex-1 text-sm font-semibold py-3 ${movementLabel ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1}>
                  {orgLoading ? "Loading..." : movementLabel || (reasonCodes.length === 0 ? "No reasons configured" : "Select reason")}
                </Text>
                {orgLoading ? <ActivityIndicator size="small" color="#14213a" /> : <ChevronDown size={14} color="#9ca3af" />}
              </InputRow>
            </TouchableOpacity>
            <ErrText msg={errors.typeOfMovement} />
          </View>

          {/* Punched date + time — 2 columns */}
          <View className="flex-row gap-2.5 mb-0">
            <View className="flex-1">
              <FieldLabel text="Punched date" />
              <TouchableOpacity onPress={() => setShowPunchedDatePicker(true)} activeOpacity={0.75}>
                <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />}>
                  <Text className={`flex-1 text-sm font-semibold py-3 ${punchedDate ? "text-[#1b2333]" : "text-gray-400"}`}>
                    {punchedDate ? formatDayLabel(punchedDate) : "Select date"}
                  </Text>
                  <ChevronDown size={14} color="#9ca3af" />
                </InputRow>
              </TouchableOpacity>
            </View>
            <View className="flex-1">
              <FieldLabel text="Punched time" />
              <TouchableOpacity onPress={() => setShowTimePicker(true)} activeOpacity={0.75}>
                <InputRow icon={<Ionicons name="time-outline" size={16} color="#1f6b3f" />} error={!!errors.punchedTimeStr}>
                  <Text className={`flex-1 text-sm font-semibold py-3 ${punchedTimeStr ? "text-[#1b2333]" : "text-gray-400"}`}>
                    {punchedTimeStr ? (() => {
                      const [hh, mm] = punchedTimeStr.split(":")
                      const h = parseInt(hh || "0", 10)
                      return `${String(h % 12 || 12).padStart(2, "0")}:${(mm || "00").padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`
                    })() : "Select time"}
                  </Text>
                  <ChevronDown size={14} color="#9ca3af" />
                </InputRow>
              </TouchableOpacity>
              <ErrText msg={errors.punchedTimeStr} />
            </View>
          </View>

          {/* Date help text */}
          <Text className={`text-[11px] mt-1.5 mb-3.5 ${dateHelp.warn ? "text-[#b7791f]" : "text-[#7a8499]"}`}>
            {dateHelp.text}
          </Text>

          {/* In / Out toggle */}
          <FieldLabel text="In / Out" />
          <View className="flex-row gap-2.5">
            {(["I", "O"] as const).map(v => {
              const active = inOut === v
              const isIn = v === "I"
              return (
                <TouchableOpacity
                  key={v}
                  onPress={() => { setInOut(v); setMissingHint(null) }}
                  activeOpacity={0.75}
                  className={`flex-1 flex-row items-center justify-center gap-2 py-3 rounded-[10px] border ${active ? "border-[#1f6b3f] bg-[#e8f3ec]" : "border-[#e7eaf0] bg-white"}`}
                >
                  <Ionicons name={isIn ? "enter-outline" : "exit-outline"} size={16} color={active ? "#1f6b3f" : "#7a8499"} />
                  <Text className={`text-sm font-semibold ${active ? "text-[#1f6b3f]" : "text-[#1b2333]"}`}>
                    {isIn ? "In (I)" : "Out (O)"}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* "Picked for you" hint */}
          {missingHint && (
            <Text className="text-[11px] font-semibold text-[#1f6b3f] mt-2">
              Picked for you: your punch <Text className="text-[#c53030]">{missingHint.dir === "I" ? "in" : "out"}</Text> is{" "}
              <Text className="text-[#c53030]">missing</Text> on{" "}
              <Text className="text-[#3b5bdb]">{missingHint.dayLabel}</Text>
            </Text>
          )}

          {/* Transaction time — display only */}
          <View className="flex-row items-center gap-2.5 border-t border-[#e7eaf0] mt-3.5 pt-3">
            <Ionicons name="time-outline" size={18} color="#1f6b3f" />
            <View className="flex-1">
              <Text className="text-[13px] font-bold text-[#1b2333]">Transaction time</Text>
              <Text className="text-[11px] text-[#7a8499]">
                Set automatically <Text className="text-[#3b5bdb]">when you submit</Text>
              </Text>
            </View>
            <Text className="text-[13px] font-bold text-[#1b2333]">Today, {currentTime}</Text>
          </View>
        </View>

        {/* Remarks section label */}
        <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">
          Remarks
        </Text>

        <View
          className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
          style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
        >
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
            className={`min-h-[90px] border rounded-[10px] p-3 text-[13px] text-[#1b2333] ${errors.remarks ? "border-red-300 bg-red-50" : "border-[#e7eaf0] bg-[#f3f5f9]"}`}
          />
          <View className="flex-row justify-between mt-1.5">
            <ErrText msg={errors.remarks} />
            <Text className={`text-[11px] ml-auto ${remarks.length > 500 ? "text-red-500" : "text-gray-400"}`}>
              {remarks.length} characters
            </Text>
          </View>
        </View>

        {/* Error summary */}
        {hasErrors && (
          <View className="mt-3 bg-red-50 border border-red-200 rounded-[10px] p-3">
            {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
              <Text key={k} className="text-[11px] text-red-700 mb-0.5">• {v}</Text>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Fixed submit footer */}
      <SafeAreaView edges={["bottom"]} className="bg-white border-t border-[#e7eaf0]">
        <View className="px-4 pt-3 pb-[18px]">
          <TouchableOpacity
            className={`bg-[#1f6b3f] rounded-xl py-[15px] items-center justify-center flex-row ${posting ? "opacity-70" : "opacity-100"}`}
            onPress={handleSubmit}
            disabled={posting}
          >
            {posting
              ? <><ActivityIndicator size="small" color="#fff" /><Text className="text-white text-[15px] font-semibold ml-2">Submitting...</Text></>
              : <Text className="text-white text-[15px] font-semibold">Submit request</Text>
            }
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Date pickers */}
      <DatePickerModal
        visible={showAttendancePicker} onClose={() => setShowAttendancePicker(false)}
        title="Attendance Date" selected={attendanceDate}
        maxDate={todayStr()}
        onSelect={handleAttendanceChange}
      />
      <DatePickerModal
        visible={showPunchedDatePicker} onClose={() => setShowPunchedDatePicker(false)}
        title="Punched Date" selected={punchedDate}
        maxDate={todayStr()}
        onSelect={v => setPunchedDate(v)}
      />
      <PickerModal
        visible={showMovementPicker} onClose={() => setShowMovementPicker(false)}
        title="Type of Movement"
        options={reasonCodes} selectedValue={typeOfMovement} loading={orgLoading}
        onSelect={v => { setTypeOfMovement(v); if (submitted) setErrors(p => ({ ...p, typeOfMovement: undefined })) }}
      />
      <TimePickerModal
        visible={showTimePicker} onClose={() => setShowTimePicker(false)}
        value={punchedTimeStr}
        onSelect={v => {
          setPunchedTimeStr(v)
          if (submitted) setErrors(p => ({ ...p, punchedTimeStr: undefined }))
        }}
      />
    </View>
  )
}
