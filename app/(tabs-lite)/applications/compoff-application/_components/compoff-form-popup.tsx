import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { Check, ChevronDown, Plus, X } from "lucide-react-native"
import React, { useEffect, useMemo, useState } from "react"
import { useSelector } from "react-redux"
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

const NAVY = "#13206b"

// ── Types ─────────────────────────────────────────────────────────────────────

type Duration = "Full-Day" | "First-Half" | "Second-Half"
const DURATIONS: Duration[] = ["Full-Day", "First-Half", "Second-Half"]
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]

interface FormErrors {
  fromDate?: string
  toDate?: string
}

interface Props {
  onClose: () => void
  onSuccess: () => void
}

interface CompOffTransaction {
  _id: string
  date: string
  expireOn: string
  calculatedCompOff: number
  availedCompOff: number
}

function getRemainingCompOff(tx: Partial<CompOffTransaction>) {
  return Math.max((Number(tx.calculatedCompOff) || 0) - (Number(tx.availedCompOff) || 0), 0)
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function validate(fields: { fromDate: string; toDate: string }): FormErrors {
  const e: FormErrors = {}
  if (!fields.fromDate) e.fromDate = "From date is required"
  if (!fields.toDate) {
    e.toDate = "To date is required"
  } else if (fields.fromDate && new Date(fields.toDate) < new Date(fields.fromDate)) {
    e.toDate = "To date cannot be before from date"
  }
  return e
}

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

// ── Date Picker ───────────────────────────────────────────────────────────────

function DatePickerModal({ visible, onClose, onSelect, minDate, title, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void
  minDate?: string; title: string; selected: string
}) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  const minObj = useMemo(() => {
    const d = minDate ? new Date(minDate) : new Date(); d.setHours(0, 0, 0, 0); return d
  }, [minDate])

  const days = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate()
    const today = new Date(); today.setHours(0, 0, 0, 0)
    return Array.from({ length: count }, (_, i) => {
      const d = i + 1
      const date = new Date(year, month, d); date.setHours(0, 0, 0, 0)
      return { d, disabled: date < minObj, isToday: date.getTime() === today.getTime() }
    })
  }, [year, month, minObj])

  const blanks = Array(new Date(year, month, 1).getDay()).fill(null)
  const prev = () => month === 0 ? (setMonth(11), setYear(y => y - 1)) : setMonth(m => m - 1)
  const next = () => month === 11 ? (setMonth(0), setYear(y => y + 1)) : setMonth(m => m + 1)

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-[rgba(15,23,42,0.45)] items-center justify-center px-6" onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()} className="bg-white rounded-2xl w-full max-w-[340px] overflow-hidden">
          <View className="bg-[#13206b] px-[14px] py-3 flex-row items-center justify-between">
            <Text className="text-white font-bold text-[13px]">{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-6 h-6 rounded-full bg-white/20 items-center justify-center">
                <X size={13} color="#fff" />
              </View>
            </TouchableOpacity>
          </View>
          <View className="p-[14px]">
            <View className="flex-row items-center justify-between mb-3">
              <TouchableOpacity onPress={prev} className="w-[30px] h-[30px] rounded-[6px] bg-[#f1f5f9] items-center justify-center">
                <View className="rotate-90"><ChevronDown size={14} color="#374151" /></View>
              </TouchableOpacity>
              <Text className="text-[13px] font-bold text-[#0f172a]">{MONTHS[month]} {year}</Text>
              <TouchableOpacity onPress={next} className="w-[30px] h-[30px] rounded-[6px] bg-[#f1f5f9] items-center justify-center">
                <View className="-rotate-90"><ChevronDown size={14} color="#374151" /></View>
              </TouchableOpacity>
            </View>
            <View className="flex-row mb-1">
              {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                <View key={d} className="flex-1 items-center">
                  <Text className="text-[10px] font-bold text-[#94a3b8]">{d}</Text>
                </View>
              ))}
            </View>
            <View className="flex-row flex-wrap">
              {blanks.map((_, i) => <View key={`b${i}`} className="w-[14.28%]" />)}
              {days.map(({ d, disabled, isToday }) => {
                const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
                const sel = iso === selected
                return (
                  <View key={d} className="w-[14.28%] items-center py-[2px]">
                    <TouchableOpacity
                      disabled={disabled}
                      onPress={() => { onSelect(iso); onClose() }}
                      className={`w-[30px] h-[30px] rounded-full items-center justify-center ${sel ? 'bg-[#13206b]' : isToday ? 'bg-[#e0e7ff]' : ''} ${disabled ? 'opacity-25' : ''}`}
                    >
                      <Text className={`text-[11px] ${sel ? 'text-white font-bold' : isToday ? 'text-[#13206b]' : 'text-[#374151]'}`}>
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

// ── Transaction Picker Modal ──────────────────────────────────────────────────

function TransactionPickerModal({ visible, onClose, transactions, loading, selectedDates, onToggle, onSelectAll, onClearAll }: {
  visible: boolean; onClose: () => void
  transactions: CompOffTransaction[]; loading: boolean
  selectedDates: string[]
  onToggle: (date: string) => void
  onSelectAll: () => void
  onClearAll: () => void
}) {
  const selectedCount = selectedDates.length

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-[rgba(15,23,42,0.45)] justify-end">
        <View className="bg-white rounded-t-[20px] max-h-[75%]">
          <View className="w-9 h-1 rounded-sm bg-[#e2e8f0] self-center mt-[10px] mb-1" />
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#f1f5f9]">
            <View>
              <Text className="text-sm font-bold text-[#0f172a]">Available Comp-Off Dates</Text>
              <Text className="text-[11px] text-[#94a3b8] mt-[2px]">{selectedCount > 0 ? `${selectedCount} selected` : "Tap to select"}</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-7 h-7 rounded-[14px] bg-[#f1f5f9] items-center justify-center">
                <X size={13} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>

          <View className="flex-row justify-end gap-3 px-4 py-2 border-b border-[#f1f5f9]">
            <TouchableOpacity onPress={onSelectAll}>
              <Text className="text-xs text-[#13206b] font-semibold">Select All</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClearAll}>
              <Text className="text-xs text-[#64748b]">Clear All</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <View className="py-8 items-center">
              <ActivityIndicator size="small" color={NAVY} />
              <Text className="text-xs text-[#9ca3af] mt-[6px]">Loading transactions...</Text>
            </View>
          ) : transactions.length === 0 ? (
            <View className="py-8 items-center px-6">
              <Ionicons name="calendar-outline" size={32} color="#cbd5e1" />
              <Text className="text-[13px] text-[#9ca3af] mt-2 text-center">No comp-off transactions available</Text>
              <Text className="text-[11px] text-[#9ca3af] mt-1 text-center">Enter an employee ID to load available transactions</Text>
            </View>
          ) : (
            <FlatList
              data={transactions}
              keyExtractor={item => item._id}
              className="max-h-[340px]"
              renderItem={({ item }) => {
                const sel = selectedDates.includes(item.date)
                const remaining = getRemainingCompOff(item)
                return (
                  <TouchableOpacity
                    onPress={() => onToggle(item.date)}
                    className={`flex-row items-center gap-[10px] px-4 py-[13px] border-b border-[#f8fafc] ${sel ? 'bg-[#f0f4ff]' : ''}`}
                  >
                    <View className="flex-1">
                      <Text className={`text-[13px] font-bold ${sel ? 'text-[#13206b]' : 'text-[#0f172a]'}`}>{formatDisplayDate(item.date)}</Text>
                      <Text className="text-[11px] text-[#94a3b8] mt-[2px]">Expires {formatDisplayDate(item.expireOn)}</Text>
                    </View>
                    <View className="rounded-full bg-[#eef2ff] px-2 py-[3px]">
                      <Text className="text-[11px] font-bold text-[#13206b]">{remaining} day{remaining !== 1 ? "s" : ""}</Text>
                    </View>
                    <View className={`w-5 h-5 rounded-[10px] border-[1.5px] items-center justify-center ${sel ? 'border-[#13206b] bg-[#13206b]' : 'border-[#cbd5e1] bg-white'}`}>
                      {sel && <Check size={10} color="#fff" />}
                    </View>
                  </TouchableOpacity>
                )
              }}
            />
          )}

          <View className="p-4">
            <TouchableOpacity onPress={onClose} className="h-11 rounded-[6px] bg-[#13206b] items-center justify-center flex-row">
              <Text className="text-white text-[15px] font-bold">Done{selectedCount > 0 ? ` (${selectedCount})` : ""}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

// ── Reusable field pieces ─────────────────────────────────────────────────────

function Label({ text, required = true }: { text: string; required?: boolean }) {
  return (
    <Text className="text-[10px] text-[#64748b] mb-[6px] font-semibold mt-3">
      {text}{required && <Text className="text-[#ef4444]"> *</Text>}
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text className="mt-1 text-[11px] text-[#b91c1c]">{msg}</Text>
}

function SelectRow({ value, placeholder, onPress, error }: {
  value?: string; placeholder: string; onPress: () => void; error?: string
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      className={`min-h-[38px] border rounded-[6px] px-[10px] flex-row items-center gap-2 ${error ? 'border-[#fca5a5] bg-[#fff5f5]' : 'border-[#e2e8f0] bg-[#f8fafc]'}`}
    >
      <Text className={`flex-1 text-[13px] py-[10px] ${!value ? 'text-[#9ca3af]' : 'text-[#0f172a]'}`} numberOfLines={1}>
        {value || placeholder}
      </Text>
      <ChevronDown size={14} color="#9ca3af" />
    </TouchableOpacity>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function CompoffFormPopup({ onClose, onSuccess }: Props) {
  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [fromDuration, setFromDuration] = useState<Duration>("Full-Day")
  const [toDuration, setToDuration] = useState<Duration>("Full-Day")
  const [availForDates, setAvailForDates] = useState<string[]>([])
  const [remarks, setRemarks] = useState("")
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [successData, setSuccessData] = useState<{ employeeID: string; fromDate: string; toDate: string } | null>(null)

  const [showFrom, setShowFrom] = useState(false)
  const [showTo, setShowTo] = useState(false)
  const [showTxPicker, setShowTxPicker] = useState(false)
  const [transactions, setTransactions] = useState<CompOffTransaction[]>([])

  const { loading: txLoading, refetch: fetchTx } = useGetRequest<any>({
    url: "muster/compOffTransaction/search",
    method: "POST",
    enabled: false,
    data: [
      { field: "tenantCode", operator: "eq", value: tenantCode },
      { field: "employeeID", operator: "eq", value: employeeId },
      { field: "expireOn", operator: "gte", value: todayStr() },
    ],
    onSuccess: (data) => {
      const raw: CompOffTransaction[] = Array.isArray(data) ? data : (data?.data ?? [])
      setTransactions(
        raw
          .filter(tx => !!tx._id && !!tx.date && !!tx.expireOn && getRemainingCompOff(tx) > 0)
          .sort((a, b) => new Date(a.expireOn).getTime() - new Date(b.expireOn).getTime())
      )
    },
    onError: () => setTransactions([]),
  })

  useEffect(() => {
    if (employeeId && tenantCode) void fetchTx()
  }, [employeeId, tenantCode])

const { post, loading: posting } = usePostRequest({
    url: "leaveApplication",
    onSuccess: () => setShowSuccess(true),
    onError: () => setErrors(p => ({ ...p, toDate: "Submission failed. Please try again." })),
  })

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate({ fromDate, toDate })
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSuccessData({
      employeeID: employeeId,
      fromDate: formatDisplayDate(fromDate),
      toDate: formatDisplayDate(toDate),
    })

    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const yyyy = ist.getFullYear(), mm = pad(ist.getMonth() + 1), dd = pad(ist.getDate())
    const hh = pad(ist.getHours()), mi = pad(ist.getMinutes()), ss = pad(ist.getSeconds())
    const msStr = String(ist.getMilliseconds()).padStart(3, "0")
    const createdOn = `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${msStr}+05:30`

    post({
      tenant: tenantCode,
      action: "insert",
      id: "",
      event: "application",
      collectionName: "leaveApplication",
      data: {
        employeeID: employeeId,
        fromDate,
        toDate,
        fromDuration,
        toDuration,
        availForDates,
        remarks: remarks.trim(),
        workflowName: "compOff Application",
        tenantCode,
        uploadedBy: employeeId,
        createdBy: employeeId,
        createdOn,
        uploadTime: createdOn,
        organizationCode: tenantCode,
        stateEvent: "NEXT",
        workflowState: "INITIATED",
        appliedDate: `${yyyy}-${mm}-${dd}`,
      },
    })
  }

  const handleClose = () => {
    setErrors({})
    setSubmitted(false)
    onClose()
  }

  // ── Success ─────────────────────────────────────────────────────────────────

  if (showSuccess) {
    return (
      <View className="flex-1 bg-[#f8fafc]">
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <View className="flex-1 px-[14px] pb-6 items-center justify-center pt-[72px]">

            <View className="absolute w-[220px] h-[220px] rounded-[110px] bg-[#bbf7d0] self-center top-[20%] opacity-20" />

            <View className="w-[110px] h-[110px] rounded-[55px] bg-[#16a34a] items-center justify-center mb-5 elevation-6 overflow-visible">
              <View className="absolute w-[152px] h-[152px] rounded-[76px] bg-[#86efac] opacity-20" />
              <Ionicons name="checkmark" size={42} color="#fff" />
            </View>

            <Text className="text-2xl font-extrabold text-[#0f172a] text-center mb-2">Request Submitted</Text>
            <Text className="text-[13px] text-[#64748b] text-center leading-5 px-[22px] mb-1">
              Your comp off request has been submitted successfully and is now pending approval.
            </Text>

            <View
              className="w-full mt-6 rounded-[20px] border border-[#dbeafe] bg-white p-4 elevation-2"
            >
              <View className="flex-row items-center pb-[14px] border-b border-[#e2e8f0]">
                <View className="w-[34px] h-[34px] rounded-full bg-[#dbeafe] items-center justify-center mr-[10px]">
                  <Ionicons name="document-text-outline" size={16} color="#2563eb" />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold text-[#64748b] uppercase tracking-[0.4px]">Employee ID</Text>
                  <Text className="mt-[2px] text-sm font-extrabold text-[#0f172a]">{successData?.employeeID || "—"}</Text>
                </View>
              </View>
              <View className="flex-row flex-wrap mt-[14px] gap-y-[14px]">
                <View className="w-1/2 pr-3">
                  <Text className="text-[11px] text-[#94a3b8] mb-1">From Date</Text>
                  <Text className="text-[13px] font-bold text-[#0f172a]">{successData?.fromDate || "—"}</Text>
                </View>
                <View className="w-1/2 pr-3">
                  <Text className="text-[11px] text-[#94a3b8] mb-1">To Date</Text>
                  <Text className="text-[13px] font-bold text-[#0f172a]">{successData?.toDate || "—"}</Text>
                </View>
                <View className="w-1/2 pr-3">
                  <Text className="text-[11px] text-[#94a3b8] mb-1">From Duration</Text>
                  <Text className="text-[13px] font-bold text-[#0f172a]">{fromDuration}</Text>
                </View>
                <View className="w-1/2 pr-3">
                  <Text className="text-[11px] text-[#94a3b8] mb-1">Status</Text>
                  <Text className="text-[13px] font-bold text-[#2563eb]">Initiated</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              className="mt-5 h-11 rounded-[6px] bg-[#13206b] items-center justify-center flex-row w-full"
              onPress={() => { setShowSuccess(false); onSuccess(); handleClose() }}
            >
              <Text className="text-white text-[15px] font-bold">Back to Applications</Text>
            </TouchableOpacity>

          </View>
        </ScrollView>
      </View>
    )
  }

  // ── Form ────────────────────────────────────────────────────────────────────

  const hasErrors = submitted && Object.values(errors).some(Boolean)

  return (
    <View className="flex-1 bg-[#f8fafc]">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View className="flex-1 px-[14px] pt-[58px] pb-6">

          {/* Top row */}
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center gap-2">
              <Pressable onPress={handleClose} hitSlop={8} className="w-[30px] h-[30px] rounded-full items-center justify-center bg-[#e2e8f0]">
                <X size={16} color="#0f172a" />
              </Pressable>
              <Text className="text-[20px] font-bold text-[#0f172a]">Comp Off</Text>
            </View>
          </View>

          {/* Title row */}
          <View className="mt-6 flex-row items-center justify-between">
            <Text className="text-[18px] font-semibold text-[#0f172a]">New Application</Text>
            <View className="rounded-full bg-[#13206b] px-[10px] py-[5px]">
              <Text className="text-xs font-bold text-white">Comp Off</Text>
            </View>
          </View>

          {/* Main card */}
          <View className="mt-4 rounded-2xl border border-[#e2e8f0] bg-white p-[14px]">
            <Text className="text-[18px] font-bold text-[#0f172a] text-center">Fill in the details below</Text>
            <Text className="mt-[6px] text-xs text-[#64748b] text-center leading-4 px-2">
              Enter date range, duration, available dates and remarks to submit your comp off request.
            </Text>
            <View className="h-px bg-[#e2e8f0] mt-[14px] mb-1" />

            {/* Employee ID */}
            <Label text="Employee ID" required={false} />
            <View className="min-h-[38px] border border-[#e2e8f0] rounded-[6px] bg-[#f1f5f9] px-[10px] flex-row items-center gap-2">
              <Text className="flex-1 text-[13px] text-[#64748b] py-[10px]">{employeeId || "Loading..."}</Text>
            </View>

            {/* Date range */}
            <View className="flex-row gap-[10px]">
              <View className="flex-1">
                <Label text="From Date" />
                <SelectRow
                  value={fromDate ? formatDisplayDate(fromDate) : ""}
                  placeholder="Select date"
                  onPress={() => setShowFrom(true)}
                  error={errors.fromDate}
                />
                <ErrText msg={errors.fromDate} />
              </View>
              <View className="flex-1">
                <Label text="To Date" />
                <SelectRow
                  value={toDate ? formatDisplayDate(toDate) : ""}
                  placeholder="Select date"
                  onPress={() => setShowTo(true)}
                  error={errors.toDate}
                />
                <ErrText msg={errors.toDate} />
              </View>
            </View>

            {/* Duration pickers */}
            <View className="flex-row gap-[10px]">
              <View className="flex-1">
                <Label text="From Duration" />
                <View className="gap-[6px]">
                  {DURATIONS.map(d => {
                    const active = fromDuration === d
                    return (
                      <TouchableOpacity key={d} onPress={() => setFromDuration(d)} className={`h-[38px] rounded-[6px] border items-center justify-center ${active ? 'border-[#13206b] bg-[#eef2ff]' : 'border-[#e2e8f0] bg-[#f8fafc]'}`}>
                        <Text className={`text-xs font-semibold ${active ? 'text-[#13206b] font-bold' : 'text-[#64748b]'}`}>{d}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </View>
              <View className="flex-1">
                <Label text="To Duration" />
                <View className="gap-[6px]">
                  {DURATIONS.map(d => {
                    const active = toDuration === d
                    return (
                      <TouchableOpacity key={d} onPress={() => setToDuration(d)} className={`h-[38px] rounded-[6px] border items-center justify-center ${active ? 'border-[#13206b] bg-[#eef2ff]' : 'border-[#e2e8f0] bg-[#f8fafc]'}`}>
                        <Text className={`text-xs font-semibold ${active ? 'text-[#13206b] font-bold' : 'text-[#64748b]'}`}>{d}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </View>
            </View>

            {/* Available For Dates */}
            <Label text="Available For Dates" required={false} />
            <TouchableOpacity
              onPress={() => setShowTxPicker(true)}
              className={`flex-row items-center gap-[6px] py-[9px] px-3 rounded-[6px] border border-[#13206b] border-dashed ${availForDates.length > 0 ? 'mb-2' : ''}`}
            >
              <Plus size={13} color={NAVY} />
              <Text className="text-xs text-[#13206b] font-semibold">
                {availForDates.length > 0 ? `${availForDates.length} date${availForDates.length !== 1 ? "s" : ""} selected` : "Select Comp-Off Dates"}
              </Text>
            </TouchableOpacity>
            {availForDates.length > 0 && (
              <View className="gap-[6px]">
                {availForDates.map((d, i) => (
                  <View key={i} className="flex-row gap-2 items-center">
                    <View className="min-h-[38px] border border-[#e2e8f0] rounded-[6px] bg-[#f8fafc] px-[10px] flex-row items-center gap-2 flex-1">
                      <Ionicons name="calendar-outline" size={13} color="#94a3b8" />
                      <Text className="flex-1 text-[13px] text-[#0f172a] py-[10px]">{formatDisplayDate(d)}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setAvailForDates(prev => prev.filter((_, j) => j !== i))}
                      className="w-8 h-8 rounded-lg bg-[#fee2e2] items-center justify-center"
                    >
                      <X size={13} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {/* Remarks */}
            <Label text="Remarks" required={false} />
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder="Any remarks..."
              placeholderTextColor="#9ca3af"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              className="min-h-24 border border-[#e2e8f0] rounded-[6px] bg-[#f8fafc] px-[10px] py-[10px] text-[13px] text-[#0f172a]"
            />
          </View>

          {/* Error summary */}
          {hasErrors && (
            <View className="mt-3 bg-[#fff5f5] border border-[#fecaca] rounded-[10px] p-3">
              <Text className="text-xs font-bold text-[#dc2626] mb-1">Please fix the errors above before submitting.</Text>
              {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
                <Text key={k} className="text-[11px] text-[#b91c1c] ml-[6px] mb-[2px]">• {v}</Text>
              ))}
            </View>
          )}

          {/* Note */}
          <Text className="mt-5 text-[10px] text-[#64748b] text-center leading-[14px] px-3">
            Ensure all details are correct before submitting. Once submitted, the request will be sent for approval.
          </Text>

          {/* Submit */}
          <TouchableOpacity
            className={`mt-3 h-11 rounded-[6px] bg-[#13206b] items-center justify-center flex-row ${posting ? 'opacity-70' : ''}`}
            onPress={handleSubmit}
            disabled={posting}
          >
            {posting ? (
              <><View className="mr-2"><ActivityIndicator size="small" color="#fff" /></View><Text className="text-white text-[15px] font-bold">Submitting...</Text></>
            ) : (
              <Text className="text-white text-[15px] font-bold">Submit Comp Off Request</Text>
            )}
          </TouchableOpacity>

          {/* Cancel link */}
          <TouchableOpacity onPress={handleClose} className="items-center mt-[14px]">
            <Text className="text-xs text-[#64748b]">Cancel</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>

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
      <TransactionPickerModal
        visible={showTxPicker} onClose={() => setShowTxPicker(false)}
        transactions={transactions} loading={txLoading}
        selectedDates={availForDates}
        onToggle={date => setAvailForDates(prev =>
          prev.includes(date) ? prev.filter(d => d !== date) : [...prev, date]
        )}
        onSelectAll={() => setAvailForDates(transactions.map(tx => tx.date))}
        onClearAll={() => setAvailForDates([])}
      />
    </View>
  )
}
