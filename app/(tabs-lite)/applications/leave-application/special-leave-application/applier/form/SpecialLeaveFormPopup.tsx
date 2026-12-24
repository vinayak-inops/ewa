import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { Ionicons } from "@expo/vector-icons"
import { Check, ChevronDown, Search, X } from "lucide-react-native"
import React, { useEffect, useMemo, useState } from "react"
import { useSelectedEmployeeId } from '@/hooks/selected-employee'
import { useBlockedDates } from '../../../_components/hooks/useBlockedDates'
import { useLeaveIdentity } from '../../../_components/hooks/useLeaveIdentity'
import { useSpecialLeavePolicy } from '../../../_components/hooks/useSpecialLeavePolicy'
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import SpecialLeaveDatePicker from './SpecialLeaveDatePicker'
import SpecialLeaveSubmitSuccess from '../../special-leave-submit-success'

const FONT = 'Inter'
const NAVY = '#13206b'

// ── Constants ─────────────────────────────────────────────────────────────────

const LEAVE_TITLES = [
  "Maternity Leave",
  "Paternity Leave",
  "Adoption Leave",
  "Compassionate Leave",
  "Medical Leave",
  "Study Leave",
  "Sabbatical Leave",
  "Other",
]

const DEFAULT_LEAVE_CODE: Record<string, string> = {
  "Maternity Leave":     "ML",
  "Paternity Leave":     "PL",
  "Adoption Leave":      "AL",
  "Compassionate Leave": "CL",
  "Medical Leave":       "MEL",
  "Study Leave":         "SL",
  "Sabbatical Leave":    "SAB",
}

const BALANCE_COLORS = ['#1e40af', '#2563eb', '#1d4ed8', '#1e3a8a', '#3b82f6']

const CAL_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const CAL_DAYS   = ['Su','Mo','Tu','We','Th','Fr','Sa']
function calDaysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate() }
function calFirstOffset(y: number, m: number)  { return new Date(y, m, 1).getDay() }

// ── Types ─────────────────────────────────────────────────────────────────────

type Step = 'calendar' | 'form' | 'success'

interface FormErrors {
  leaveTitle?: string
  fromDate?: string
  toDate?: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function validate(fields: { leaveTitle: string; fromDate: string; toDate: string }): FormErrors {
  const e: FormErrors = {}
  if (!fields.leaveTitle.trim()) e.leaveTitle = "Select or enter a leave title"
  if (!fields.fromDate) e.fromDate = "From date is required"
  if (!fields.toDate) { e.toDate = "To date is required" }
  else if (fields.fromDate && new Date(fields.toDate) < new Date(fields.fromDate)) { e.toDate = "To date cannot be before from date" }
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

function isoToDDMMYYYY(iso: string) {
  if (!iso) return ""
  const [yyyy, mm, dd] = iso.split("-")
  return `${dd}-${mm}-${yyyy}`
}

function calcDays(from: string, to: string): number {
  if (!from || !to) return 0
  const f = new Date(from)
  const t = new Date(to)
  if (isNaN(f.getTime()) || isNaN(t.getTime())) return 0
  const diff = t.getTime() - f.getTime()
  return diff < 0 ? 0 : Math.round(diff / 86400000) + 1
}

// ── Reusable field pieces ─────────────────────────────────────────────────────

const CARD_STYLE = { shadowColor: '#14213a', shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } as const

function Label({ text, optional }: { text: string; optional?: boolean }) {
  return (
    <Text className="text-[12px] font-semibold text-[#4b5568] mb-1.5">
      {text}{optional ? <Text className="text-[#9ca3af] font-normal"> (optional)</Text> : <Text className="text-[#c53030]"> *</Text>}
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
  const tone = error ? 'border-red-300 bg-red-50' : filled ? 'border-[#bfe0cc] bg-[#f4faf6]' : 'border-[#e1e5ee] bg-[#f9fafc]'
  return (
    <View className={`flex-row items-center gap-2.5 border rounded-xl pl-2 pr-3 h-11 ${tone}`}>
      <View className={`w-7 h-7 rounded-md items-center justify-center ${filled ? 'bg-[#dff0e6]' : 'bg-[#eef1f6]'}`}>{icon}</View>
      {children}
    </View>
  )
}

function SelectRow({ value, placeholder, onPress, error, loading, icon }: {
  value?: string; placeholder: string; onPress: () => void
  error?: string; loading?: boolean; icon?: React.ComponentProps<typeof Ionicons>['name']
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75}>
      <InputRow icon={<Ionicons name={icon ?? 'calendar-outline'} size={16} color="#1f6b3f" />} error={!!error} filled={!!value}>
        <Text className={`flex-1 text-[13px] font-semibold ${value ? 'text-[#1b2333]' : 'text-gray-400'}`} numberOfLines={1}>
          {value || placeholder}
        </Text>
        {loading ? <ActivityIndicator size="small" color="#14213a" /> : <ChevronDown size={14} color="#9ca3af" />}
      </InputRow>
    </TouchableOpacity>
  )
}

function PickerModal({ visible, onClose, title, options, onSelect, selectedValue, loading }: {
  visible: boolean; onClose: () => void; title: string
  options: { value: string; label: string }[]
  onSelect: (value: string, label: string) => void
  selectedValue: string; loading?: boolean
}) {
  const insets = useSafeAreaInsets()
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
        <View className="bg-white rounded-t-3xl h-[70%]" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />
          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-3">
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-[#1b2333]">{title}</Text>
              {!loading && options.length > 0 && (
                <Text className="text-[12px] text-[#7a8499] mt-0.5">{filtered.length} {filtered.length === 1 ? 'type' : 'types'} available</Text>
              )}
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center">
                <X size={14} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>

          <View className="px-4 pb-2.5">
            <View className="flex-row items-center bg-[#f3f5f9] rounded-xl px-3 h-11 gap-2 border border-[#e7eaf0]">
              <Search size={16} color="#94a3b8" />
              <TextInput
                value={search} onChangeText={setSearch}
                placeholder="Search leave types..." placeholderTextColor="#94a3b8"
                className="flex-1 text-sm text-[#1b2333]"
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}><X size={13} color="#94a3b8" /></TouchableOpacity>
              )}
            </View>
          </View>

