import { useGetRequest } from '@/hooks/api/useGetRequest'
import { usePostRequest } from '@/hooks/api/usePostRequest'
import { Ionicons } from '@expo/vector-icons'
import { Check, ChevronDown, Search, X } from 'lucide-react-native'
import React, { useEffect, useMemo, useState } from 'react'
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
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import LeaveSubmitSuccess from '../../leave-submit-success'
import { useBlockedDates } from '../../../_components/hooks/useBlockedDates'
import { useSelectedEmployeeId } from '@/hooks/selected-employee'
import { useLeaveIdentity } from '../../../_components/hooks/useLeaveIdentity'
import { useLeavePolicy } from '../../../_components/hooks/useLeavePolicy'

// -- Calendar helpers ----------------------------------------------------------

const CAL_MONTHS   = ['January','February','March','April','May','June','July','August','September','October','November','December']
const CAL_DAYS     = ['Su','Mo','Tu','We','Th','Fr','Sa']
const WEEK_DAYS    = ['SUN','MON','TUE','WED','THU','FRI','SAT']
const MONTH_ABBREV = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']
function calDaysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate() }
function calFirstOffset(y: number, m: number)  { return new Date(y, m, 1).getDay() }

// -- Types ---------------------------------------------------------------------

type Step = 'calendar' | 'form' | 'success'

const DURATIONS = [
  { value: 'Full-Day',    label: 'Full Day'    },
  { value: 'First-Half',  label: 'First Half'  },
  { value: 'Second-Half', label: 'Second Half' },
] as const
type DurationValue = typeof DURATIONS[number]['value']

interface FormErrors {
  leaveCode?: string
  remarks?: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

// -- Helpers -------------------------------------------------------------------

function toddmmyyyy(d: Date) {
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}
function toyyyymmdd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function isPast(d: Date) { const t = new Date(); t.setHours(0, 0, 0, 0); return d < t }

const BALANCE_COLORS = ['#1e40af', '#2563eb', '#1d4ed8', '#1e3a8a', '#3b82f6']
const CHIP_COLORS    = ['#1e40af','#0369a1','#0f766e','#7c3aed','#b45309','#be185d','#15803d','#9333ea']

// -- Reusable field pieces -----------------------------------------------------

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
  const tone = error ? 'border-red-300 bg-red-50' : filled ? 'border-[#bfe0cc] bg-[#f4faf6]' : 'border-[#e1e5ee] bg-[#f9fafc]'
  return (
    <View className={`flex-row items-center gap-2.5 border rounded-xl pl-2 pr-3 h-11 ${tone}`}>
      <View className={`w-7 h-7 rounded-md items-center justify-center ${filled ? 'bg-[#dff0e6]' : 'bg-[#eef1f6]'}`}>{icon}</View>
      {children}
    </View>
  )
}

const CARD_STYLE = { shadowColor: '#14213a', shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } as const

