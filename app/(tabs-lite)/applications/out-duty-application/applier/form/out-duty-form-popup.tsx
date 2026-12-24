import OutDutySubmitSuccess from "../../_components/out-duty-submit-success"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useSelectedEmployeeId } from "@/hooks/selected-employee"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useState } from "react"
import { useSelector } from "react-redux"
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

/* ── Types ── */

interface Props { onClose: () => void; onSuccess?: () => void }
type Errors = Partial<{ fromDate: string; toDate: string; fromDuration: string; toDuration: string; reason: string }>

const DURATION_OPTIONS = [
  { value: "First-Half",  label: "First Half"  },
  { value: "Second-Half", label: "Second Half" },
  { value: "Full-Day",    label: "Full Day"    },
]

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]

/* ── Helpers ── */

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function formatDisplayDate(iso: string) {
  if (!iso) return ""
  const [yyyy, mm, dd] = iso.split("-")
  if (!yyyy || !mm || !dd) return iso
  const m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
  return `${dd} ${m[parseInt(mm, 10) - 1]} ${yyyy}`
}

/* ── Date Picker bottom sheet ── */

function formatDayLabel(iso: string) {
  if (!iso) return ""
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return formatDisplayDate(iso)
  const M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
  const W = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
  return `${String(d.getDate()).padStart(2, "0")} ${M[d.getMonth()]}, ${W[d.getDay()]}`
}

