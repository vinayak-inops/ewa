
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useSelectedEmployeeId } from "@/hooks/selected-employee"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { Calendar, ChevronDown, Clock, X } from "lucide-react-native"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator, Modal, Pressable,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { useSelector } from "react-redux"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import EditPunchSubmitSuccess from "../../_components/edit-punch-submit-success"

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

function formatDayLabelLong(iso: string) {
  if (!iso) return ""
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return formatDisplayDate(iso)
  return `${String(d.getDate()).padStart(2, "0")} ${MON_SHORT[d.getMonth()]}, ${DOW_SHORT[d.getDay()]}`
}

function DatePickerModal({ visible, onClose, onSelect, title, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void
  title: string; selected: string
}) {
  const insets = useSafeAreaInsets()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  useEffect(() => {
    if (!visible) return
    const base = selected ? new Date(selected + "T00:00:00") : new Date()
    const b = isNaN(base.getTime()) ? new Date() : base
    setYear(b.getFullYear()); setMonth(b.getMonth())
  }, [visible])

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
  const todayIso = todayDateKey()

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" }} onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()}>
          <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: insets.bottom + 16 }}>
            <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: "#e7eaf0", alignSelf: "center", marginTop: 10 }} />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: "700", color: "#1b2333" }}>{title}</Text>
                <Text style={{ fontSize: 12, color: "#7a8499", marginTop: 2 }}>{selected ? formatDayLabelLong(selected) : "Pick a date"}</Text>
              </View>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#f3f5f9", alignItems: "center", justifyContent: "center" }}>
                  <X size={14} color="#64748b" />
                </View>
              </TouchableOpacity>
            </View>

            <View style={{ paddingHorizontal: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12 }}>
                <TouchableOpacity onPress={prev} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "#f3f5f9", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="chevron-back" size={18} color="#1b2333" />
                </TouchableOpacity>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#1b2333" }}>{MONTHS[month]} {year}</Text>
                <TouchableOpacity onPress={next} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "#f3f5f9", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="chevron-forward" size={18} color="#1b2333" />
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: "row", marginBottom: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "#f0f2f5" }}>
                {["Su","Mo","Tu","We","Th","Fr","Sa"].map((d, k) => (
                  <View key={d} style={{ flex: 1, alignItems: "center" }}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: k === 0 ? "#d64545" : "#94a3b8" }}>{d}</Text>
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", paddingTop: 4 }}>
                {blanks.map((_, i) => <View key={`b${i}`} style={{ width: "14.285%" }} />)}
                {days.map(({ d, isToday }) => {
                  const iso = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
                  const sel = iso === selected
                  const sunday = new Date(year, month, d).getDay() === 0
                  return (
                    <View key={d} style={{ width: "14.285%", alignItems: "center", paddingVertical: 3 }}>
                      <TouchableOpacity
                        onPress={() => { onSelect(iso); onClose() }}
                        style={{
                          width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
                          backgroundColor: sel ? "#1f6b3f" : isToday ? "#f4faf6" : "transparent",
                          borderWidth: isToday && !sel ? 1 : 0, borderColor: "#1f6b3f",
                        }}
                      >
                        <Text style={{ fontSize: 14, color: sel ? "#fff" : isToday ? "#1f6b3f" : sunday ? "#d64545" : "#1b2333", fontWeight: sel || isToday ? "700" : "500" }}>
                          {d}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )
                })}
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#f0f2f5" }}>
                <TouchableOpacity onPress={onClose} style={{ flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 12, backgroundColor: "#f3f5f9" }}>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: "#1b2333" }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { onSelect(todayIso); onClose() }} style={{ flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 12, backgroundColor: "#e8f3ec" }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#1f6b3f" }}>Today</Text>
                </TouchableOpacity>
              </View>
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
    <Text style={{ fontSize: 12, fontWeight: "600", color: "#4b5568", marginBottom: 6, marginTop: 14 }}>
      {text}{" "}
      {optional
        ? <Text style={{ color: "#9ca3af", fontWeight: "400" }}>(optional)</Text>
        : <Text style={{ color: "#c53030" }}>*</Text>
      }
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text style={{ marginTop: 4, fontSize: 11, color: "#b91c1c" }}>{msg}</Text>
}