function PickerModal({ visible, onClose, title, options, onSelect, selectedValue, loading }: {
  visible: boolean; onClose: () => void; title: string
  options: { value: string; label: string }[]
  onSelect: (value: string, label: string) => void
  selectedValue: string; loading?: boolean
}) {
  const insets = useSafeAreaInsets()
  const [search, setSearch] = useState('')
  const filtered = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase()) ||
    o.value.toLowerCase().includes(search.toLowerCase())
  )
  useEffect(() => { if (!visible) setSearch('') }, [visible])

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-slate-900/50 justify-end">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="bg-white rounded-t-3xl h-[70%]" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />

          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-3">
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-[#1b2333]">{title}</Text>
              {!loading && (
                <Text className="text-[12px] text-[#7a8499] mt-0.5">
                  {filtered.length} {filtered.length === 1 ? 'type' : 'types'} available
                </Text>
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
                <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
                  <X size={13} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {loading ? (
            <View className="py-10 items-center">
              <ActivityIndicator size="small" color="#1f6b3f" />
              <Text className="text-xs text-slate-400 mt-2">Loading leave types...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <View className="py-10 items-center">
              <Text className="text-[13px] text-slate-400">No results found</Text>
            </View>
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
                      <Text className="text-[10px] font-bold text-[#64748b]">{item.value.slice(0, 3).toUpperCase()}</Text>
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

// -- Main Component ------------------------------------------------------------

export default function NewTimeAwayFormModal({ isOpen, onClose, onSuccess }: Props) {
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }, [])

  const [step, setStep] = useState<Step>('calendar')

  const [currentDate, setCurrentDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedDates, setSelectedDates] = useState<Date[]>([])

  const [leaveCode, setLeaveCode]   = useState('')
  const [leaveTitle, setLeaveTitle] = useState('')
  const [showLeaveType, setShowLeaveType] = useState(false)
  const [duration, setDuration]     = useState<DurationValue>('Full-Day')
  const [remarks, setRemarks]     = useState('')
  const [errors, setErrors]       = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [submitApiError, setSubmitApiError] = useState('')
  const [successData, setSuccessData] = useState<{ employeeID: string; dates: string; leaveCode: string } | null>(null)

  const { employeeId: ownId, tenantCode } = useLeaveIdentity()   // logged-in user
  const employeeId = useSelectedEmployeeId()                       // employee the leave is for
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

  const { leaveOptions, loading: leaveLoading } = useLeavePolicy({ isOpen, tenantCode, employeeId })
  const blockedDateMap = useBlockedDates({ isOpen, tenantCode, employeeId })

  const { post, loading: posting } = usePostRequest<any>({
    url: 'leaveApplication',
    onSuccess: () => { setStep('success') },
    onError: (err) => setSubmitApiError(err?.message ?? 'Submission failed. Please try again.'),
  })

  useEffect(() => {
    if (isOpen) {
      setStep('calendar')
      setSelectedDates([])
      setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1))
      setLeaveCode('')
      setLeaveTitle('')
      setDuration('Full-Day')
      setRemarks('')
      setErrors({})
      setSubmitted(false)
      setSubmitApiError('')
      setSuccessData(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (step === 'form' && !leaveCode && leaveOptions.length > 0) {
      setLeaveCode(leaveOptions[0]!.leaveCode)
      setLeaveTitle(leaveOptions[0]!.leaveTitle)
    }
  }, [step, leaveOptions])

  const STATE_COLOR: Record<string, string> = {
    INITIATED:  '#f59e0b',
    PENDING:    '#f59e0b',
    APPROVED:   '#16a34a',
    PROCESSING: '#3b82f6',
  }

  const toggleDate = (iso: string) => {
    if (blockedDateMap[iso]) return
    const d = new Date(iso)
    if (isPast(d)) return
    setSelectedDates(prev =>
      prev.some(s => toyyyymmdd(s) === iso)
        ? prev.filter(s => toyyyymmdd(s) !== iso)
        : [...prev, d]
    )
  }

  const navigate = (dir: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const n = new Date(prev); n.setMonth(prev.getMonth() + (dir === 'next' ? 1 : -1)); return n
    })
  }

  const sorted = useMemo(
    () => [...selectedDates].sort((a, b) => a.getTime() - b.getTime()),
    [selectedDates]
  )

  const handleSubmit = () => {
    setSubmitted(true)
    setSubmitApiError('')
    const errs: FormErrors = {}
    if (!leaveCode.trim()) errs.leaveCode = 'Select a leave type'
    if (!remarks.trim())               errs.remarks = 'Remarks are required'
    else if (remarks.trim().length < 10)  errs.remarks = 'Remarks must be at least 10 characters'
    else if (remarks.trim().length > 500) errs.remarks = 'Remarks must not exceed 500 characters'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    const dateLabel = sorted.length === 1
      ? toddmmyyyy(sorted[0]!)
      : `${toddmmyyyy(sorted[0]!)} – ${toddmmyyyy(sorted[sorted.length - 1]!)}`
    setSuccessData({ employeeID: employeeId, dates: dateLabel, leaveCode })

    const now = new Date()
    const pad = (n: number) => n < 10 ? `0${n}` : String(n)
    const ist = new Date(Date.now() + 330 * 60 * 1000)
    const uploadTime = `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}T${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())}`
    const createdOn = `${uploadTime}.${String(ist.getUTCMilliseconds()).padStart(3, '0')}+05:30`

    post({
      tenant: tenantCode,
      action: 'insert',
      id: '',
      event: 'application',
      collectionName: 'leaveApplication',
      data: {
        tenantCode,
        workflowName: 'leave Application',
        stateEvent: 'NEXT',
        typeOfAbsence: 'Time Away',
        uploadedBy: ownId,
        createdBy: ownId,
        createdOn,
        employeeID: employeeId,
        fromDate: sorted.length ? toddmmyyyy(sorted[0]!) : '',
        toDate:   sorted.length ? toddmmyyyy(sorted[sorted.length - 1]!) : '',
        leaves: sorted.map(d => ({ date: toddmmyyyy(d), leaveCode: leaveCode.trim(), duration })),
        uploadTime,
        organizationCode: tenantCode,
        appliedDate: toyyyymmdd(now),
        workflowState: 'INITIATED',
        remarks: remarks.trim(),
        documents: [],
        documentCount: 0,
      },
    })
  }

  const handleClose = () => { onClose() }

  // -- Success Screen -----------------------------------------------------------

  if (step === 'success') {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <LeaveSubmitSuccess
          variant="success"
          rows={[
            { label: 'Employee ID', value: successData?.employeeID || '—' },
            { label: 'Date(s)',     value: successData?.dates || '—' },
            { label: 'Days',        value: String(sorted.length) },
            { label: 'Leave Type',  value: successData?.leaveCode || '—' },
          ]}
          onDone={() => { onSuccess?.(); handleClose() }}
        />
      </Modal>
    )
  }

  // -- Form Screen --------------------------------------------------------------

  if (step === 'form') {
    const hasErrors = submitted && Object.values(errors).some(Boolean)

    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setStep('calendar')}>
        <View className="flex-1 bg-[#f3f5f9]">
          <SafeAreaView edges={["top"]} className="bg-[#14213a]">
            <View className="flex-row items-center gap-3 px-4 pt-3 pb-5">
              <Pressable onPress={() => setStep('calendar')} hitSlop={8} className="w-7 h-7 items-center justify-center">
                <Ionicons name="arrow-back" size={20} color="#fff" />
              </Pressable>
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-white">Leave details</Text>
                <Text className="text-[11px] text-[#aab4c8] mt-0.5">Fill in details for your time away</Text>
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

            {/* Selected dates */}
            <View className="flex-row items-center justify-between mt-5 mb-2.5">
              <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase">Selected dates</Text>
              <View className="flex-row items-center gap-1 bg-[#e8f3ec] rounded-full px-2.5 py-0.5">
                <Ionicons name="time-outline" size={11} color="#1f6b3f" />
                <Text className="text-[11px] font-semibold text-[#1f6b3f]">{sorted.length} {sorted.length === 1 ? 'day' : 'days'}</Text>
              </View>
            </View>
            <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {sorted.map((d, i) => (
                  <View key={i} className="rounded-xl overflow-hidden border border-[#bfe0cc] min-w-[58px] items-center">
                    <View className="w-full bg-[#1f6b3f] items-center py-[5px]">
                      <Text className="text-[9px] font-black text-[#cfe9d9] tracking-[0.8px]">{WEEK_DAYS[d.getDay()]}</Text>
                    </View>
                    <View className="bg-[#f4faf6] items-center py-2 px-[6px] w-full">
                      <Text className="text-[22px] font-black text-[#1f6b3f] leading-6">{String(d.getDate()).padStart(2, '0')}</Text>
                      <Text className="text-[9px] font-semibold text-[#7a8499] mt-[2px] tracking-[0.3px]">{MONTH_ABBREV[d.getMonth()]} {d.getFullYear()}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>

            {/* Leave details */}
            <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Leave details</Text>
            <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
              <View className="mb-3.5">
                <Label text="Leave type" />
                <TouchableOpacity activeOpacity={0.75} onPress={() => setShowLeaveType(true)}>
                  <InputRow icon={<Ionicons name="layers-outline" size={16} color="#1f6b3f" />} error={!!errors.leaveCode} filled={!!leaveTitle}>
                    <Text className={`flex-1 text-[13px] font-semibold ${leaveTitle ? 'text-[#1b2333]' : 'text-gray-400'}`} numberOfLines={1}>
                      {leaveTitle || 'Select leave type'}
                    </Text>
                    {leaveLoading ? <ActivityIndicator size="small" color="#14213a" /> : <ChevronDown size={14} color="#9ca3af" />}
                  </InputRow>
                </TouchableOpacity>
                <ErrText msg={errors.leaveCode} />
              </View>

              <Label text="Duration" />
              <View className="flex-row gap-2">
                {DURATIONS.map(d => {
                  const active = duration === d.value
                  return (
                    <TouchableOpacity
                      key={d.value}
                      onPress={() => setDuration(d.value)}
                      className={`flex-1 h-11 rounded-xl border items-center justify-center ${active ? 'border-[#1f6b3f] bg-[#e8f3ec]' : 'border-[#e1e5ee] bg-[#f9fafc]'}`}
                    >
                      <Text className={`text-[13px] font-semibold ${active ? 'text-[#1f6b3f]' : 'text-[#64748b]'}`}>{d.label}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>

            {/* Remarks */}
            <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Remarks</Text>
            <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5" style={CARD_STYLE}>
              <Label text="Reason for leave" />
              <TextInput
                value={remarks}
                onChangeText={v => {
                  setRemarks(v)
                  if (submitted) {
                    const e = !v.trim()               ? 'Remarks are required'
                            : v.trim().length < 10    ? 'Minimum 10 characters'
                            : v.trim().length > 500   ? 'Maximum 500 characters'
                            : undefined
                    setErrors(p => ({ ...p, remarks: e }))
                  }
                }}
                placeholder="Enter reason for leave (minimum 10 characters)"
                placeholderTextColor="#9ca3af"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                className={`min-h-[96px] border rounded-xl px-3 py-3 text-[13px] text-[#1b2333] ${errors.remarks ? 'border-red-300 bg-red-50' : 'border-[#e1e5ee] bg-[#f9fafc]'}`}
              />
              <View className="flex-row justify-between mt-1.5">
                <ErrText msg={errors.remarks} />
                <Text className={`text-[11px] ml-auto ${remarks.length > 500 ? 'text-red-500' : 'text-gray-400'}`}>
                  {remarks.length}/500
                </Text>
              </View>
            </View>

            {!!submitApiError && (
              <View className="mt-4 bg-red-50 border border-red-200 rounded-[10px] p-3">
                <Text className="text-xs font-bold text-red-700">{submitApiError}</Text>
              </View>
            )}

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
                : <Text className="text-[15px] font-bold text-white tracking-[0.2px]">Submit Time Away Request</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setStep('calendar')} className="items-center py-2.5">
              <Text className="text-sm text-[#7a8499]">Back to calendar</Text>
            </TouchableOpacity>
          </View>
        </View>

        <PickerModal
          visible={showLeaveType}
          onClose={() => setShowLeaveType(false)}
          title="Select leave type"
          options={leaveOptions.map(o => ({ value: o.leaveCode, label: o.leaveTitle }))}
          selectedValue={leaveCode}
          loading={leaveLoading}
          onSelect={(code, label) => {
            setLeaveCode(code)
            setLeaveTitle(label)
            setErrors(p => ({ ...p, leaveCode: undefined }))
          }}
        />
      </Modal>
    )
  }

  // -- Calendar Screen (step === 'calendar') ------------------------------------

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <View className="flex-1 bg-[#f3f5f9]">
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center gap-3 px-4 pt-3 pb-5">
            <Pressable onPress={handleClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-white">New Leave Request</Text>
              <Text className="text-[11px] text-[#aab4c8] mt-0.5">Select dates for time away</Text>
            </View>
          </View>
        </SafeAreaView>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 140 + insets.bottom }}>

          {/* Leave type chips */}
          {leaveOptions.length > 0 && (
            <View className="mt-4">
              <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mb-2.5">Leave types</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
                {leaveOptions.map((opt, i) => (
                  <View
                    key={opt.leaveCode}
                    className="rounded-full px-3.5 py-2 items-center bg-white border border-[#e7eaf0]"
                  >
                    <Text className="text-[12px] font-semibold text-[#1b2333]">{opt.leaveTitle}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Inline calendar card */}
          {(() => {
            const y = currentDate.getFullYear()
            const m = currentDate.getMonth()
            const todayIso = toyyyymmdd(today)

            const cells: (string | null)[] = []
            for (let i = 0; i < calFirstOffset(y, m); i++) cells.push(null)
            for (let d = 1; d <= calDaysInMonth(y, m); d++) {
              cells.push(`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
            }

            return (
              <View
                className="mt-4 rounded-2xl bg-white border border-[#e7eaf0] overflow-hidden"
                style={CARD_STYLE}
              >
                {/* Month navigation */}
                <View className="flex-row items-center justify-between px-4 py-[14px] border-b border-[#f1f5f9]">
                  <TouchableOpacity onPress={() => navigate('prev')} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center" hitSlop={12}>
                    <Ionicons name="chevron-back" size={18} color="#1b2333" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1))}
                    className="items-center"
                  >
                    <Text className="text-[16px] font-bold text-[#1b2333]">{CAL_MONTHS[m]}</Text>
                    <Text className="text-[11px] text-[#94a3b8] font-semibold mt-[1px]">{y}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => navigate('next')} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center" hitSlop={12}>
                    <Ionicons name="chevron-forward" size={18} color="#1b2333" />
                  </TouchableOpacity>
                </View>

                {/* Day headers */}
                <View className="flex-row px-[10px] py-2 bg-[#f9fafc]">
                  {CAL_DAYS.map((d, k) => (
                    <View key={d} className="flex-1 items-center">
                      <Text className={`text-[11px] font-bold ${k === 0 ? 'text-[#d64545]' : 'text-[#94a3b8]'}`}>{d}</Text>
                    </View>
                  ))}
                </View>

                {/* Day cells */}
                <View className="flex-row flex-wrap px-[10px] py-[6px]">
                  {cells.map((iso, idx) => {
                    if (!iso) return <View key={`e-${idx}`} style={{ width: `${100/7}%` as any }} className="items-center py-[3px]" />
                    const dayNum   = parseInt(iso.split('-')[2]!, 10)
                    const pastDay  = iso < todayIso
                    const appState = blockedDateMap[iso]
                    const blocked  = Boolean(appState)
                    const isToday  = iso === todayIso
                    const selected = selectedDates.some(s => toyyyymmdd(s) === iso)
                    const stateColor = appState ? (STATE_COLOR[appState] ?? '#6b7280') : undefined

                    return (
                      <View key={iso} style={{ width: `${100/7}%` as any }} className="items-center py-[3px]">
                        <TouchableOpacity
                          onPress={() => toggleDate(iso)}
                          disabled={pastDay || blocked}
                          activeOpacity={0.65}
                          className="w-10 h-10 rounded-full items-center justify-center"
                          style={[
                            selected  ? { backgroundColor: '#1f6b3f' } : null,
                            isToday && !selected ? { backgroundColor: '#f4faf6', borderWidth: 1, borderColor: '#1f6b3f' } : null,
                            blocked ? { backgroundColor: `${stateColor}18`, borderWidth: 1, borderColor: `${stateColor}40` } : null,
                            pastDay ? { opacity: 0.25 } : null,
                          ]}
                        >
                          <Text
                            className="text-[14px] font-medium text-[#1b2333]"
                            style={[
                              selected ? { color: '#fff', fontWeight: '800' } : null,
                              isToday && !selected ? { color: '#1f6b3f', fontWeight: '700' } : null,
                              blocked ? { color: stateColor, fontWeight: '700' } : null,
                            ]}
                          >
                            {dayNum}
                          </Text>
                          {blocked && stateColor && (
                            <View className="w-1 h-1 rounded-sm mt-[1px]" style={{ backgroundColor: stateColor }} />
                          )}
                          {isToday && !selected && !blocked && (
                            <View className="w-1 h-1 rounded-sm mt-[1px] bg-[#1f6b3f]" />
                          )}
                        </TouchableOpacity>
                      </View>
                    )
                  })}
                </View>

                {/* Legend */}
                <View className="flex-row flex-wrap gap-3 px-4 py-3 border-t border-[#f1f5f9]">
                  {[
                    { color: '#1f6b3f', label: 'Selected' },
                    { color: '#f59e0b', label: 'Pending' },
                    { color: '#16a34a', label: 'Approved' },
                    { color: '#3b82f6', label: 'Processing' },
                  ].map(l => (
                    <View key={l.label} className="flex-row items-center gap-[5px]">
                      <View className="w-[10px] h-[10px] rounded-[5px]" style={{ backgroundColor: l.color }} />
                      <Text className="text-[10px] text-[#64748b] font-semibold">{l.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )
          })()}

        </ScrollView>

        {/* Fixed footer */}
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
          <View className="flex-row items-center justify-between px-4 pt-3">
            <View className="flex-row items-center gap-1.5">
              <Ionicons name="calendar-outline" size={14} color="#1f6b3f" />
              <Text className="text-[13px] font-semibold text-[#1b2333]">
                {selectedDates.length > 0 ? `${selectedDates.length} day${selectedDates.length !== 1 ? 's' : ''} selected` : 'Tap dates to select'}
              </Text>
            </View>
            {selectedDates.length > 0 && (
              <TouchableOpacity onPress={() => setSelectedDates([])} hitSlop={8}>
                <Text className="text-[12px] text-[#d64545] font-semibold">Clear all</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            onPress={() => setStep('form')}
            disabled={selectedDates.length === 0}
            activeOpacity={0.85}
            className={`flex-row items-center justify-center gap-2 bg-[#1f6b3f] rounded-[14px] py-[15px] mx-4 mt-3 mb-2 ${selectedDates.length === 0 ? 'opacity-40' : ''}`}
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