          {loading ? (
            <View className="py-10 items-center">
              <ActivityIndicator size="small" color="#1f6b3f" />
              <Text className="text-xs text-slate-400 mt-2">Loading leave types...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <View className="py-10 items-center"><Text className="text-[13px] text-slate-400">No results found</Text></View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={item => item.value}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
              ItemSeparatorComponent={() => <View className="h-px bg-[#f0f2f5] ml-1" />}
              renderItem={({ item }) => {
                const sel = item.value === selectedValue
                return (
                  <TouchableOpacity
                    onPress={() => { onSelect(item.value, item.label); onClose() }}
                    activeOpacity={0.7}
                    className={`flex-row items-center gap-3 px-3 h-[52px] rounded-xl ${sel ? 'bg-[#e8f3ec]' : ''}`}
                  >
                    <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${sel ? 'border-[#1f6b3f] bg-[#1f6b3f]' : 'border-[#cfd5e0]'}`}>
                      {sel && <Check size={11} color="#fff" />}
                    </View>
                    <Text className={`text-[14px] flex-1 ${sel ? 'font-bold text-[#1f6b3f]' : 'font-medium text-[#1b2333]'}`} numberOfLines={1}>{item.label}</Text>
                    <View className="rounded-md bg-[#eef1f6] px-1.5 py-0.5">
                      <Text className="text-[10px] font-bold text-[#64748b]" numberOfLines={1}>{item.value}</Text>
                    </View>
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

// ── Main Component ────────────────────────────────────────────────────────────

export default function SpecialLeaveFormPopup({ isOpen, onClose, onSuccess }: Props) {
  // Identity + data scope from Redux (set at login by StoreProvider)
  const { employeeId: ownId, tenantCode } = useLeaveIdentity()   // logged-in user
  const employeeId = useSelectedEmployeeId()                       // employee the special leave is for
  const insets = useSafeAreaInsets()
  const { data: profile } = useGetRequest<Record<string, any>>({
    url: 'employeeDetails/profile',
    method: 'POST',
    attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode, isActive: true },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  })
  const empName     = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(' ')
  const empLocation = profile?.deployment?.location?.locationName || ''
  const empInitials = (empName || employeeId).split(' ').filter(Boolean).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()
  const { leaveOptions, loading: leaveLoading } = useSpecialLeavePolicy({ isOpen, tenantCode, employeeId })
  const blockedDateMap = useBlockedDates({ isOpen, tenantCode, employeeId })

  const [leaveTitle, setLeaveTitle] = useState("")
  const [customLeaveTitle, setCustomLeaveTitle] = useState("")
  const [leaveCode, setLeaveCode] = useState("")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [lastDayOfWork, setLastDayOfWork] = useState("")
  const [childDate, setChildDate] = useState("")
  const [remarks, setRemarks] = useState("")
  const [errors, setErrors]   = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [step, setStep]       = useState<Step>('calendar')
  const [successData, setSuccessData] = useState<{ leaveTitle: string; fromDate: string; toDate: string; noOfDays: number } | null>(null)

  const [calCurrentDate, setCalCurrentDate] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1) })
  const [showLeaveTitle, setShowLeaveTitle] = useState(false)
  const [showLastDay, setShowLastDay]       = useState(false)
  const [showChildDate, setShowChildDate]   = useState(false)
  const showChildField =
    leaveTitle === "Maternity Leave" || leaveTitle === "Paternity Leave" || leaveTitle === "Adoption Leave"
  const childDateLabel =
    leaveTitle === "Adoption Leave" ? "Adoption Placement Date" : "Date of Birth of Child"

  const noOfDays = useMemo(() => calcDays(fromDate, toDate), [fromDate, toDate])
  const finalTitle = leaveTitle === "Other" ? customLeaveTitle.trim() : leaveTitle

  useEffect(() => {
    if (isOpen) {
      const n = new Date()
      setStep('calendar')
      setCalCurrentDate(new Date(n.getFullYear(), n.getMonth(), 1))
      setLeaveTitle("")
      setCustomLeaveTitle("")
      setLeaveCode("")
      setFromDate("")
      setToDate("")
      setLastDayOfWork("")
      setChildDate("")
      setRemarks("")
      setErrors({})
      setSubmitted(false)
    }
  }, [isOpen])

  const { post, loading: posting } = usePostRequest<any>({
    url: "specialLeaveApplication",
    onSuccess: () => { setStep('success') },
    onError: () => setErrors(p => ({ ...p, leaveTitle: "Submission failed. Please try again." })),
  })

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate({ leaveTitle: finalTitle, fromDate, toDate })
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSuccessData({
      leaveTitle: finalTitle,
      fromDate: formatDisplayDate(fromDate),
      toDate: formatDisplayDate(toDate),
      noOfDays,
    })

    const pad = (n: number) => n < 10 ? `0${n}` : String(n)
    const ist = new Date(Date.now() + 330 * 60 * 1000)
    const yy = ist.getUTCFullYear(), mo = pad(ist.getUTCMonth()+1), dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours()), mi = pad(ist.getUTCMinutes()), ss = pad(ist.getUTCSeconds())
    const ms = String(ist.getUTCMilliseconds()).padStart(3,"0")
    const resolvedCode = leaveCode.trim() || DEFAULT_LEAVE_CODE[finalTitle] || "PL"

    post({
      tenant: tenantCode, action: "insert", id: null, event: "application",
      collectionName: "specialLeaveApplication",
      data: {
        tenantCode, organizationCode: tenantCode,
        workflowName: "specialLeave Application", stateEvent: "NEXT",
        workflowState: "INITIATED",
        uploadedBy: ownId, createdBy: ownId, employeeID: employeeId,
        appliedDate: `${yy}-${mo}-${dd}`,
        createdOn: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`,
        uploadTime: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}`,
        leaveTitle: finalTitle, leaveCode: resolvedCode,
        fromDate: isoToDDMMYYYY(fromDate), toDate: isoToDDMMYYYY(toDate),
        noOfDays: String(noOfDays),
        lastDayOfWork: lastDayOfWork ? isoToDDMMYYYY(lastDayOfWork) : "",
        DOBOfChild: showChildField && leaveTitle !== "Adoption Leave" ? isoToDDMMYYYY(childDate) : "",
        AdoptionPlacementDate: leaveTitle === "Adoption Leave" ? isoToDDMMYYYY(childDate) : "",
        remarks: remarks.trim(), documents: [], documentCount: 0,
      },
    })
  }

  const handleClose = () => { setErrors({}); setSubmitted(false); onClose() }

  // ── Success ──────────────────────────────────────────────────────────────────

  // ── Calendar Screen ──────────────────────────────────────────────────────────

  if (step === 'calendar') {
    const y = calCurrentDate.getFullYear()
    const m = calCurrentDate.getMonth()
    const todayIso = todayStr()

    const handleDayTap = (iso: string) => {
      if (iso < todayIso || blockedDateMap[iso]) return
      if (!fromDate || iso < fromDate) {
        setFromDate(iso); setToDate(iso)
      } else {
        setToDate(iso)
      }
    }

    const STATE_COLOR: Record<string, string> = {
      INITIATED:  '#f59e0b',
      PENDING:    '#f59e0b',
      APPROVED:   '#16a34a',
      PROCESSING: '#3b82f6',
    }

    const navigateCal = (dir: 'prev' | 'next') => {
      setCalCurrentDate(prev => {
        const n = new Date(prev); n.setMonth(prev.getMonth() + (dir === 'next' ? 1 : -1)); return n
      })
    }

    const cells: (string | null)[] = []
    for (let i = 0; i < calFirstOffset(y, m); i++) cells.push(null)
    for (let d = 1; d <= calDaysInMonth(y, m); d++) {
      cells.push(`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    }

    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <View className="flex-1 bg-[#f3f5f9]">
          <SafeAreaView edges={["top"]} className="bg-[#14213a]">
            <View className="flex-row items-center gap-3 px-4 pt-3 pb-5">
              <Pressable onPress={handleClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
                <Ionicons name="arrow-back" size={20} color="#fff" />
              </Pressable>
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-white">New Special Leave Request</Text>
                <Text className="text-[11px] text-[#aab4c8] mt-0.5">Select dates for time away</Text>
              </View>
            </View>
          </SafeAreaView>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 140 + insets.bottom }}>

            {leaveOptions.length > 0 && (
              <View className="mt-4">
                <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mb-2.5">Available leave types</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
                  {leaveOptions.map(opt => (
                    <View key={opt.leaveCode} className="rounded-full px-3.5 py-2 items-center bg-white border border-[#e7eaf0]">
                      <Text className="text-[12px] font-semibold text-[#1b2333]">{opt.leaveTitle}</Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            <View className="mt-4 rounded-2xl bg-white border border-[#e7eaf0] overflow-hidden" style={CARD_STYLE}>
              <View className="flex-row items-center justify-between px-4 py-3.5 border-b border-[#f1f5f9]">
                <TouchableOpacity onPress={() => navigateCal('prev')} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center" hitSlop={12}>
                  <Ionicons name="chevron-back" size={18} color="#1b2333" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setCalCurrentDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
                  className="items-center"
                >
                  <Text className="text-[16px] font-bold text-[#1b2333]">{CAL_MONTHS[m]}</Text>
                  <Text className="text-[11px] text-[#94a3b8] font-semibold mt-px">{y}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => navigateCal('next')} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center" hitSlop={12}>
                  <Ionicons name="chevron-forward" size={18} color="#1b2333" />
                </TouchableOpacity>
              </View>

              <View className="flex-row px-[10px] py-2 bg-[#f9fafc]">
                {CAL_DAYS.map((d, k) => (
                  <View key={d} className="flex-1 items-center">
                    <Text className={`text-[11px] font-bold ${k === 0 ? 'text-[#d64545]' : 'text-[#94a3b8]'}`}>{d}</Text>
                  </View>
                ))}
              </View>

              <View className="flex-row flex-wrap px-[10px] py-1.5">
                {cells.map((iso, idx) => {
                  if (!iso) return <View key={`e-${idx}`} style={{ width: `${100/7}%` as any }} className="py-[3px]" />
                  const dayNum     = parseInt(iso.split('-')[2]!, 10)
                  const isPast     = iso < todayIso
                  const appState   = blockedDateMap[iso]
                  const isBlocked  = Boolean(appState)
                  const isFrom     = iso === fromDate
                  const isTo       = iso === toDate && toDate !== fromDate
                  const inRange    = Boolean(fromDate && toDate && iso > fromDate && iso < toDate)
                  const isToday    = iso === todayIso
                  const selected   = isFrom || isTo
                  const stateColor = appState ? (STATE_COLOR[appState] ?? '#6b7280') : undefined

                  return (
                    <View key={iso} style={{ width: `${100/7}%` as any, backgroundColor: inRange ? '#e8f3ec' : undefined }} className="items-center py-[3px]">
                      <TouchableOpacity
                        onPress={() => handleDayTap(iso)}
                        disabled={isPast || isBlocked}
                        activeOpacity={0.65}
                        className="w-10 h-10 rounded-full items-center justify-center"
                        style={[
                          selected ? { backgroundColor: '#1f6b3f' } : null,
                          isToday && !selected ? { backgroundColor: '#f4faf6', borderWidth: 1, borderColor: '#1f6b3f' } : null,
                          isBlocked ? { backgroundColor: `${stateColor}18`, borderWidth: 1, borderColor: `${stateColor}40` } : null,
                          isPast ? { opacity: 0.25 } : null,
                        ]}
                      >
                        <Text
                          className="text-[14px] font-medium text-[#1b2333]"
                          style={[
                            selected ? { color: '#fff', fontWeight: '800' } : null,
                            isToday && !selected ? { color: '#1f6b3f', fontWeight: '700' } : null,
                            inRange && !selected ? { color: '#1f6b3f', fontWeight: '600' } : null,
                            isBlocked ? { color: stateColor, fontWeight: '700' } : null,
                          ]}
                        >
                          {dayNum}
                        </Text>
                        {isBlocked && stateColor && <View className="w-1 h-1 rounded-sm mt-px" style={{ backgroundColor: stateColor }} />}
                        {isToday && !selected && !isBlocked && <View className="w-1 h-1 rounded-sm mt-px bg-[#1f6b3f]" />}
                      </TouchableOpacity>
                    </View>
                  )
                })}
              </View>

              <View className="flex-row flex-wrap gap-3 px-4 py-3 border-t border-[#f1f5f9]">
                {[
                  { color: '#1f6b3f', label: 'Selected', square: false },
                  { color: '#cfe9d9', label: 'Range', square: true },
                  { color: '#f59e0b', label: 'Pending', square: false },
                  { color: '#16a34a', label: 'Approved', square: false },
                ].map(l => (
                  <View key={l.label} className="flex-row items-center gap-[5px]">
                    <View className="w-[10px] h-[10px]" style={{ backgroundColor: l.color, borderRadius: l.square ? 2 : 5 }} />
                    <Text className="text-[10px] text-[#64748b] font-semibold">{l.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>

          {/* Fixed footer */}
          <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
            <View className="flex-row items-center justify-between px-4 pt-3">
              <View className="flex-row items-center gap-1.5 flex-1 pr-3">
                <Ionicons name="calendar-outline" size={14} color="#1f6b3f" />
                <Text className="text-[13px] font-semibold text-[#1b2333]" numberOfLines={1}>
                  {fromDate && toDate ? `${formatDisplayDate(fromDate)} – ${formatDisplayDate(toDate)} · ${noOfDays} day${noOfDays !== 1 ? 's' : ''}` : 'Tap a start and end date'}
                </Text>
              </View>
              {!!fromDate && (
                <TouchableOpacity onPress={() => { setFromDate(''); setToDate('') }} hitSlop={8}>
                  <Text className="text-[12px] text-[#d64545] font-semibold">Clear</Text>
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setStep('form')}
              disabled={!fromDate || !toDate}
              activeOpacity={0.85}
              className={`flex-row items-center justify-center gap-2 bg-[#1f6b3f] rounded-[14px] py-[15px] mx-4 mt-3 mb-2 ${!fromDate || !toDate ? 'opacity-40' : ''}`}
              style={{ shadowColor: '#1f6b3f', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 }}
            >
              <Text className="text-[15px] font-bold text-white tracking-[0.2px]">Continue</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    )
  }

  // ── Success ──────────────────────────────────────────────────────────────────

  if (step === 'success') {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <SpecialLeaveSubmitSuccess
          variant="success"
          rows={[
            { label: 'Leave Type', value: successData?.leaveTitle || '—' },
            { label: 'From Date',  value: successData?.fromDate  || '—' },
            { label: 'To Date',    value: successData?.toDate    || '—' },
            { label: 'Days',       value: successData?.noOfDays  ? String(successData.noOfDays) : '—' },
          ]}
          onDone={() => { onSuccess?.(); handleClose() }}
        />
      </Modal>
    )
  }

  // ── Form ─────────────────────────────────────────────────────────────────────

  const hasErrors = submitted && Object.values(errors).some(Boolean)

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <View className="flex-1 bg-[#f3f5f9]">
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center gap-3 px-4 pt-3 pb-5">
            <Pressable onPress={() => setStep('calendar')} hitSlop={8} className="w-7 h-7 items-center justify-center">
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-white">Leave details</Text>
              <Text className="text-[11px] text-[#aab4c8] mt-0.5">Fill in your special leave information</Text>
            </View>
          </View>
        </SafeAreaView>

        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 150 + insets.bottom }}
        >
          {/* Employee card */}
          <View className="bg-white rounded-2xl border border-[#e7eaf0] p-3.5 flex-row items-center gap-3" style={CARD_STYLE}>
            <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
              <Text className="text-[#1f6b3f] font-bold text-[13px]">{empInitials}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{empName || employeeId || 'Loading...'}</Text>
              <Text className="text-xs text-[#7a8499] mt-px" numberOfLines={1}>
                Employee ID {employeeId}{empLocation ? ` · ${empLocation}` : ''}
              </Text>
            </View>
            <View className="flex-row items-center gap-1 border border-[#e7eaf0] rounded-2xl px-2 py-1">
              <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
              <Text className="text-[11px] font-medium text-[#7a8499]">Auto</Text>
            </View>
          </View>

          {/* Leave & dates */}
          <View className="flex-row items-center justify-between mt-5 mb-2.5">
            <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase">Leave & dates</Text>
            {noOfDays > 0 && (
              <View className="flex-row items-center gap-1 bg-[#e8f3ec] rounded-full px-2.5 py-0.5">
                <Ionicons name="time-outline" size={11} color="#1f6b3f" />
                <Text className="text-[11px] font-semibold text-[#1f6b3f]">{noOfDays} {noOfDays === 1 ? 'day' : 'days'}</Text>
              </View>
            )}
          </View>
          <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
            <View className="mb-3.5">
              <Label text="Leave title" />
              <SelectRow
                icon="layers-outline"
                value={leaveTitle || ''}
                placeholder="Select leave title"
                onPress={() => setShowLeaveTitle(true)}
                error={errors.leaveTitle}
                loading={leaveLoading}
              />
              <ErrText msg={errors.leaveTitle} />
            </View>

            <View className="flex-row gap-2.5 mb-3.5">
              <View className="flex-1">
                <Label text="From date" />
                <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} filled={!!fromDate}>
                  <Text className={`flex-1 text-[13px] font-semibold ${fromDate ? 'text-[#1b2333]' : 'text-gray-400'}`} numberOfLines={1} adjustsFontSizeToFit>
                    {fromDate ? formatDisplayDate(fromDate) : 'Not selected'}
                  </Text>
                </InputRow>
              </View>
              <View className="flex-1">
                <Label text="To date" />
                <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} filled={!!toDate}>
                  <Text className={`flex-1 text-[13px] font-semibold ${toDate ? 'text-[#1b2333]' : 'text-gray-400'}`} numberOfLines={1} adjustsFontSizeToFit>
                    {toDate ? formatDisplayDate(toDate) : 'Not selected'}
                  </Text>
                </InputRow>
              </View>
            </View>

            <View className={showChildField ? 'mb-3.5' : ''}>
              <Label text="Last day of work" optional />
              <SelectRow
                value={lastDayOfWork ? formatDisplayDate(lastDayOfWork) : ''}
                placeholder="Select date"
                onPress={() => setShowLastDay(true)}
              />
            </View>

            {showChildField && (
              <View>
                <Label text={childDateLabel} optional />
                <SelectRow
                  value={childDate ? formatDisplayDate(childDate) : ''}
                  placeholder="Select date"
                  onPress={() => setShowChildDate(true)}
                />
              </View>
            )}
          </View>

          {/* Remarks */}
          <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Remarks</Text>
          <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
            <Label text="Remarks" optional />
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder="Reason for special leave..."
              placeholderTextColor="#9ca3af"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              className="min-h-[96px] border border-[#e1e5ee] bg-[#f9fafc] rounded-xl px-3 py-3 text-[13px] text-[#1b2333]"
            />
            <Text className={`text-[11px] text-right mt-1.5 ${remarks.length > 500 ? 'text-red-500' : 'text-gray-400'}`}>{remarks.length}/500</Text>
          </View>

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
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={posting}
            className="flex-row items-center justify-center gap-2 bg-[#1f6b3f] rounded-[14px] py-[15px] mx-4 mt-3"
            style={{ shadowColor: '#1f6b3f', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6, opacity: posting ? 0.7 : 1 }}
          >
            {posting
              ? <><ActivityIndicator size="small" color="#fff" /><Text className="text-[15px] font-bold text-white ml-2">Submitting…</Text></>
              : <Text className="text-[15px] font-bold text-white tracking-[0.2px]">Submit Special Leave Request</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setStep('calendar')} className="items-center py-2.5">
            <Text className="text-sm text-[#7a8499]">Back to calendar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <PickerModal
        visible={showLeaveTitle}
        onClose={() => setShowLeaveTitle(false)}
        title="Select leave title"
        options={leaveOptions.map(o => ({ value: o.leaveCode, label: o.leaveTitle }))}
        selectedValue={leaveCode}
        loading={leaveLoading}
        onSelect={(code, label) => {
          setLeaveTitle(label)
          setLeaveCode(code)
          if (submitted) setErrors(p => ({ ...p, leaveTitle: undefined }))
        }}
      />
      <SpecialLeaveDatePicker
        visible={showLastDay} onClose={() => setShowLastDay(false)} title="Select last day of work"
        selected={lastDayOfWork} minDate={undefined}
        onSelect={v => setLastDayOfWork(v)}
      />
      <SpecialLeaveDatePicker
        visible={showChildDate} onClose={() => setShowChildDate(false)} title={`Select ${childDateLabel.toLowerCase()}`}
        selected={childDate} minDate={undefined}
        onSelect={v => setChildDate(v)}
      />
    </Modal>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f3f5f9' },
  frame: { flex: 1, paddingHorizontal: 14, paddingTop: 58, paddingBottom: 24 },

  // Top row
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leftGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e2e8f0' },
  greeting: { fontFamily: FONT, color: '#0f172a', fontSize: 20, fontWeight: '700' },

  // Title row
  titleRow: { marginTop: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleLabel: { fontFamily: FONT, fontSize: 18, fontWeight: '600', color: '#0f172a' },
  badge: { borderRadius: 999, backgroundColor: NAVY, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { fontFamily: FONT, fontSize: 12, fontWeight: '700', color: '#fff' },

  // Card
  card: { marginTop: 16, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#fff', padding: 14 },
  cardTitle: { fontFamily: FONT, fontSize: 18, fontWeight: '700', color: '#0f172a', textAlign: 'center' },
  cardSub: { fontFamily: FONT, marginTop: 6, fontSize: 12, color: '#64748b', textAlign: 'center', lineHeight: 16, paddingHorizontal: 8 },
  separator: { height: 1, backgroundColor: '#e2e8f0', marginTop: 14, marginBottom: 4 },

  // Labels + inputs
  label: { fontFamily: FONT, fontSize: 10, color: '#64748b', marginBottom: 6, fontWeight: '600', marginTop: 12 },
  inputWrap: {
    minHeight: 38, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 6,
    backgroundColor: '#f8fafc', paddingHorizontal: 10,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  inputError: { borderColor: '#fca5a5', backgroundColor: '#fff5f5' },
  inputText: { fontFamily: FONT, flex: 1, fontSize: 13, color: '#0f172a', paddingVertical: 10 },
  placeholder: { color: '#9ca3af' },
  textArea: {
    fontFamily: FONT, minHeight: 96, borderWidth: 1, borderColor: '#e2e8f0',
    borderRadius: 6, backgroundColor: '#f8fafc', paddingHorizontal: 10,
    paddingVertical: 10, fontSize: 13, color: '#0f172a',
  },
  errText: { fontFamily: FONT, marginTop: 4, fontSize: 11, color: '#b91c1c' },
  readOnlyWrap: {
    minHeight: 38, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 6,
    backgroundColor: '#f1f5f9', paddingHorizontal: 10,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },

  // Chips (leave title selector)
  chip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1,
    borderColor: '#e2e8f0', backgroundColor: '#f8fafc',
  },
  chipActive: { borderColor: NAVY, backgroundColor: NAVY },
  chipText: { fontFamily: FONT, fontSize: 12, fontWeight: '600', color: '#374151' },
  chipTextActive: { color: '#fff' },

  // Toggle (type of absence)
  toggleBtn: {
    flex: 1, height: 38, borderRadius: 6, borderWidth: 1, borderColor: '#e2e8f0',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc',
  },
  toggleActive: { borderColor: NAVY, backgroundColor: '#eef2ff' },
  toggleText: { fontFamily: FONT, fontSize: 12, fontWeight: '600', color: '#64748b' },
  toggleTextActive: { color: NAVY, fontWeight: '700' },

  // Days badge
  daysBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8,
    backgroundColor: '#eef2ff', borderWidth: 1, borderColor: '#c7d2fe',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7,
  },
  daysBadgeText: { fontFamily: FONT, fontSize: 13, fontWeight: '600', color: NAVY },

  // Error box
  errBox: { marginTop: 12, backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#fecaca', borderRadius: 10, padding: 12 },
  errBoxTitle: { fontFamily: FONT, fontSize: 12, fontWeight: '700', color: '#dc2626', marginBottom: 4 },
  errBoxItem: { fontFamily: FONT, fontSize: 11, color: '#b91c1c', marginLeft: 6, marginBottom: 2 },

  // Note + button
  note: { fontFamily: FONT, marginTop: 20, fontSize: 10, color: '#64748b', textAlign: 'center', lineHeight: 14, paddingHorizontal: 12 },
  btn: { marginTop: 12, height: 44, borderRadius: 6, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  btnDisabled: { opacity: 0.7 },
  btnText: { fontFamily: FONT, color: '#fff', fontSize: 15, fontWeight: '700' },
  cancelLink: { fontFamily: FONT, fontSize: 12, color: '#64748b' },
  muted: { fontFamily: FONT, fontSize: 12, color: '#9ca3af' },

  // Success screen
  bgOrb: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: '#bbf7d0', top: '20%', alignSelf: 'center' },
  iconShell: { width: 110, height: 110, borderRadius: 55, backgroundColor: '#16a34a', alignItems: 'center', justifyContent: 'center', marginBottom: 20, shadowColor: '#16a34a', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6, overflow: 'visible' },
  iconRipple: { position: 'absolute', width: 152, height: 152, borderRadius: 76, backgroundColor: '#86efac' },
  successTitle: { fontFamily: FONT, fontSize: 24, fontWeight: '800', color: '#0f172a', textAlign: 'center', marginBottom: 8 },
  successSub: { fontFamily: FONT, fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 20, paddingHorizontal: 22, marginBottom: 4 },
  successCard: { width: '100%', marginTop: 24, borderRadius: 20, borderWidth: 1, borderColor: '#dbeafe', backgroundColor: '#fff', padding: 16, shadowColor: '#0f172a', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  successRefRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  successRefIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#dbeafe', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  successRefLabel: { fontFamily: FONT, fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 },
  successRefValue: { fontFamily: FONT, marginTop: 2, fontSize: 14, fontWeight: '800', color: '#0f172a' },
  successGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, rowGap: 14 },
  successGridItem: { width: '50%', paddingRight: 12 },
  successGridLabel: { fontFamily: FONT, fontSize: 11, color: '#94a3b8', marginBottom: 4 },
  successGridValue: { fontFamily: FONT, fontSize: 13, fontWeight: '700', color: '#0f172a' },

  // ── Calendar screen ──────────────────────────────────────────────────────────
  sectionLabel: { fontFamily: FONT, fontSize: 10, fontWeight: '700', color: '#94a3b8', letterSpacing: 0.6, marginBottom: 8 },

  calCard:       { marginTop: 14, borderRadius: 20, backgroundColor: '#fff', shadowColor: '#0f172a', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3, overflow: 'hidden' },
  calMonthNav:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  calNavBtn:     { width: 34, height: 34, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  calMonthLabelWrap: { alignItems: 'center' },
  calMonthLabel: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: '#0f172a' },
  calYearLabel:  { fontFamily: FONT, fontSize: 11, color: '#94a3b8', fontWeight: '600', marginTop: 1 },

  calDayHeaders: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#f8fafc' },
  calDayHeaderCell: { flex: 1, alignItems: 'center' },
  calDayHeaderText: { fontFamily: FONT, fontSize: 11, fontWeight: '700', color: '#94a3b8' },

  calGrid:        { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingVertical: 6 },
  calCell:        { width: `${100/7}%` as any, alignItems: 'center', paddingVertical: 3 },
  calCellInRange: { backgroundColor: '#dbeafe' },
  calDayBtn:      { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  calDayBtnSelected: { backgroundColor: NAVY, shadowColor: NAVY, shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  calDayBtnToday: { backgroundColor: '#e0e7ff' },
  calDayNum:      { fontFamily: FONT, fontSize: 12, color: '#374151', fontWeight: '500' },
  calDayNumSelected: { color: '#fff', fontWeight: '800' },
  calDayDot:      { width: 4, height: 4, borderRadius: 2, marginTop: 1 },

  calLegend:     { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  calLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  calLegendDot:  { width: 10, height: 10 },
  calLegendText: { fontFamily: FONT, fontSize: 10, color: '#64748b', fontWeight: '600' },

  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0' },

  // Bottom sheet picker
  sheetBg:      { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet:        { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%' },
  sheetHandle:  { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginTop: 12, marginBottom: 4 },
  sheetHead:    { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  sheetTitle:   { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: '#0f172a' },
  sheetClose:   { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  searchWrap:   { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 10, borderWidth: 1.5, borderColor: '#e2e8f0', paddingHorizontal: 12, height: 42 },
  optRow:       { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  optLabel:     { fontFamily: FONT, fontSize: 13, color: '#374151', flex: 1, lineHeight: 18 },
  optCheck:     { width: 22, height: 22, borderRadius: 11, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center' },
  optCodeBadge: { borderRadius: 6, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, minWidth: 42, alignItems: 'center' },
  optCodeText:  { fontFamily: FONT, fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },

  // legacy (kept for form/success screens)
  balanceChip:      { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', minWidth: 72 },
  balanceChipValue: { fontSize: 15, fontWeight: '800', fontFamily: FONT },
  balanceChipCode:  { fontSize: 10, fontWeight: '700', marginTop: 1, fontFamily: FONT },
  balanceChipUnit:  { fontSize: 9, fontFamily: FONT },
  dayHead:          { fontFamily: FONT, fontSize: 10, fontWeight: '700', color: '#94a3b8' },
  dayNum:           { fontFamily: FONT, fontSize: 11, color: '#374151' },

})
