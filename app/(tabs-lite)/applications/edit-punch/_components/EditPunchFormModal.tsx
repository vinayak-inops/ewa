import { usePostRequest } from "@/hooks/api/usePostRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { Calendar, ChevronDown, Clock, X } from "lucide-react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, Easing, Modal, Pressable,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useSelector } from "react-redux"

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const DOW_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const MON_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayDateKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function formatDisplayDate(iso: string) {
  if (!iso) return ""
  const [yyyy, mm, dd] = iso.split("-")
  if (!yyyy || !mm || !dd) return iso
  return `${dd} ${MON_SHORT[parseInt(mm, 10) - 1]} ${yyyy}`
}

function formatSubtitleDate(iso: string) {
  if (!iso) return ""
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return iso
  return `${DOW_SHORT[d.getDay()]}, ${String(d.getDate()).padStart(2,"0")} ${MON_SHORT[d.getMonth()]}`
}

function extractHHMM(isoString: string) {
  if (!isoString?.trim()) return ""
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return ""
    return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`
  } catch { return "" }
}

// ── Date Picker ───────────────────────────────────────────────────────────────

function DatePickerModal({ visible, onClose, onSelect, title, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void
  title: string; selected: string
}) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  const days = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate()
    const today = new Date(); today.setHours(0, 0, 0, 0)
    return Array.from({ length: count }, (_, i) => {
      const d = i + 1
      const date = new Date(year, month, d); date.setHours(0, 0, 0, 0)
      return { d, isToday: date.getTime() === today.getTime() }
    })
  }, [year, month])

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
              {days.map(({ d, isToday }) => {
                const iso = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
                const sel = iso === selected
                return (
                  <View key={d} style={{ width: "14.285%", alignItems: "center", paddingVertical: 2 }}>
                    <TouchableOpacity
                      onPress={() => { onSelect(iso); onClose() }}
                      style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: sel ? "#14213a" : isToday ? "#e8f3ec" : "transparent" }}
                    >
                      <Text style={{ fontSize: 11, color: sel ? "#fff" : isToday ? "#1f6b3f" : "#374151", fontWeight: sel ? "700" : "400" }}>
                        {d}
                      </Text>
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

// ── Reusable field pieces ─────────────────────────────────────────────────────

function FieldLabel({ text, optional }: { text: string; optional?: boolean }) {
  return (
    <Text style={{ fontSize: 12, fontWeight: "500", color: "#1b2333", marginBottom: 6, marginTop: 14 }}>
      {text}{" "}
      {optional
        ? <Text style={{ color: "#7a8499", fontWeight: "400" }}>(optional)</Text>
        : <Text style={{ color: "#ef4444" }}>*</Text>
      }
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text style={{ marginTop: 4, fontSize: 11, color: "#b91c1c" }}>{msg}</Text>
}

function DateField({ value, placeholder, onPress, error }: {
  value?: string; placeholder: string; onPress: () => void; error?: string
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={{
        flexDirection: "row", alignItems: "center", gap: 8,
        borderWidth: 1, borderRadius: 10, paddingHorizontal: 12,
        minHeight: 44,
        borderColor: error ? "#fca5a5" : "#e7eaf0",
        backgroundColor: error ? "#fff5f5" : "#fff",
      }}
    >
      <Calendar size={15} color="#9ca3af" />
      <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", color: value ? "#1b2333" : "#9ca3af", paddingVertical: 12 }} numberOfLines={1}>
        {value || placeholder}
      </Text>
      <ChevronDown size={14} color="#9ca3af" />
    </TouchableOpacity>
  )
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface EditPunchPunchRecord {
  id: string
  employeeID: string
  inOut: string
  typeOfMovement: string
  punchedTime: string
  readerSerialNumber?: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  punchRecord: EditPunchPunchRecord | null
  attendanceDate: string
  month: number
  year: number
  onSuccess?: () => void
}

type FormData = {
  newAttendanceDate: string
  txDate: string
  txTime: string
  inOut: "I" | "O"
  typeOfMovement: string
  appliedDate: string
  remarks: string
}

type FormErrors = Partial<Record<keyof FormData, string>>

function validateForm(f: FormData): FormErrors {
  const e: FormErrors = {}
  if (!f.newAttendanceDate) e.newAttendanceDate = "New attendance date is required"
  if (!f.txDate) e.txDate = "Transaction date is required"
  if (!f.txTime.trim()) {
    e.txTime = "Transaction time is required"
  } else if (!/^\d{2}:\d{2}$/.test(f.txTime.trim())) {
    e.txTime = "Enter time as HH:mm (e.g. 09:30)"
  }
  return e
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function EditPunchFormModal({
  isOpen, onClose, punchRecord, attendanceDate, month, year, onSuccess,
}: Props) {
  const insets = useSafeAreaInsets()
  const jwtEmployeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const [form, setForm] = useState<FormData>({
    newAttendanceDate: "", txDate: "", txTime: "",
    inOut: "I", typeOfMovement: "P", appliedDate: "", remarks: "",
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [successData, setSuccessData] = useState<{
    employeeID: string; newDate: string; txDateTime: string; punchType: string
  } | null>(null)
  const [showNewDatePicker, setShowNewDatePicker] = useState(false)
  const [showTxDatePicker, setShowTxDatePicker] = useState(false)
  const pulseAnim = useRef(new Animated.Value(0)).current
  const scaleAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!isOpen || !punchRecord) return
    const today = todayDateKey()
    let txDate = "", txTime = ""
    if (punchRecord.punchedTime) {
      try {
        const d = new Date(punchRecord.punchedTime)
        if (!isNaN(d.getTime())) {
          txDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
          txTime = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
        }
      } catch { /* ignore */ }
    }
    setForm({
      newAttendanceDate: attendanceDate || today,
      txDate, txTime,
      inOut: punchRecord.inOut?.toUpperCase() === "O" ? "O" : "I",
      typeOfMovement: punchRecord.typeOfMovement && punchRecord.typeOfMovement !== "-" ? punchRecord.typeOfMovement : "P",
      appliedDate: today,
      remarks: "",
    })
    setErrors({})
    setSubmitted(false)
    setShowSuccess(false)
  }, [isOpen, punchRecord, attendanceDate])

  useEffect(() => {
    if (!showSuccess) return
    scaleAnim.setValue(0)
    Animated.spring(scaleAnim, { toValue: 1, tension: 60, friction: 7, useNativeDriver: true }).start()
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [showSuccess])

  const { post, loading: posting } = usePostRequest<any>({
    url: "editPunchApplication",
    onSuccess: () => setShowSuccess(true),
    onError: (err) => setErrors(p => ({ ...p, remarks: (err as any)?.message || "Submission failed. Please try again." })),
  })

  const setField = <K extends keyof FormData>(key: K, val: FormData[K]) => {
    setForm(prev => ({ ...prev, [key]: val }))
    if (submitted && errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }))
  }

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validateForm(form)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    const employeeID = punchRecord?.employeeID || jwtEmployeeId
    if (!employeeID || !tenantCode) {
      setErrors(p => ({ ...p, remarks: "Unable to determine employee or tenant. Please try again." }))
      return
    }

    const transactionTime = `${form.txDate}T${form.txTime}`
    setSuccessData({
      employeeID,
      newDate: formatDisplayDate(form.newAttendanceDate),
      txDateTime: transactionTime,
      punchType: form.inOut === "I" ? "Punch In" : "Punch Out",
    })

    const pad = (n: number) => String(n).padStart(2, "0")
    const pad3 = (n: number) => String(n).padStart(3, "0")
    const now = new Date()
    const ist = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const yyyy = ist.getFullYear()
    const mm = pad(ist.getMonth() + 1)
    const dd = pad(ist.getDate())
    const hh = pad(ist.getHours())
    const min = pad(ist.getMinutes())
    const ss = pad(ist.getSeconds())
    const ms = pad3(ist.getMilliseconds())
    const createdOn = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}.${ms}+05:30`
    const uploadTime = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}`

    post({
      tenant: tenantCode, action: "insert", id: null, event: "application",
      collectionName: "editPunchApplication",
      data: {
        employeeID,
        punchedTime: punchRecord?.punchedTime || "",
        transactionTime,
        newAttendanceDate: form.newAttendanceDate,
        attendanceDate,
        inOut: form.inOut,
        typeOfMovement: form.typeOfMovement || "P",
        appliedDate: form.appliedDate || todayDateKey(),
        remarks: form.remarks,
        isDeleted: false,
        tenantCode, organizationCode: tenantCode,
        month, year,
        createdBy: jwtEmployeeId, uploadedBy: jwtEmployeeId,
        workflowName: "EditPunch Application",
        stateEvent: "NEXT",
        state: "new",
        workflowState: "INITIATED",
        createdOn,
        uploadTime,
        punchID: punchRecord?.id || null,
      },
    })
  }

  const handleClose = () => { setErrors({}); setSubmitted(false); onClose() }

  const isNewPunch = !punchRecord?.id
  const isOut = punchRecord?.inOut?.toUpperCase() === "O"
  const sheetTitle = isNewPunch ? "Add a punch" : isOut ? "Correct punch out" : "Correct punch in"
  const recordedTime = punchRecord?.punchedTime ? extractHHMM(punchRecord.punchedTime) : ""
  const hasErrors = submitted && Object.values(errors).some(Boolean)

  // ── Success content ──────────────────────────────────────────────────────────

  const renderSuccess = () => {
    const ringOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0] })
    const ringScale   = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] })
    const detailRows = [
      { icon: "person-outline" as const,    label: "Employee ID",      value: successData?.employeeID || "—" },
      { icon: "calendar-outline" as const,  label: "New Date",         value: successData?.newDate || "—" },
      { icon: "swap-horizontal-outline" as const, label: "Punch Type", value: successData?.punchType || "—" },
      { icon: "time-outline" as const,      label: "Transaction Time", value: successData?.txDateTime || "—" },
    ]
    return (
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", marginBottom: 16 }}>
          <View style={{ width: 90, height: 90, alignItems: "center", justifyContent: "center" }}>
            <Animated.View pointerEvents="none" style={{
              position: "absolute", width: 90, height: 90, borderRadius: 45,
              borderWidth: 2, borderColor: "#4ade80",
              opacity: ringOpacity, transform: [{ scale: ringScale }],
            }} />
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <View style={{ width: 70, height: 70, borderRadius: 35, backgroundColor: "#1f6b3f", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="checkmark" size={34} color="#fff" />
              </View>
            </Animated.View>
          </View>
          <Text style={{ fontSize: 20, fontWeight: "700", color: "#1b2333", marginTop: 12, textAlign: "center" }}>Request Submitted!</Text>
          <Text style={{ fontSize: 12, color: "#7a8499", marginTop: 4, textAlign: "center", paddingHorizontal: 24 }}>
            Your edit punch request is now pending approval
          </Text>
          <View style={{ marginTop: 10, backgroundColor: "#e8f3ec", borderWidth: 1, borderColor: "#b6dfc8", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 5, flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#1f6b3f" }} />
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#1f6b3f" }}>Initiated · Pending Approval</Text>
          </View>
        </View>
        <View style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#e7eaf0", borderRadius: 16, overflow: "hidden", marginBottom: 12 }}>
          {detailRows.map((row, i) => (
            <View key={row.label} style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: i < detailRows.length - 1 ? 1 : 0, borderBottomColor: "#f1f5f9" }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "#f3f5f9", alignItems: "center", justifyContent: "center", marginRight: 10 }}>
                <Ionicons name={row.icon} size={14} color="#64748b" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, color: "#94a3b8", marginBottom: 1 }}>{row.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#14213a" }}>{row.value}</Text>
              </View>
            </View>
          ))}
        </View>
        <View style={{ backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fde68a", borderRadius: 12, padding: 12, flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 16 }}>
          <Ionicons name="information-circle-outline" size={15} color="#b45309" style={{ marginTop: 1 }} />
          <Text style={{ flex: 1, fontSize: 11, color: "#92400e", lineHeight: 17 }}>
            You'll receive a notification once your approver reviews this request.
          </Text>
        </View>
        <TouchableOpacity
          style={{ backgroundColor: "#1f6b3f", borderRadius: 12, paddingVertical: 15, alignItems: "center", marginBottom: 10 }}
          onPress={() => { setShowSuccess(false); onSuccess?.(); handleClose() }}
        >
          <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>Back to applications</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ alignItems: "center", paddingVertical: 8 }} onPress={() => setShowSuccess(false)}>
          <Text style={{ fontSize: 12, color: "#7a8499" }}>Submit another request</Text>
        </TouchableOpacity>
      </ScrollView>
    )
  }

  // ── Form content ─────────────────────────────────────────────────────────────

  const renderForm = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
    >
      {/* New attendance date */}
      <FieldLabel text="New attendance date" />
      <DateField
        value={form.newAttendanceDate ? formatDisplayDate(form.newAttendanceDate) : ""}
        placeholder="Select date"
        onPress={() => setShowNewDatePicker(true)}
        error={errors.newAttendanceDate}
      />
      <ErrText msg={errors.newAttendanceDate} />

      {/* Transaction date + Time — side by side */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <FieldLabel text="Transaction date" />
          <DateField
            value={form.txDate ? formatDisplayDate(form.txDate) : ""}
            placeholder="Select date"
            onPress={() => setShowTxDatePicker(true)}
            error={errors.txDate}
          />
          <ErrText msg={errors.txDate} />
        </View>
        <View style={{ flex: 1 }}>
          <FieldLabel text="Time (HH:mm)" />
          <View style={{
            flexDirection: "row", alignItems: "center", gap: 8,
            borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 44,
            borderColor: errors.txTime ? "#fca5a5" : "#e7eaf0",
            backgroundColor: errors.txTime ? "#fff5f5" : "#fff",
          }}>
            <Clock size={15} color="#9ca3af" />
            <TextInput
              value={form.txTime}
              onChangeText={v => setField("txTime", v)}
              placeholder="09:30"
              placeholderTextColor="#9ca3af"
              keyboardType="numbers-and-punctuation"
              style={{ flex: 1, fontSize: 14, fontWeight: "600", color: "#1b2333", paddingVertical: 12 }}
            />
          </View>
          <ErrText msg={errors.txTime} />
        </View>
      </View>

      {/* Punch type toggle */}
      <FieldLabel text="Punch type" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        {(["I", "O"] as const).map(v => {
          const active = form.inOut === v
          const isIn = v === "I"
          return (
            <TouchableOpacity
              key={v}
              onPress={() => setField("inOut", v)}
              activeOpacity={0.75}
              style={{
                flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
                gap: 8, paddingVertical: 12, borderRadius: 10, borderWidth: 1,
                borderColor: active ? "#1f6b3f" : "#e7eaf0",
                backgroundColor: active ? "#e8f3ec" : "#fff",
              }}
            >
              <Ionicons
                name={isIn ? "enter-outline" : "exit-outline"}
                size={16}
                color={active ? "#1f6b3f" : "#7a8499"}
              />
              <Text style={{ fontSize: 14, fontWeight: "600", color: active ? "#1f6b3f" : "#1b2333" }}>
                {isIn ? "Punch in" : "Punch out"}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {/* Remarks */}
      <FieldLabel text="Remarks" optional />
      <TextInput
        value={form.remarks}
        onChangeText={v => setField("remarks", v)}
        placeholder="E.g. forgot to punch while leaving"
        placeholderTextColor="#9ca3af"
        multiline
        numberOfLines={3}
        textAlignVertical="top"
        style={{
          minHeight: 80, borderWidth: 1, borderColor: "#e7eaf0", borderRadius: 10,
          backgroundColor: "#f3f5f9", paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12,
          fontSize: 13, color: "#1b2333",
        }}
      />

      {/* Error summary */}
      {hasErrors && (
        <View style={{ marginTop: 10, backgroundColor: "#fff5f5", borderWidth: 1, borderColor: "#fecaca", borderRadius: 10, padding: 12 }}>
          {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
            <Text key={k} style={{ fontSize: 11, color: "#b91c1c", marginBottom: 2 }}>• {v}</Text>
          ))}
        </View>
      )}
    </ScrollView>
  )

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <>
      <Modal visible={isOpen} transparent animationType="slide" onRequestClose={handleClose}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,33,58,0.5)" }}>
          {/* Backdrop */}
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />

          {/* Sheet */}
          <View style={{
            backgroundColor: "#fff",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: "92%",
            paddingBottom: Math.max(insets.bottom, 18),
          }}>
            {/* Grab handle */}
            <View style={{ alignItems: "center", paddingTop: 8, paddingBottom: 0 }}>
              <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: "#d4d9e2" }} />
            </View>

            {/* Sheet header */}
            <View style={{
              flexDirection: "row", alignItems: "center", gap: 12,
              paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14,
              borderBottomWidth: 1, borderBottomColor: "#e7eaf0",
            }}>
              {/* Clock icon in rounded square */}
              <View style={{
                width: 38, height: 38, borderRadius: 10,
                backgroundColor: "#e8f3ec", alignItems: "center", justifyContent: "center",
              }}>
                <Ionicons name="time-outline" size={18} color="#1f6b3f" />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#1b2333" }}>{sheetTitle}</Text>

                {/* Subtitle: "Fri, 05 Dec · Recorded · 09:02" or "· Missing badge" */}
                <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginTop: 2, gap: 2 }}>
                  {attendanceDate ? (
                    <Text style={{ fontSize: 12, color: "#7a8499" }}>{formatSubtitleDate(attendanceDate)}</Text>
                  ) : null}
                  {punchRecord?.id ? (
                    <>
                      <Text style={{ fontSize: 12, color: "#7a8499" }}> · Recorded · </Text>
                      {recordedTime ? (
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#1b2333" }}>{recordedTime}</Text>
                      ) : (
                        <View style={{ backgroundColor: "#fdecec", borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 11, fontWeight: "600", color: "#c53030" }}>Missing</Text>
                        </View>
                      )}
                    </>
                  ) : null}
                </View>
              </View>

              {/* Close button */}
              <Pressable
                hitSlop={10}
                onPress={handleClose}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#f3f5f9", alignItems: "center", justifyContent: "center" }}
              >
                <X size={14} color="#1b2333" />
              </Pressable>
            </View>

            {/* Content */}
            {showSuccess ? renderSuccess() : renderForm()}

            {/* Footer submit (form only) */}
            {!showSuccess && (
              <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, borderTopWidth: 1, borderTopColor: "#e7eaf0" }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: "#1f6b3f", borderRadius: 12, paddingVertical: 15,
                    alignItems: "center", justifyContent: "center", flexDirection: "row",
                    opacity: posting ? 0.7 : 1,
                  }}
                  onPress={handleSubmit}
                  disabled={posting}
                >
                  {posting
                    ? <><ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} /><Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>Submitting...</Text></>
                    : <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>Submit request</Text>
                  }
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <DatePickerModal
        visible={showNewDatePicker} onClose={() => setShowNewDatePicker(false)}
        title="New Attendance Date" selected={form.newAttendanceDate}
        onSelect={v => { setField("newAttendanceDate", v); if (submitted) setErrors(p => ({ ...p, newAttendanceDate: undefined })) }}
      />
      <DatePickerModal
        visible={showTxDatePicker} onClose={() => setShowTxDatePicker(false)}
        title="Transaction Date" selected={form.txDate}
        onSelect={v => { setField("txDate", v); if (submitted) setErrors(p => ({ ...p, txDate: undefined })) }}
      />
    </>
  )
}