function DatePickerModal({ visible, onClose, onSelect, minDate, title, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void
  minDate?: string; title: string; selected: string
}) {
  const insets = useSafeAreaInsets()
  const now = new Date()
  const [year, setYear]   = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  useEffect(() => {
    if (!visible) return
    const base = selected ? new Date(selected + "T00:00:00") : minDate ? new Date(minDate + "T00:00:00") : new Date()
    const b = isNaN(base.getTime()) ? new Date() : base
    setYear(b.getFullYear()); setMonth(b.getMonth())
  }, [visible])

  const minObj = useMemo(() => {
    const d = minDate ? new Date(minDate + "T00:00:00") : new Date(); d.setHours(0,0,0,0); return d
  }, [minDate])

  const days = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate()
    const today = new Date(); today.setHours(0,0,0,0)
    return Array.from({ length: count }, (_, i) => {
      const d = i + 1
      const date = new Date(year, month, d); date.setHours(0,0,0,0)
      return { d, disabled: date < minObj, isToday: date.getTime() === today.getTime() }
    })
  }, [year, month, minObj])

  const blanks = Array(new Date(year, month, 1).getDay()).fill(null)
  const prev = () => month === 0 ? (setMonth(11), setYear(y => y - 1)) : setMonth(m => m - 1)
  const next = () => month === 11 ? (setMonth(0), setYear(y => y + 1)) : setMonth(m => m + 1)
  const todayIso = todayStr()
  const todayDisabled = new Date(todayIso + "T00:00:00") < minObj

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/40 justify-end" onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()}>
          <View className="bg-white rounded-t-3xl" style={{ paddingBottom: insets.bottom + 16 }}>
            <View className="w-9 h-1 rounded-sm bg-[#e7eaf0] self-center mt-2.5" />
            <View className="flex-row items-center justify-between px-5 pt-3.5 pb-2">
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-[#1b2333]">{title}</Text>
                <Text className="text-[12px] text-[#7a8499] mt-0.5">{selected ? formatDayLabel(selected) : "Pick a date"}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={8} className="w-8 h-8 rounded-full bg-[#f3f5f9] items-center justify-center">
                <Ionicons name="close" size={16} color="#64748b" />
              </Pressable>
            </View>
            <View className="px-4">
              <View className="flex-row items-center justify-between py-3">
                <Pressable onPress={prev} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center">
                  <Ionicons name="chevron-back" size={18} color="#1b2333" />
                </Pressable>
                <Text className="text-[16px] font-bold text-[#1b2333]">{MONTHS[month]} {year}</Text>
                <Pressable onPress={next} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center">
                  <Ionicons name="chevron-forward" size={18} color="#1b2333" />
                </Pressable>
              </View>
              <View className="flex-row mb-1 pb-2 border-b border-[#f0f2f5]">
                {["Su","Mo","Tu","We","Th","Fr","Sa"].map((d, k) => (
                  <View key={d} className="flex-1 items-center">
                    <Text className={`text-[11px] font-bold ${k === 0 ? "text-[#d64545]" : "text-[#94a3b8]"}`}>{d}</Text>
                  </View>
                ))}
              </View>
              <View className="flex-row flex-wrap pt-1">
                {blanks.map((_, k) => <View key={`b${k}`} style={{ width: `${100/7}%` }} />)}
                {days.map(({ d, disabled, isToday }) => {
                  const iso = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
                  const sel = iso === selected
                  const sunday = new Date(year, month, d).getDay() === 0
                  return (
                    <View key={d} className="items-center py-[3px]" style={{ width: `${100/7}%` }}>
                      <Pressable
                        disabled={disabled}
                        onPress={() => { onSelect(iso); onClose() }}
                        className={`w-10 h-10 rounded-full items-center justify-center ${sel ? "bg-[#1f6b3f]" : isToday ? "border border-[#1f6b3f] bg-[#f4faf6]" : ""}`}
                      >
                        <Text className={`text-[14px] ${sel ? "font-bold text-white" : disabled ? "text-[#c8cdd8]" : isToday ? "font-bold text-[#1f6b3f]" : sunday ? "font-medium text-[#d64545]" : "font-medium text-[#1b2333]"}`}>
                          {d}
                        </Text>
                      </Pressable>
                    </View>
                  )
                })}
              </View>
              <View className="flex-row gap-2.5 mt-3 pt-3 border-t border-[#f0f2f5]">
                <Pressable onPress={onClose} className="flex-1 items-center py-3 rounded-xl bg-[#f3f5f9]">
                  <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
                </Pressable>
                <Pressable
                  disabled={todayDisabled}
                  onPress={() => { onSelect(todayIso); onClose() }}
                  className={`flex-1 items-center py-3 rounded-xl bg-[#e8f3ec] ${todayDisabled ? "opacity-40" : ""}`}
                >
                  <Text className="text-[14px] font-bold text-[#1f6b3f]">Today</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/* ── Helper components ── */

function FieldLabel({ text, optional }: { text: string; optional?: boolean }) {
  return (
    <Text className="text-[12px] font-semibold text-[#4b5568] mb-1.5">
      {text}{!optional && <Text className="text-red-500"> *</Text>}
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text className="mt-1 text-[11px] text-red-700">{msg}</Text>
}

function InputRow({ icon, children, error, filled }: {
  icon: React.ReactNode; children: React.ReactNode; error?: boolean; filled?: boolean
}) {
  const tone = error ? "border-red-300 bg-red-50" : filled ? "border-[#bfe0cc] bg-[#f4faf6]" : "border-[#e1e5ee] bg-[#f9fafc]"
  return (
    <View className={`flex-row items-center gap-2.5 border rounded-xl pl-2 pr-3 h-11 ${tone}`}>
      <View className={`w-7 h-7 rounded-md items-center justify-center ${filled ? "bg-[#dff0e6]" : "bg-[#eef1f6]"}`}>{icon}</View>
      {children}
    </View>
  )
}

/* ── Main Component ── */

export default function OutDutyFormPopup({ onClose, onSuccess }: Props) {
  const insets     = useSafeAreaInsets()
  const ownId = useSelector((s: RootState) => s.role.employeeId) ?? ""   // logged-in user
  const employeeId = useSelectedEmployeeId()                              // employee the out duty is for
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const { data: profile } = useGetRequest<Record<string, any>>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode, isActive: true },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  })
  const empName     = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ")
  const empLocation = profile?.deployment?.location?.locationName || ""
  const empInitials = (empName || employeeId).split(" ").filter(Boolean).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()

  const [fromDate,     setFromDate]     = useState(todayStr())
  const [toDate,       setToDate]       = useState(todayStr())
  const [fromDuration, setFromDuration] = useState("Full-Day")
  const [toDuration,   setToDuration]   = useState("Full-Day")
  const [reason,       setReason]       = useState("")
  const [address,      setAddress]      = useState("")
  const [remarks,      setRemarks]      = useState("")
  const [errors,       setErrors]       = useState<Errors>({})
  const [submitted,    setSubmitted]    = useState(false)
  const [showSuccess,  setShowSuccess]  = useState(false)
  const [successRows,  setSuccessRows]  = useState<{ label: string; value: string }[]>([])

  const [showFrom, setShowFrom] = useState(false)
  const [showTo,   setShowTo]   = useState(false)

  const { post, loading: posting } = usePostRequest<any>({
    url: "outDutyApplication",
    onSuccess: () => { setShowSuccess(true) },
    onError: () => setErrors(p => ({ ...p, reason: "Submission failed. Please try again." })),
  })

  const validate = (): Errors => {
    const e: Errors = {}
    if (!fromDate) e.fromDate = "From date is required"
    if (!toDate) { e.toDate = "To date is required" }
    else if (fromDate && new Date(toDate) < new Date(fromDate)) { e.toDate = "To date cannot be before from date" }
    if (!fromDuration) e.fromDuration = "From duration is required"
    if (!toDuration) e.toDuration = "To duration is required"
    if (!reason.trim()) { e.reason = "Reason is required" }
    else if (reason.trim().length < 10) { e.reason = "Reason must be at least 10 characters" }
    return e
  }

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSuccessRows([
      { label: "Employee ID",    value: employeeId },
      { label: "From date",      value: formatDisplayDate(fromDate) },
      { label: "To date",        value: formatDisplayDate(toDate) },
      { label: "From duration",  value: DURATION_OPTIONS.find(o => o.value === fromDuration)?.label || fromDuration },
      { label: "To duration",    value: DURATION_OPTIONS.find(o => o.value === toDuration)?.label || toDuration },
      { label: "Status",         value: "Pending", kind: "status" } as any,
    ])

    const pad = (n: number) => n < 10 ? `0${n}` : String(n)
    // IST = UTC + 5:30 via UTC getters (parsing toLocaleString output gives NaN on Hermes)
    const ist = new Date(Date.now() + 330 * 60 * 1000)
    const yy = ist.getUTCFullYear(), mo = pad(ist.getUTCMonth()+1), dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours()), mi = pad(ist.getUTCMinutes()), ss = pad(ist.getUTCSeconds())
    const ms = String(ist.getUTCMilliseconds()).padStart(3, "0")

    post({
      tenant: tenantCode, action: "insert", id: "", event: "application", collectionName: "outDutyApplication",
      data: {
        employeeID: employeeId, fromDate, toDate, fromDuration, toDuration,
        Reason: reason.trim(),
        OutDutyAddress: address.trim(),
        remarks: remarks.trim(),
        tenantCode,
        workflowName: "outDuty Application",
        uploadedBy: ownId, createdBy: ownId,
        createdOn: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`,
        uploadTime: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}`,
        organizationCode: tenantCode,
        stateEvent: "NEXT", workflowState: "INITIATED",
        appliedDate: `${yy}-${mo}-${dd}`,
        outDutyType: "days",
      },
    })
  }

  /* ── Success screen ── */

  if (showSuccess) {
    return (
      <OutDutySubmitSuccess
        variant="success"
        rows={successRows}
        primaryLabel="Back to Applications"
        onDone={() => { setShowSuccess(false); onSuccess?.(); onClose() }}
      />
    )
  }

  /* ── Form ── */

  const hasErrors = submitted && Object.values(errors).some(Boolean)

  return (
    <View className="flex-1 bg-[#f3f5f9]">

      {/* Dark navy header */}
      <SafeAreaView edges={["top"]} className="bg-[#14213a]">
        <View className="flex-row items-center gap-3 px-4 pt-3 pb-5">
          <Pressable onPress={onClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-[17px] font-bold text-white">New Out Duty Application</Text>
            <Text className="text-[11px] text-[#aab4c8] mt-0.5">Out Duty</Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
      >
        <View className="px-4 pt-4">

          {/* Employee card */}
          <View className="bg-white rounded-2xl border border-[#e7eaf0] p-3.5 mb-4 flex-row items-center gap-3"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
            <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
              <Text className="text-[#1f6b3f] font-bold text-[13px]">{empInitials}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{empName || employeeId || "Loading..."}</Text>
              <Text className="text-xs text-[#7a8499] mt-px" numberOfLines={1}>
                Employee ID {employeeId}{empLocation ? ` · ${empLocation}` : ""}
              </Text>
            </View>
            <View className="flex-row items-center gap-1 border border-[#e7eaf0] rounded-2xl px-2 py-1">
              <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
              <Text className="text-[11px] font-medium text-[#7a8499]">Auto</Text>
            </View>
          </View>

          {/* Dates */}
          <View className="flex-row items-center justify-between mt-2 mb-2.5">
            <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase">Date & duration</Text>
            {(() => {
              if (!fromDate || !toDate) return null
              const n = Math.round((new Date(toDate).getTime() - new Date(fromDate).getTime()) / 86400000) + 1
              return n > 0 ? (
                <View className="flex-row items-center gap-1 bg-[#e8f3ec] rounded-full px-2.5 py-0.5">
                  <Ionicons name="time-outline" size={11} color="#1f6b3f" />
                  <Text className="text-[11px] font-semibold text-[#1f6b3f]">{n} {n === 1 ? "day" : "days"}</Text>
                </View>
              ) : null
            })()}
          </View>
          <View
            className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
            <View className="flex-row gap-2.5 mb-3.5">
              <View className="flex-1">
                <FieldLabel text="From date" />
                <Pressable onPress={() => setShowFrom(true)}>
                  <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.fromDate} filled={!!fromDate}>
                    <Text className={`flex-1 text-[13px] font-semibold ${fromDate ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1} adjustsFontSizeToFit>
                      {fromDate ? formatDayLabel(fromDate) : "Select date"}
                    </Text>
                  </InputRow>
                </Pressable>
                <ErrText msg={errors.fromDate} />
              </View>
              <View className="flex-1">
                <FieldLabel text="To date" />
                <Pressable onPress={() => setShowTo(true)}>
                  <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.toDate} filled={!!toDate}>
                    <Text className={`flex-1 text-[13px] font-semibold ${toDate ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1} adjustsFontSizeToFit>
                      {toDate ? formatDayLabel(toDate) : "Select date"}
                    </Text>
                  </InputRow>
                </Pressable>
                <ErrText msg={errors.toDate} />
              </View>
            </View>
            <View className="mb-3.5">
            <FieldLabel text="From duration" />
            <View className="flex-row gap-2">
              {DURATION_OPTIONS.map(opt => {
                const active = fromDuration === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => { setFromDuration(opt.value); if (submitted) setErrors(p => ({ ...p, fromDuration: undefined })) }}
                    className={`flex-1 h-11 rounded-xl border items-center justify-center ${active ? "border-[#1f6b3f] bg-[#e8f3ec]" : "border-[#e1e5ee] bg-[#f9fafc]"}`}
                  >
                    <Text className={`text-[13px] font-semibold ${active ? "text-[#1f6b3f]" : "text-[#64748b]"}`}>{opt.label}</Text>
                  </Pressable>
                )
              })}
            </View>
            <ErrText msg={errors.fromDuration} />
            </View>

            <FieldLabel text="To duration" />
            <View className="flex-row gap-2">
              {DURATION_OPTIONS.map(opt => {
                const active = toDuration === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => { setToDuration(opt.value); if (submitted) setErrors(p => ({ ...p, toDuration: undefined })) }}
                    className={`flex-1 h-11 rounded-xl border items-center justify-center ${active ? "border-[#1f6b3f] bg-[#e8f3ec]" : "border-[#e1e5ee] bg-[#f9fafc]"}`}
                  >
                    <Text className={`text-[13px] font-semibold ${active ? "text-[#1f6b3f]" : "text-[#64748b]"}`}>{opt.label}</Text>
                  </Pressable>
                )
              })}
            </View>
            <ErrText msg={errors.toDuration} />
          </View>

          {/* Reason */}
          <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Reason & location</Text>
          <View
            className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
            <FieldLabel text="Reason for out duty" />
            <TextInput
              value={reason}
              onChangeText={v => {
                setReason(v)
                if (submitted) {
                  const e = !v.trim() ? "Reason is required"
                    : v.trim().length < 10 ? "Minimum 10 characters"
                    : undefined
                  setErrors(p => ({ ...p, reason: e }))
                }
              }}
              placeholder="Describe your reason (minimum 10 characters)"
              placeholderTextColor="#7a8499"
              multiline
              className={`border rounded-xl px-3 py-3 text-[13px] text-[#1b2333] min-h-[96px] ${errors.reason ? "border-red-300 bg-red-50" : "border-[#e1e5ee] bg-[#f9fafc]"}`}
              textAlignVertical="top"
            />
            <ErrText msg={errors.reason} />
            <View className="h-3.5" />
            <FieldLabel text="Address / Location" optional />
            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder="Enter address or location..."
              placeholderTextColor="#7a8499"
              multiline
              className="border border-[#e1e5ee] bg-[#f9fafc] rounded-xl px-3 py-3 text-[13px] text-[#1b2333] min-h-[72px]"
              textAlignVertical="top"
            />
            <View className="h-3.5" />
            <FieldLabel text="Remarks" optional />
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder="Any additional remarks..."
              placeholderTextColor="#7a8499"
              className="border border-[#e1e5ee] bg-[#f9fafc] rounded-xl px-3 h-11 text-[13px] text-[#1b2333]"
            />
          </View>

          {/* Error summary */}
          {hasErrors && (
            <View className="bg-red-50 border border-red-200 rounded-[10px] p-3 mb-4">
              <Text className="text-xs font-bold text-red-700 mb-1">Please fix the errors above before submitting.</Text>
              {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
                <Text key={k} className="text-[11px] text-red-700 ml-1.5">• {v}</Text>
              ))}
            </View>
          )}

          <Text className="text-[11px] text-[#7a8499] text-center leading-[14px] px-3 mt-4 mb-4">
            Ensure all details are correct before submitting. Once submitted, the request will be sent for approval.
          </Text>

        </View>
      </ScrollView>

      {/* Fixed footer */}
      <SafeAreaView edges={["bottom"]} className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]">
        <Pressable
          onPress={handleSubmit}
          disabled={posting}
          className="flex-row items-center justify-center gap-2 bg-[#1f6b3f] active:bg-[#185a34] rounded-[14px] py-[15px] mx-4 mt-3 mb-3"
          style={{ shadowColor: "#1f6b3f", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6, opacity: posting ? 0.7 : 1 }}
        >
          {posting
            ? <><ActivityIndicator size="small" color="#fff" /><Text className="text-[15px] font-bold text-white ml-2">Submitting…</Text></>
            : <Text className="text-[15px] font-bold text-white tracking-[0.2px]">Submit Out Duty Request</Text>
          }
        </Pressable>
        <Pressable onPress={onClose} className="items-center py-2.5">
          <Text className="text-sm text-[#7a8499]">Cancel</Text>
        </Pressable>
      </SafeAreaView>

      {/* Date pickers */}
      <DatePickerModal
        visible={showFrom} onClose={() => setShowFrom(false)} title="Select From Date"
        selected={fromDate} minDate={todayStr()}
        onSelect={v => {
          setFromDate(v)
          if (toDate && new Date(toDate) < new Date(v)) setToDate("")
          if (submitted) setErrors(p => ({ ...p, fromDate: undefined }))
        }}
      />
      <DatePickerModal
        visible={showTo} onClose={() => setShowTo(false)} title="Select To Date"
        selected={toDate} minDate={fromDate || todayStr()}
        onSelect={v => { setToDate(v); if (submitted) setErrors(p => ({ ...p, toDate: undefined })) }}
      />
    </View>
  )
}
