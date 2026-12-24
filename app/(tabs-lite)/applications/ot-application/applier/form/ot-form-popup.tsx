import { Ionicons } from "@expo/vector-icons"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useSelectedEmployeeId } from "@/hooks/selected-employee"
import { RootState } from "@/store"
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
import OtSubmitSuccess from "../../_components/ot-submit-success"

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]

interface Props {
  onClose: () => void
  onSuccess: () => void
}

type Errors = Partial<{ date: string; approvedOT: string }>

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`
}

function formatDisplay(iso: string) {
  if (!iso) return ""
  const [yyyy, mm, dd] = iso.split("-")
  if (!yyyy || !mm || !dd) return iso
  const m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
  return `${dd} ${m[parseInt(mm,10)-1]} ${yyyy}`
}

// ── Date Picker ───────────────────────────────────────────────────────────────

function formatDayLabel(iso: string) {
  if (!iso) return ""
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return formatDisplay(iso)
  const M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
  const W = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
  return `${String(d.getDate()).padStart(2, "0")} ${M[d.getMonth()]}, ${W[d.getDay()]}`
}

function DatePickerModal({ visible, onClose, onSelect, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void; selected: string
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
    const count = new Date(year, month+1, 0).getDate()
    const today = new Date(); today.setHours(0,0,0,0)
    return Array.from({ length: count }, (_, i) => {
      const d = i+1
      const date = new Date(year, month, d); date.setHours(0,0,0,0)
      return { d, isToday: date.getTime() === today.getTime() }
    })
  }, [year, month])

  const blanks = Array(new Date(year, month, 1).getDay()).fill(null)
  const prev = () => month === 0 ? (setMonth(11), setYear(y => y-1)) : setMonth(m => m-1)
  const next = () => month === 11 ? (setMonth(0), setYear(y => y+1)) : setMonth(m => m+1)
  const todayIso = todayStr()

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 justify-end bg-black/40" onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()}>
          <View className="bg-white rounded-t-3xl" style={{ paddingBottom: insets.bottom + 16 }}>
            <View className="w-9 h-1 rounded-sm bg-[#e7eaf0] self-center mt-2.5" />
            <View className="flex-row items-center justify-between px-5 pt-3.5 pb-2">
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-[#1b2333]">Select Date</Text>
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
                {days.map(({ d, isToday }) => {
                  const iso = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
                  const sel = iso === selected
                  const sunday = new Date(year, month, d).getDay() === 0
                  return (
                    <View key={d} style={{ width: `${100/7}%` }} className="items-center py-[3px]">
                      <Pressable
                        onPress={() => { onSelect(iso); onClose() }}
                        className={`w-10 h-10 rounded-full items-center justify-center ${sel ? "bg-[#1f6b3f]" : isToday ? "border border-[#1f6b3f] bg-[#f4faf6]" : ""}`}
                      >
                        <Text className={`text-[14px] ${sel ? "font-bold text-white" : isToday ? "font-bold text-[#1f6b3f]" : sunday ? "font-medium text-[#d64545]" : "font-medium text-[#1b2333]"}`}>{d}</Text>
                      </Pressable>
                    </View>
                  )
                })}
              </View>
              <View className="flex-row gap-2.5 mt-3 pt-3 border-t border-[#f0f2f5]">
                <Pressable onPress={onClose} className="flex-1 items-center py-3 rounded-xl bg-[#f3f5f9]">
                  <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
                </Pressable>
                <Pressable onPress={() => { onSelect(todayIso); onClose() }} className="flex-1 items-center py-3 rounded-xl bg-[#e8f3ec]">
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

function FieldLabel({ text, required }: { text: string; required?: boolean }) {
  return (
    <Text className="text-[12px] font-semibold text-[#4b5568] mb-1.5">
      {text}{required && <Text className="text-[#c53030]"> *</Text>}
    </Text>
  )
}

function InputRow({ icon, children, error, filled, disabled }: {
  icon: React.ReactNode; children: React.ReactNode; error?: boolean; filled?: boolean; disabled?: boolean
}) {
  const tone = error ? "border-red-300 bg-red-50" : filled ? "border-[#bfe0cc] bg-[#f4faf6]" : disabled ? "border-[#eceff4] bg-[#f6f7fa]" : "border-[#e1e5ee] bg-[#f9fafc]"
  return (
    <View className={`flex-row items-center gap-2.5 border rounded-xl pl-2 pr-3 h-11 ${tone}`}>
      <View className={`w-7 h-7 rounded-md items-center justify-center ${filled ? "bg-[#dff0e6]" : "bg-[#eef1f6]"}`}>{icon}</View>
      {children}
    </View>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function OtFormPopup({ onClose, onSuccess }: Props) {
  const ownId = useSelector((s: RootState) => s.role.employeeId) ?? ""   // logged-in user
  const employeeId = useSelectedEmployeeId()                              // employee the overtime is for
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

  const [date, setDate]           = useState("")
  const [calculatedOT, setCalculatedOT] = useState(0)
  const [approvedOT, setApprovedOT]     = useState("")
  const [noOTRecord, setNoOTRecord]     = useState(false)
  const [errors, setErrors]       = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [successRows, setSuccessRows] = useState<{ label: string; value: string }[]>([])
  const [showDatePicker, setShowDatePicker] = useState(false)

  useEffect(() => {
    setCalculatedOT(0); setApprovedOT(""); setNoOTRecord(false)
  }, [date, employeeId, tenantCode])

  const { loading: dailyOTLoading } = useGetRequest<any>({
    url: "muster/dailyOT/search",
    method: "POST",
    data: date && employeeId ? [
      { field: "tenantCode",     value: tenantCode,  operator: "eq" },
      { field: "employeeID",     value: employeeId,  operator: "eq" },
      { field: "attendanceDate", value: date,        operator: "eq" },
    ] : [],
    enabled: !!(employeeId && date),
    dependencies: [date, employeeId, tenantCode],
    onSuccess: (data) => {
      if (!data || (Array.isArray(data) && data.length === 0)) { setCalculatedOT(0); setNoOTRecord(true); return }
      setNoOTRecord(false)
      const rec = Array.isArray(data) ? data[0] : data
      setCalculatedOT(rec?.calculatedOT !== undefined ? rec.calculatedOT : 0)
    },
    onError: () => { setCalculatedOT(0); setNoOTRecord(false) },
  })

  const canEnterApprovedOT = !!(employeeId && date && calculatedOT > 0 && !dailyOTLoading)

  const { post: postOT, loading: posting } = usePostRequest<any>({
    url: "otApplication",
    onSuccess: () => setShowSuccess(true),
    onError:   () => setErrors(p => ({ ...p, approvedOT: "Submission failed. Please try again." })),
  })

  const validate = (): Errors => {
    const e: Errors = {}
    if (!date) e.date = "Date is required"
    const val = parseFloat(approvedOT)
    if (approvedOT === "" || isNaN(val)) e.approvedOT = "Approved OT is required"
    else if (val < 0)              e.approvedOT = "Approved OT cannot be negative"
    else if (val > calculatedOT)   e.approvedOT = `Approved OT cannot exceed Calculated OT (${calculatedOT})`
    return e
  }

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    const approvedVal = parseFloat(approvedOT) || 0

    setSuccessRows([
      { label: "Date",          value: formatDisplay(date) },
      { label: "Calculated OT", value: `${calculatedOT} hrs` },
      { label: "Approved OT",   value: `${approvedVal} hrs` },
      { label: "Status",        value: "Pending" },
    ])

    const pad = (n: number) => n < 10 ? `0${n}` : String(n)
    const ist = new Date(Date.now() + 330*60*1000)
    const yy = ist.getUTCFullYear(), mo = pad(ist.getUTCMonth()+1), dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours()), mi = pad(ist.getUTCMinutes()), ss = pad(ist.getUTCSeconds())
    const ms = String(ist.getUTCMilliseconds()).padStart(3,"0")
    const createdOn  = `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`
    const uploadTime = `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}`
    const appliedDate = `${yy}-${mo}-${dd}`

    postOT({
      tenant: tenantCode,
      action: "insert",
      id: null,
      event: "application1",
      collectionName: "otApplication",
      data: {
        employeeID: employeeId,
        date,
        calculatedOT,
        approvedOT: approvedVal,
        tenantCode,
        organizationCode: tenantCode,
        uploadedBy: ownId,
        createdBy: ownId,
        createdOn,
        uploadTime,
        appliedDate,
        workflowState: "INITIATED",
        stateEvent: "NEXT",
        workflowName: "ot Application",
      },
    })
  }

  const hasErrors = submitted && Object.values(errors).some(Boolean)

  if (showSuccess) {
    return (
      <OtSubmitSuccess
        variant="success"
        rows={successRows}
        primaryLabel="Back to Applications"
        showSecondary={false}
        onDone={() => { setShowSuccess(false); onSuccess(); onClose() }}
      />
    )
  }

  const CARD_STYLE = { shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } as const

  return (
    <View className="flex-1 bg-[#f3f5f9]">

      {/* Dark navy header */}
      <SafeAreaView edges={["top"]} className="bg-[#14213a]">
        <View className="flex-row items-center gap-3 px-4 pt-3 pb-5">
          <Pressable onPress={onClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-[17px] font-bold text-white">New OT Application</Text>
            <Text className="text-[11px] text-[#aab4c8] mt-0.5">Overtime</Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        <View className="px-4 pt-4">

          {/* Employee card */}
          <View className="bg-white rounded-2xl border border-[#e7eaf0] p-3.5 flex-row items-center gap-3" style={CARD_STYLE}>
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

          {/* OT details */}
          <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Overtime details</Text>
          <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
            <View className="mb-3.5">
              <FieldLabel text="Date" required />
              <Pressable onPress={() => setShowDatePicker(true)}>
                <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.date} filled={!!date}>
                  <Text className={`flex-1 text-[13px] font-semibold ${date ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1}>
                    {date ? formatDayLabel(date) : "Select date"}
                  </Text>
                  <Ionicons name="chevron-down" size={14} color="#9ca3af" />
                </InputRow>
              </Pressable>
              {!!errors.date && <Text className="mt-1 text-[11px] text-red-700">{errors.date}</Text>}
            </View>

            <View className="flex-row gap-2.5">
              <View className="flex-1">
                <FieldLabel text="Calculated OT" />
                <InputRow icon={<Ionicons name="calculator-outline" size={16} color="#7a8499" />} disabled>
                  {dailyOTLoading ? (
                    <View className="flex-row items-center gap-2 flex-1">
                      <ActivityIndicator size="small" color="#94a3b8" />
                      <Text className="text-[13px] text-[#94a3b8]">Fetching…</Text>
                    </View>
                  ) : (
                    <Text className="flex-1 text-[13px] font-semibold text-[#64748b]">{date ? String(calculatedOT) : "—"}</Text>
                  )}
                </InputRow>
              </View>
              <View className="flex-1">
                <FieldLabel text="Approved OT" required />
                <InputRow icon={<Ionicons name="time-outline" size={16} color={canEnterApprovedOT ? "#1f6b3f" : "#c8cdd8"} />} error={!!errors.approvedOT} filled={!!approvedOT && !errors.approvedOT} disabled={!canEnterApprovedOT}>
                  <TextInput
                    value={approvedOT}
                    onChangeText={v => {
                      setApprovedOT(v)
                      if (submitted) {
                        const val = parseFloat(v)
                        const e = v === "" || isNaN(val) ? "Required"
                          : val < 0 ? "Cannot be negative"
                          : val > calculatedOT ? `Cannot exceed ${calculatedOT}`
                          : undefined
                        setErrors(p => ({ ...p, approvedOT: e }))
                      }
                    }}
                    keyboardType="numeric"
                    placeholder={canEnterApprovedOT ? "Enter hours" : "—"}
                    placeholderTextColor="#9ca3af"
                    editable={canEnterApprovedOT}
                    className="flex-1 text-[13px] font-semibold text-[#1b2333] p-0"
                  />
                </InputRow>
                {!!errors.approvedOT && <Text className="mt-1 text-[11px] text-red-700">{errors.approvedOT}</Text>}
              </View>
            </View>

            {date && !dailyOTLoading && noOTRecord && (
              <View className="flex-row items-center gap-1.5 mt-3.5 bg-[#fff8e6] rounded-lg px-3 py-2">
                <Ionicons name="information-circle-outline" size={14} color="#b45309" />
                <Text className="flex-1 text-[12px] text-[#b45309]">No OT recorded for the selected date.</Text>
              </View>
            )}
          </View>

          {/* error summary */}
          {hasErrors && (
            <View className="bg-red-50 border border-red-200 rounded-[10px] p-3 mt-4">
              <Text className="text-xs font-bold text-red-700 mb-1">Please fix the errors above before submitting.</Text>
              {Object.entries(errors).filter(([,v]) => Boolean(v)).map(([k,v]) => (
                <Text key={k} className="text-[11px] text-red-700 ml-1.5">• {v}</Text>
              ))}
            </View>
          )}

          <Text className="text-[11px] text-[#7a8499] text-center leading-[14px] px-3 mt-4 mb-4">
            Ensure all details are correct before submitting. Once submitted, the request will be sent for approval.
          </Text>

        </View>
      </ScrollView>

      {/* footer */}
      <SafeAreaView edges={["bottom"]} className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]">
        <Pressable
          onPress={handleSubmit}
          disabled={posting || !canEnterApprovedOT}
          className={`flex-row items-center justify-center gap-2 rounded-[14px] py-[15px] mx-4 mt-3 ${posting || !canEnterApprovedOT ? "opacity-50" : ""} bg-[#1f6b3f] active:bg-[#185a34]`}
          style={{ shadowColor: '#1f6b3f', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 }}
        >
          {posting
            ? <><ActivityIndicator size="small" color="#fff" /><Text className="text-[15px] font-bold text-white ml-2">Submitting…</Text></>
            : <Text className="text-[15px] font-bold text-white">Submit OT Application</Text>
          }
        </Pressable>
        <Pressable onPress={onClose} className="items-center py-2.5 active:opacity-70">
          <Text className="text-sm text-[#7a8499]">Cancel</Text>
        </Pressable>
      </SafeAreaView>

      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selected={date}
        onSelect={v => { setDate(v); if (submitted) setErrors(p => ({ ...p, date: undefined })) }}
      />
    </View>
  )
}
