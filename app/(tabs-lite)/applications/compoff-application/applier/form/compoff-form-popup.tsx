import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useSelectedEmployeeId } from "@/hooks/selected-employee"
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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import CompoffSubmitSuccess from "../../_components/compoff-submit-success"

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
  expired: boolean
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

function daysAgoStr(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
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

// ── Transaction Picker Modal ──────────────────────────────────────────────────

function TransactionPickerModal({ visible, onClose, transactions, loading, selectedDates, onToggle, onSelectAll, onClearAll }: {
  visible: boolean; onClose: () => void
  transactions: CompOffTransaction[]; loading: boolean
  selectedDates: string[]
  onToggle: (date: string) => void
  onSelectAll: () => void
  onClearAll: () => void
}) {
  const insets = useSafeAreaInsets()
  const selectedCount = selectedDates.length

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-slate-900/50 justify-end">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="bg-white rounded-t-3xl h-[70%]" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />
          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-2">
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-[#1b2333]">Available comp-off dates</Text>
              <Text className="text-[12px] text-[#7a8499] mt-0.5">{selectedCount > 0 ? `${selectedCount} selected` : "Tap to select"}</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center">
                <X size={14} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>

          {transactions.length > 0 && (
            <View className="flex-row justify-end gap-4 px-5 pb-2">
              <TouchableOpacity onPress={onSelectAll}><Text className="text-[12px] text-[#1f6b3f] font-semibold">Select all</Text></TouchableOpacity>
              <TouchableOpacity onPress={onClearAll}><Text className="text-[12px] text-[#7a8499] font-medium">Clear all</Text></TouchableOpacity>
            </View>
          )}

          {loading ? (
            <View className="py-10 items-center">
              <ActivityIndicator size="small" color="#1f6b3f" />
              <Text className="text-xs text-slate-400 mt-2">Loading transactions...</Text>
            </View>
          ) : transactions.length === 0 ? (
            <View className="py-10 items-center px-6">
              <Ionicons name="calendar-outline" size={32} color="#cbd5e1" />
              <Text className="text-[13px] text-slate-400 mt-2 text-center">No comp-off transactions available</Text>
            </View>
          ) : (
            <FlatList
              data={transactions}
              keyExtractor={item => item._id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
              ItemSeparatorComponent={() => <View className="h-px bg-[#f0f2f5] ml-1" />}
              renderItem={({ item }) => {
                const sel = selectedDates.includes(item.date)
                const remaining = getRemainingCompOff(item)
                return (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => onToggle(item.date)}
                    className={`flex-row items-center gap-3 px-3 py-3 rounded-xl ${sel ? "bg-[#e8f3ec]" : ""}`}
                  >
                    <View className={`w-5 h-5 rounded-md border-2 items-center justify-center ${sel ? "border-[#1f6b3f] bg-[#1f6b3f]" : "border-[#cfd5e0]"}`}>
                      {sel && <Check size={11} color="#fff" />}
                    </View>
                    <View className="flex-1">
                      <Text className={`text-[14px] ${sel ? "font-bold text-[#1f6b3f]" : "font-semibold text-[#1b2333]"}`}>{formatDisplayDate(item.date)}</Text>
                      <Text className="text-[11px] text-[#7a8499] mt-0.5">
                        {item.expired ? "Expired" : "Expires"} {formatDisplayDate(item.expireOn)}
                      </Text>
                    </View>
                    {item.expired && (
                      <View className="rounded-full bg-[#fdecec] px-2 py-1 mr-1.5">
                        <Text className="text-[10px] font-bold text-[#c53030]">Expired</Text>
                      </View>
                    )}
                    <View className={`rounded-full px-2.5 py-1 ${item.expired ? "bg-[#fdecec]" : "bg-[#e8f3ec]"}`}>
                      <Text className={`text-[11px] font-bold ${item.expired ? "text-[#c53030]" : "text-[#1f6b3f]"}`}>{remaining} day{remaining !== 1 ? "s" : ""}</Text>
                    </View>
                  </TouchableOpacity>
                )
              }}
            />
          )}

          <View className="px-4 pt-3">
            <TouchableOpacity onPress={onClose} className="py-3.5 rounded-xl bg-[#1f6b3f] items-center justify-center">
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
    <Text className="text-[12px] font-semibold text-[#4b5568] mb-1.5">
      {text}{required && <Text className="text-[#c53030]"> *</Text>}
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

const DURATION_LABEL: Record<Duration, string> = {
  "First-Half": "First Half",
  "Second-Half": "Second Half",
  "Full-Day": "Full Day",
}
const DURATION_ORDER: Duration[] = ["First-Half", "Second-Half", "Full-Day"]

// ── Main Component ────────────────────────────────────────────────────────────

export default function CompoffFormPopup({ onClose, onSuccess }: Props) {
  const insets = useSafeAreaInsets()
  const ownId = useSelector((s: RootState) => s.role.employeeId) ?? ""   // logged-in user
  const employeeId = useSelectedEmployeeId()                              // employee the comp off is for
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

  // Comp-off earned on these days and still available (not expired, not fully availed)
  const { loading: txLoading } = useGetRequest<any>({
    url: "compOff/transactions",
    attendance: false,
    method: "POST",
    enabled: !!(tenantCode && employeeId),
    data: {
      tenantCode,
      organizationCode: tenantCode,
      employeeID: employeeId,
      fromDate: daysAgoStr(365),
      toDate: todayStr(),
      expired: true,
      nonExpired: true,
    },
    onSuccess: (data) => {
      const raw: any[] = Array.isArray(data) ? data : (data?.data ?? [])
      const today = todayStr()
      setTransactions(
        raw
          .map((tx, i): CompOffTransaction => {
            const calculated = Number(tx.calculatedCompOff) || 0
            const available = Number(tx.availableCompOff ?? calculated - (Number(tx.availedCompOff) || 0)) || 0
            const expireOn = tx.expiringOn || tx.expireOn || ""
            // _id can be a string, { $oid } or { timestamp, date }
            const rawId = tx._id
            const id = typeof rawId === "string"
              ? rawId
              : rawId?.$oid ?? (rawId?.timestamp != null ? `${rawId.timestamp}-${tx.date}` : `${tx.date}-${i}`)
            return {
              _id: String(id),
              date: tx.date || "",
              expireOn,
              calculatedCompOff: calculated,
              availedCompOff: Math.max(calculated - available, 0),
              expired: !!expireOn && expireOn < today,
            }
          })
          .filter(tx => !!tx.date)
          // still-valid days first (soonest expiry), expired days after (most recent first)
          .sort((a, b) =>
            a.expired !== b.expired
              ? (a.expired ? 1 : -1)
              : a.expired
                ? new Date(b.date).getTime() - new Date(a.date).getTime()
                : new Date(a.expireOn).getTime() - new Date(b.expireOn).getTime()
          )
      )
    },
    onError: () => setTransactions([]),
  })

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
    // IST = UTC + 5:30, computed with UTC getters (parsing toLocaleString output yields NaN on Hermes)
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    const yyyy = ist.getUTCFullYear(), mm = pad(ist.getUTCMonth() + 1), dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours()), mi = pad(ist.getUTCMinutes()), ss = pad(ist.getUTCSeconds())
    const msStr = String(ist.getUTCMilliseconds()).padStart(3, "0")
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
        uploadedBy: ownId,
        createdBy: ownId,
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
      <CompoffSubmitSuccess
        variant="success"
        rows={[
          { label: "Employee ID", value: successData?.employeeID || "—" },
          { label: "From Date",   value: successData?.fromDate   || "—" },
          { label: "To Date",     value: successData?.toDate     || "—" },
        ]}
        onDone={() => { setShowSuccess(false); onSuccess(); handleClose() }}
      />
    )
  }

  // ── Form ────────────────────────────────────────────────────────────────────

  const hasErrors = submitted && Object.values(errors).some(Boolean)

  const CARD_STYLE = { shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } as const
  const days = fromDate && toDate ? Math.round((new Date(toDate).getTime() - new Date(fromDate).getTime()) / 86400000) + 1 : 0

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      {/* Dark navy header */}
      <SafeAreaView edges={["top"]} className="bg-[#14213a]">
        <View className="flex-row items-center gap-3 px-4 pt-3 pb-5">
          <Pressable onPress={handleClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-[17px] font-bold text-white">New Comp Off Application</Text>
            <Text className="text-[11px] text-[#aab4c8] mt-0.5">Comp Off</Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 140 + insets.bottom }}
      >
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

        {/* Date & duration */}
        <View className="flex-row items-center justify-between mt-5 mb-2.5">
          <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase">Date & duration</Text>
          {days > 0 && (
            <View className="flex-row items-center gap-1 bg-[#e8f3ec] rounded-full px-2.5 py-0.5">
              <Ionicons name="time-outline" size={11} color="#1f6b3f" />
              <Text className="text-[11px] font-semibold text-[#1f6b3f]">{days} {days === 1 ? "day" : "days"}</Text>
            </View>
          )}
        </View>
        <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
          <View className="flex-row gap-2.5 mb-3.5">
            <View className="flex-1">
              <Label text="From date" />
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
              <Label text="To date" />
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
              <Label text="From duration" />
              <View className="flex-row gap-2">
                {DURATION_ORDER.map(d => {
                  const active = fromDuration === d
                  return (
                    <TouchableOpacity key={d} onPress={() => setFromDuration(d)} className={`flex-1 h-11 rounded-xl border items-center justify-center ${active ? "border-[#1f6b3f] bg-[#e8f3ec]" : "border-[#e1e5ee] bg-[#f9fafc]"}`}>
                      <Text className={`text-[13px] font-semibold ${active ? "text-[#1f6b3f]" : "text-[#64748b]"}`}>{DURATION_LABEL[d]}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>
            <View className="">
              <Label text="To duration" />
              <View className="flex-row gap-2">
                {DURATION_ORDER.map(d => {
                  const active = toDuration === d
                  return (
                    <TouchableOpacity key={d} onPress={() => setToDuration(d)} className={`flex-1 h-11 rounded-xl border items-center justify-center ${active ? "border-[#1f6b3f] bg-[#e8f3ec]" : "border-[#e1e5ee] bg-[#f9fafc]"}`}>
                      <Text className={`text-[13px] font-semibold ${active ? "text-[#1f6b3f]" : "text-[#64748b]"}`}>{DURATION_LABEL[d]}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>
        </View>

        {/* Available comp-off dates */}
        <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Comp-off dates</Text>
        <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
          {/* Days the employee is allowed to take comp-off against */}
          <View className="bg-[#f4faf6] border border-[#bfe0cc] rounded-xl p-3 mb-3.5">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-[12px] font-bold text-[#1f6b3f]">Comp-off you can take</Text>
              {txLoading
                ? <ActivityIndicator size="small" color="#1f6b3f" />
                : <Text className="text-[12px] font-bold text-[#1f6b3f]">
                    {transactions.filter(tx => !tx.expired).reduce((n, tx) => n + getRemainingCompOff(tx), 0)} day{transactions.filter(tx => !tx.expired).reduce((n, tx) => n + getRemainingCompOff(tx), 0) !== 1 ? "s" : ""}
                  </Text>}
            </View>
            {!txLoading && transactions.length === 0 && (
              <Text className="text-[12px] text-[#7a8499]">No comp-off days are available right now.</Text>
            )}
            {transactions.slice(0, 4).map(tx => (
              <View key={tx._id} className="flex-row items-center justify-between py-1.5 border-t border-[#dcecE2]">
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold text-[#1b2333]">{formatDisplayDate(tx.date)}</Text>
                  <Text className="text-[11px] text-[#7a8499]">
                    {tx.expired ? "Expired" : "Take before"} {formatDisplayDate(tx.expireOn)}
                  </Text>
                </View>
                <Text className={`text-[12px] font-bold ${tx.expired ? "text-[#c53030]" : "text-[#1f6b3f]"}`}>
                  {getRemainingCompOff(tx)} day{getRemainingCompOff(tx) !== 1 ? "s" : ""}
                </Text>
              </View>
            ))}
            {transactions.length > 4 && (
              <Text className="text-[11px] text-[#7a8499] mt-1">+ {transactions.length - 4} more · tap below to see all</Text>
            )}
          </View>
          <Label text="Available for dates (optional)" required={false} />
          <TouchableOpacity
            onPress={() => setShowTxPicker(true)}
            activeOpacity={0.75}
            className="flex-row items-center justify-center gap-1.5 h-11 rounded-xl border border-dashed border-[#1f6b3f] bg-[#f4faf6]"
          >
            <Plus size={14} color="#1f6b3f" />
            <Text className="text-[13px] text-[#1f6b3f] font-semibold">
              {availForDates.length > 0 ? `${availForDates.length} date${availForDates.length !== 1 ? "s" : ""} selected · edit` : "Select comp-off dates"}
            </Text>
          </TouchableOpacity>
          {availForDates.length > 0 && (
            <View className="flex-row flex-wrap gap-2 mt-3">
              {availForDates.map((d, i) => (
                <View key={i} className="flex-row items-center gap-1.5 bg-[#e8f3ec] rounded-full pl-3 pr-1.5 py-1">
                  <Text className="text-[12px] font-semibold text-[#1f6b3f]">{formatDisplayDate(d)}</Text>
                  <TouchableOpacity onPress={() => setAvailForDates(prev => prev.filter((_, j) => j !== i))} hitSlop={6}>
                    <View className="w-4 h-4 rounded-full bg-[#1f6b3f]/15 items-center justify-center">
                      <X size={10} color="#1f6b3f" />
                    </View>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Remarks */}
        <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Remarks</Text>
        <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
          <Label text="Remarks (optional)" required={false} />
          <TextInput
            value={remarks}
            onChangeText={setRemarks}
            placeholder="Any remarks..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            className="min-h-[96px] border border-[#e1e5ee] bg-[#f9fafc] rounded-xl px-3 py-3 text-[13px] text-[#1b2333]"
          />
        </View>

        {/* Error summary */}
        {hasErrors && (
          <View className="mt-4 bg-red-50 border border-red-200 rounded-[10px] p-3">
            <Text className="text-xs font-bold text-red-700 mb-1">Please fix the errors above before submitting.</Text>
            {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
              <Text key={k} className="text-[11px] text-red-700 ml-1.5">• {v}</Text>
            ))}
          </View>
        )}

        <Text className="mt-4 mb-4 text-[11px] text-[#7a8499] text-center leading-[14px] px-3">
          Ensure all details are correct before submitting. Once submitted, the request will be sent for approval.
        </Text>
      </ScrollView>

      {/* Fixed footer */}
      <SafeAreaView edges={["bottom"]} className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]">
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={posting}
          className="flex-row items-center justify-center gap-2 bg-[#1f6b3f] rounded-[14px] py-[15px] mx-4 mt-3"
          style={{ shadowColor: "#1f6b3f", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6, opacity: posting ? 0.7 : 1 }}
        >
          {posting
            ? <><ActivityIndicator size="small" color="#fff" /><Text className="text-[15px] font-bold text-white ml-2">Submitting…</Text></>
            : <Text className="text-[15px] font-bold text-white tracking-[0.2px]">Submit Comp Off Request</Text>}
        </TouchableOpacity>
        <TouchableOpacity onPress={handleClose} className="items-center py-2.5">
          <Text className="text-sm text-[#7a8499]">Cancel</Text>
        </TouchableOpacity>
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