function fieldTone(error?: boolean, filled?: boolean) {
  return error
    ? { borderColor: "#fca5a5", backgroundColor: "#fef2f2" }
    : filled
      ? { borderColor: "#bfe0cc", backgroundColor: "#f4faf6" }
      : { borderColor: "#e1e5ee", backgroundColor: "#f9fafc" }
}

function IconTile({ children, filled }: { children: React.ReactNode; filled?: boolean }) {
  return (
    <View style={{ width: 28, height: 28, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: filled ? "#dff0e6" : "#eef1f6" }}>
      {children}
    </View>
  )
}

function DateField({ value, placeholder, onPress, error, compact }: {
  value?: string; placeholder: string; onPress: () => void; error?: string; compact?: boolean
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={{
        flexDirection: "row", alignItems: "center", gap: 10,
        borderWidth: 1, borderRadius: 12, paddingLeft: 8, paddingRight: 12, height: 44,
        ...fieldTone(!!error, !!value),
      }}
    >
      <IconTile filled={!!value}><Calendar size={15} color="#1f6b3f" /></IconTile>
      <Text style={{ flex: 1, fontSize: 13, fontWeight: "600", color: value ? "#1b2333" : "#9ca3af" }} numberOfLines={1}>
        {value || placeholder}
      </Text>
      {!compact && <ChevronDown size={14} color="#9ca3af" />}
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
  const jwtEmployeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""   // logged-in user
  const targetEmployeeId = useSelectedEmployeeId()                                   // employee the punch is for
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

    const employeeID = punchRecord?.employeeID || targetEmployeeId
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
    // IST = UTC + 5:30 via UTC getters (parsing toLocaleString output gives NaN on Hermes)
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000)
    const yyyy = ist.getUTCFullYear()
    const mm = pad(ist.getUTCMonth() + 1)
    const dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours())
    const min = pad(ist.getUTCMinutes())
    const ss = pad(ist.getUTCSeconds())
    const ms = pad3(ist.getUTCMilliseconds())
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

  // ── Form content ─────────────────────────────────────────────────────────────

  const renderForm = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 2, paddingBottom: 8 }}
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
            flexDirection: "row", alignItems: "center", gap: 10,
            borderWidth: 1, borderRadius: 12, paddingLeft: 8, paddingRight: 12, height: 44,
            ...fieldTone(!!errors.txTime, !!form.txTime),
          }}>
            <IconTile filled={!!form.txTime}><Clock size={15} color="#1f6b3f" /></IconTile>
            <TextInput
              value={form.txTime}
              onChangeText={v => setField("txTime", v)}
              placeholder="09:30"
              placeholderTextColor="#9ca3af"
              keyboardType="numbers-and-punctuation"
              style={{ flex: 1, fontSize: 13, fontWeight: "600", color: "#1b2333", padding: 0 }}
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
                flex: 1, flexDirection: "row", alignItems: "center",
                gap: 10, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, borderWidth: 1,
                borderColor: active ? "#1f6b3f" : "#e1e5ee",
                backgroundColor: active ? "#e8f3ec" : "#f9fafc",
              }}
            >
              <View style={{ width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: active ? "#1f6b3f" : "#eef1f6" }}>
                <Ionicons name={isIn ? "enter-outline" : "exit-outline"} size={16} color={active ? "#fff" : "#7a8499"} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: active ? "#1f6b3f" : "#1b2333" }}>{isIn ? "Punch in" : "Punch out"}</Text>
                <Text style={{ fontSize: 10, color: "#7a8499" }} numberOfLines={1}>{isIn ? "Arrival (I)" : "Departure (O)"}</Text>
              </View>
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
          minHeight: 88, borderWidth: 1, borderColor: "#e1e5ee", borderRadius: 12,
          backgroundColor: "#f9fafc", paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12,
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

  if (showSuccess) {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <EditPunchSubmitSuccess
          variant="success"
          rows={[
            { label: "Employee ID",      value: successData?.employeeID || "—" },
            { label: "New Date",         value: successData?.newDate    || "—" },
            { label: "Punch Type",       value: successData?.punchType  || "—" },
          ]}
          onDone={() => { setShowSuccess(false); onSuccess?.(); handleClose() }}
        />
      </Modal>
    )
  }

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
            paddingBottom: 18,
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
            {renderForm()}

            {/* Footer submit */}
            {(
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
