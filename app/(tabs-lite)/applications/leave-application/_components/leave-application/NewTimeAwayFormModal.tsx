import { usePostRequest } from '@/hooks/api/usePostRequest'
import { Ionicons } from '@expo/vector-icons'
import { Check, ChevronDown, Search, X } from 'lucide-react-native'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useBlockedDates } from '../hooks/useBlockedDates'
import { useLeaveIdentity } from '../hooks/useLeaveIdentity'
import { useLeavePolicy } from '../hooks/useLeavePolicy'

// ── Calendar helpers ──────────────────────────────────────────────────────────

const CAL_MONTHS   = ['January','February','March','April','May','June','July','August','September','October','November','December']
const CAL_DAYS     = ['Su','Mo','Tu','We','Th','Fr','Sa']
const WEEK_DAYS    = ['SUN','MON','TUE','WED','THU','FRI','SAT']
const MONTH_ABBREV = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']
function calDaysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate() }
function calFirstOffset(y: number, m: number)  { return new Date(y, m, 1).getDay() }

// ── Types ─────────────────────────────────────────────────────────────────────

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

// ── Helpers ───────────────────────────────────────────────────────────────────

function toddmmyyyy(d: Date) {
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}
function toyyyymmdd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function isPast(d: Date) { const t = new Date(); t.setHours(0, 0, 0, 0); return d < t }

const BALANCE_COLORS = ['#1e40af', '#2563eb', '#1d4ed8', '#1e3a8a', '#3b82f6']
const CHIP_COLORS    = ['#1e40af','#0369a1','#0f766e','#7c3aed','#b45309','#be185d','#15803d','#9333ea']

// ── Reusable field pieces ─────────────────────────────────────────────────────

function Label({ text }: { text: string }) {
  return <Text className="text-[10px] text-[#64748b] mb-[6px] font-semibold mt-3">{text} <Text className="text-[#ef4444]">*</Text></Text>
}
function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text className="mt-1 text-[11px] text-[#b91c1c]">{msg}</Text>
}

function SelectRow({ value, placeholder, onPress, error, loading }: {
  value?: string; placeholder: string; onPress: () => void
  error?: string; loading?: boolean
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      className={`min-h-[38px] border rounded-[6px] px-[10px] flex-row items-center gap-[6px] ${error ? 'border-[#fca5a5] bg-[#fff5f5]' : 'border-[#e2e8f0] bg-[#f8fafc]'}`}
    >
      <Text className={`flex-1 text-[13px] py-[10px] ${!value ? 'text-[#9ca3af]' : 'text-[#0f172a]'}`} numberOfLines={1}>
        {value || placeholder}
      </Text>
      {loading
        ? <ActivityIndicator size="small" color="#13206b" />
        : <ChevronDown size={14} color="#9ca3af" />
      }
    </TouchableOpacity>
  )
}

function PickerModal({ visible, onClose, title, options, onSelect, selectedValue, loading }: {
  visible: boolean; onClose: () => void; title: string
  options: { value: string; label: string }[]
  onSelect: (value: string, label: string) => void
  selectedValue: string; loading?: boolean
}) {
  const [search, setSearch] = useState('')
  const filtered = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase()) ||
    o.value.toLowerCase().includes(search.toLowerCase())
  )
  useEffect(() => { if (!visible) setSearch('') }, [visible])

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-[#0f172a]/[0.55] justify-end">
        <View className="bg-white rounded-t-[24px] max-h-[85%]">
          <View className="w-10 h-1 rounded-sm bg-[#e2e8f0] self-center mt-3 mb-1" />

          {/* Header */}
          <View className="flex-row items-start justify-between px-4 py-[14px] border-b border-[#f1f5f9]">
            <View className="flex-1">
              <Text className="text-[16px] font-extrabold text-[#0f172a]">{title}</Text>
              {!loading && (
                <Text className="text-[11px] text-[#9ca3af] mt-[2px]">
                  {filtered.length} type{filtered.length !== 1 ? 's' : ''} available
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-8 h-8 rounded-2xl bg-[#f1f5f9] items-center justify-center">
                <X size={14} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View className="px-[14px] py-[10px] border-b border-[#f1f5f9]">
            <View className="flex-row items-center bg-[#f8fafc] rounded-[10px] border-[1.5px] border-[#e2e8f0] px-[10px] h-[42px]">
              <Search size={14} color="#9ca3af" />
              <TextInput
                value={search} onChangeText={setSearch}
                placeholder="Search leave types..." placeholderTextColor="#9ca3af"
                className="flex-1 ml-2 text-[13px] text-[#0f172a]"
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
                  <View className="w-[18px] h-[18px] rounded-[9px] bg-[#e2e8f0] items-center justify-center">
                    <X size={10} color="#64748b" />
                  </View>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Content */}
          {loading ? (
            <View className="py-12 items-center gap-[10px]">
              <ActivityIndicator size="large" color="#13206b" />
              <Text className="text-[13px] text-[#9ca3af]">Loading leave types...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <View className="py-12 items-center gap-[6px]">
              <View className="w-11 h-11 rounded-[22px] bg-[#f1f5f9] items-center justify-center mb-1">
                <Search size={20} color="#94a3b8" />
              </View>
              <Text className="text-[14px] font-semibold text-[#374151]">No results found</Text>
              <Text className="text-[11px] text-[#9ca3af]">Try a different search term</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={item => item.value}
              style={{ maxHeight: '80%' }}
              ItemSeparatorComponent={() => <View className="h-px bg-[#f8fafc] ml-4" />}
              renderItem={({ item, index }) => {
                const sel = item.value === selectedValue
                const chipColor = CHIP_COLORS[index % CHIP_COLORS.length]!
                return (
                  <TouchableOpacity
                    onPress={() => { onSelect(item.value, item.label); onClose() }}
                    activeOpacity={0.7}
                    className={`flex-row items-center gap-3 px-4 py-[13px] ${sel ? 'bg-[#eef2ff] border-l-[3px] border-l-[#13206b]' : ''}`}
                  >
                    <View
                      className="rounded-[6px] border px-[6px] py-[3px] items-center justify-center min-w-[36px]"
                      style={{ backgroundColor: `${chipColor}18`, borderColor: `${chipColor}40` }}
                    >
                      <Text className="text-[10px] font-black tracking-[0.4px]" style={{ color: chipColor }}>{item.value.slice(0, 3).toUpperCase()}</Text>
                    </View>
                    <Text className={`text-[13px] flex-1 ${sel ? 'text-[#13206b] font-bold' : 'text-[#374151]'}`} numberOfLines={2}>{item.label}</Text>
                    <View className={`w-[22px] h-[22px] rounded-[11px] items-center justify-center ${sel ? 'bg-[#13206b]' : 'bg-transparent border-[1.5px] border-[#d1d5db]'}`}>
                      {sel && <Check size={11} color="#fff" />}
                    </View>
                  </TouchableOpacity>
                )
              }}
            />
          )}

          <View className="h-5" />
        </View>
      </View>
    </Modal>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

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

  const { employeeId, tenantCode } = useLeaveIdentity()

  const pulseAnim = useRef(new Animated.Value(0)).current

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
    if (step !== 'success') return
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [step])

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
        uploadedBy: employeeId,
        createdBy: employeeId,
        createdOn: now.toISOString(),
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

  // ── Success Screen ───────────────────────────────────────────────────────────

  if (step === 'success') {
    const rippleScale   = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.28] })
    const rippleOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.03] })

    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <View className="flex-1 bg-[#f8fafc]">
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
            <View className="flex-1 px-[14px] pt-[72px] pb-6 items-center justify-center">

              <Animated.View
                pointerEvents="none"
                className="absolute w-[220px] h-[220px] rounded-[110px] bg-[#bbf7d0] self-center"
                style={{ top: '20%' as any, opacity: rippleOpacity, transform: [{ scale: rippleScale }] }}
              />

              <View
                className="w-[110px] h-[110px] rounded-[55px] bg-[#16a34a] items-center justify-center mb-5 overflow-visible"
                style={{ shadowColor: '#16a34a', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}
              >
                <Animated.View
                  pointerEvents="none"
                  className="absolute w-[152px] h-[152px] rounded-[76px] bg-[#86efac]"
                  style={{ opacity: rippleOpacity, transform: [{ scale: rippleScale }] }}
                />
                <Ionicons name="checkmark" size={42} color="#fff" />
              </View>

              <Text className="text-2xl font-extrabold text-[#0f172a] text-center mb-2">Request Submitted</Text>
              <Text className="text-[13px] text-[#64748b] text-center leading-5 px-[22px] mb-1">
                Your time away request has been submitted successfully and is now pending approval.
              </Text>

              <View
                className="w-full mt-6 rounded-[20px] border border-[#dbeafe] bg-white p-4"
                style={{ shadowColor: '#0f172a', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 }}
              >
                <View className="flex-row items-center pb-[14px] border-b border-[#e2e8f0]">
                  <View className="w-[34px] h-[34px] rounded-[17px] bg-[#dbeafe] items-center justify-center mr-[10px]">
                    <Ionicons name="document-text-outline" size={16} color="#2563eb" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold text-[#64748b] uppercase tracking-[0.4px]">Employee ID</Text>
                    <Text className="mt-[2px] text-[14px] font-extrabold text-[#0f172a]">{successData?.employeeID || '—'}</Text>
                  </View>
                </View>
                <View className="flex-row flex-wrap mt-[14px] gap-y-[14px]">
                  <View className="w-1/2 pr-3">
                    <Text className="text-[11px] text-[#94a3b8] mb-1">Date(s)</Text>
                    <Text className="text-[13px] font-bold text-[#0f172a]">{successData?.dates || '—'}</Text>
                  </View>
                  <View className="w-1/2 pr-3">
                    <Text className="text-[11px] text-[#94a3b8] mb-1">Days</Text>
                    <Text className="text-[13px] font-bold text-[#0f172a]">{sorted.length}</Text>
                  </View>
                  <View className="w-1/2 pr-3">
                    <Text className="text-[11px] text-[#94a3b8] mb-1">Leave Type</Text>
                    <Text className="text-[13px] font-bold text-[#0f172a]">{successData?.leaveCode || '—'}</Text>
                  </View>
                  <View className="w-1/2 pr-3">
                    <Text className="text-[11px] text-[#94a3b8] mb-1">Status</Text>
                    <Text className="text-[13px] font-bold text-[#2563eb]">Initiated</Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                className="mt-5 w-full h-11 rounded-[6px] bg-[#13206b] items-center justify-center flex-row"
                onPress={() => { onSuccess?.(); handleClose() }}
              >
                <Text className="text-white text-[15px] font-bold">Back to Applications</Text>
              </TouchableOpacity>

            </View>
          </ScrollView>
        </View>
      </Modal>
    )
  }

  // ── Form Screen ──────────────────────────────────────────────────────────────

  if (step === 'form') {
    const hasErrors = submitted && Object.values(errors).some(Boolean)

    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setStep('calendar')}>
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
                  <Pressable onPress={() => setStep('calendar')} hitSlop={8} className="w-[30px] h-[30px] rounded-[15px] items-center justify-center bg-[#e2e8f0]">
                    <X size={16} color="#0f172a" />
                  </Pressable>
                  <Text className="text-[#0f172a] text-[20px] font-bold">Time Away</Text>
                </View>
              </View>

              {/* Title row */}
              <View className="mt-6 flex-row items-center justify-between">
                <Text className="text-[18px] font-semibold text-[#0f172a]">New Application</Text>
                <View className="rounded-[999px] bg-[#13206b] px-[10px] py-[5px]">
                  <Text className="text-[12px] font-bold text-white">Time Away</Text>
                </View>
              </View>

              {/* ── Main card ── */}
              <View className="mt-4 rounded-2xl border border-[#e2e8f0] bg-white p-[14px]">
                <Text className="text-[18px] font-bold text-[#0f172a] text-center">Fill in the details below</Text>
                <Text className="mt-[6px] text-[12px] text-[#64748b] text-center leading-4 px-2">Select your leave type, duration, and add remarks to submit your time away request.</Text>

                <View className="h-px bg-[#e2e8f0] mt-[14px] mb-1" />

                {/* Selected Dates */}
                <View className="flex-row items-center justify-between mt-3 mb-2">
                  <Text className="text-[10px] text-[#64748b] font-semibold">Selected Dates <Text className="text-[#ef4444]">*</Text></Text>
                  <View className="flex-row items-center gap-1 bg-[#eef2ff] rounded-[999px] px-[10px] py-1">
                    <Ionicons name="checkmark-circle" size={11} color="#13206b" />
                    <Text className="text-[11px] font-bold text-[#13206b]">{sorted.length} day{sorted.length !== 1 ? 's' : ''}</Text>
                  </View>
                </View>

                {/* Individual date cards */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                >
                  {sorted.map((d, i) => (
                    <View key={i} className="rounded-[10px] overflow-hidden border border-[#c7d2fe] min-w-[58px] items-center">
                      <View className="w-full bg-[#13206b] items-center py-[5px]">
                        <Text className="text-[9px] font-black text-[#a5b4fc] tracking-[0.8px]">{WEEK_DAYS[d.getDay()]}</Text>
                      </View>
                      <View className="bg-[#f0f4ff] items-center py-2 px-[6px] w-full">
                        <Text className="text-[22px] font-black text-[#13206b] leading-6">{String(d.getDate()).padStart(2, '0')}</Text>
                        <Text className="text-[9px] font-semibold text-[#64748b] mt-[2px] tracking-[0.3px]">{MONTH_ABBREV[d.getMonth()]} {d.getFullYear()}</Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>

                {/* Leave Type */}
                <Label text="Leave Type" />
                <SelectRow
                  value={leaveTitle || ''}
                  placeholder="Select leave type"
                  onPress={() => setShowLeaveType(true)}
                  error={errors.leaveCode}
                  loading={leaveLoading}
                />
                <ErrText msg={errors.leaveCode} />

                {/* Duration */}
                <Text className="text-[10px] text-[#64748b] mb-[6px] font-semibold mt-3">Duration <Text className="text-[#ef4444]">*</Text></Text>
                <View className="flex-row gap-[10px] mt-1">
                  {DURATIONS.map(d => {
                    const active = duration === d.value
                    return (
                      <TouchableOpacity
                        key={d.value}
                        onPress={() => setDuration(d.value)}
                        className={`flex-1 h-[38px] rounded-[6px] border items-center justify-center py-1 ${active ? 'border-[#13206b] bg-[#eef2ff]' : 'border-[#e2e8f0] bg-[#f8fafc]'}`}
                      >
                        <Text className={`text-[12px] ${active ? 'font-bold text-[#13206b]' : 'font-semibold text-[#64748b]'}`}>{d.label}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>

                {/* Remarks */}
                <Label text="Remarks" />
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
                  className={`mt-1 min-h-[96px] border rounded-[6px] px-[10px] py-[10px] text-[13px] text-[#0f172a] ${errors.remarks ? 'border-[#fca5a5] bg-[#fff5f5]' : 'border-[#e2e8f0] bg-[#f8fafc]'}`}
                />
                <View className="flex-row justify-between mt-1">
                  <ErrText msg={errors.remarks} />
                  <Text className={`text-[10px] ml-auto ${remarks.length > 500 ? 'text-[#ef4444]' : 'text-[#9ca3af]'}`}>
                    {remarks.length}/500
                  </Text>
                </View>
              </View>

              {/* API error */}
              {!!submitApiError && (
                <View className="mt-3 bg-[#fff5f5] border border-[#fecaca] rounded-[10px] p-3">
                  <Text className="text-[12px] font-bold text-[#dc2626] mb-1">{submitApiError}</Text>
                </View>
              )}

              {/* Validation error summary */}
              {hasErrors && (
                <View className="mt-3 bg-[#fff5f5] border border-[#fecaca] rounded-[10px] p-3">
                  <Text className="text-[12px] font-bold text-[#dc2626] mb-1">Please fix the errors above before submitting.</Text>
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
                {posting
                  ? <><ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} /><Text className="text-white text-[15px] font-bold">Submitting...</Text></>
                  : <Text className="text-white text-[15px] font-bold">Submit Time Away Request</Text>
                }
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setStep('calendar')} className="items-center mt-[14px]">
                <Text className="text-[12px] text-[#64748b]">← Back to Calendar</Text>
              </TouchableOpacity>

            </View>
          </ScrollView>
        </View>

        <PickerModal
          visible={showLeaveType}
          onClose={() => setShowLeaveType(false)}
          title="Select Leave Type"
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

  // ── Calendar Screen (step === 'calendar') ────────────────────────────────────

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <View className="flex-1 bg-[#f8fafc]">

        {/* Top row */}
        <View className="pt-[58px] px-[14px] pb-3">
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center gap-2">
              <Pressable onPress={handleClose} hitSlop={8} className="w-[30px] h-[30px] rounded-[15px] items-center justify-center bg-[#e2e8f0]">
                <X size={16} color="#0f172a" />
              </Pressable>
              <Text className="text-[#0f172a] text-[20px] font-bold">Time Away</Text>
            </View>
          </View>

          {/* Title row */}
          <View className="mt-6 flex-row items-center justify-between">
            <Text className="text-[18px] font-semibold text-[#0f172a]">Select Dates</Text>
            <View className="rounded-[999px] bg-[#13206b] px-[10px] py-[5px]">
              <Text className="text-[12px] font-bold text-white">Time Away</Text>
            </View>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 120 }}>

          {/* Leave type chips */}
          {leaveOptions.length > 0 && (
            <View className="mt-[14px]">
              <Text className="text-[10px] font-bold text-[#94a3b8] tracking-[0.6px] mb-2">LEAVE TYPES</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
                {leaveOptions.map((opt, i) => (
                  <View
                    key={opt.leaveCode}
                    className="rounded-[12px] px-[14px] py-[10px] items-center min-w-[72px]"
                    style={{ backgroundColor: `${BALANCE_COLORS[i % BALANCE_COLORS.length]}15` }}
                  >
                    <Text
                      className="text-[10px] font-bold mt-[1px]"
                      style={{ color: BALANCE_COLORS[i % BALANCE_COLORS.length] }}
                    >{opt.leaveTitle}</Text>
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
                className="mt-[14px] rounded-[20px] bg-white overflow-hidden"
                style={{ shadowColor: '#0f172a', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}
              >
                {/* Month navigation */}
                <View className="flex-row items-center justify-between px-4 py-[14px] border-b border-[#f1f5f9]">
                  <TouchableOpacity onPress={() => navigate('prev')} className="w-[34px] h-[34px] rounded-[10px] bg-[#f1f5f9] items-center justify-center" hitSlop={12}>
                    <Ionicons name="chevron-back" size={18} color="#13206b" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1))}
                    className="items-center"
                  >
                    <Text className="text-[16px] font-extrabold text-[#0f172a]">{CAL_MONTHS[m]}</Text>
                    <Text className="text-[11px] text-[#94a3b8] font-semibold mt-[1px]">{y}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => navigate('next')} className="w-[34px] h-[34px] rounded-[10px] bg-[#f1f5f9] items-center justify-center" hitSlop={12}>
                    <Ionicons name="chevron-forward" size={18} color="#13206b" />
                  </TouchableOpacity>
                </View>

                {/* Day headers */}
                <View className="flex-row px-[10px] py-2 bg-[#f8fafc]">
                  {CAL_DAYS.map(d => (
                    <View key={d} className="flex-1 items-center">
                      <Text className="text-[11px] font-bold text-[#94a3b8]">{d}</Text>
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
                          className="w-[34px] h-[34px] rounded-[17px] items-center justify-center"
                          style={[
                            selected  ? { backgroundColor: '#13206b', shadowColor: '#13206b', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 } : null,
                            isToday && !selected ? { backgroundColor: '#e0e7ff' } : null,
                            blocked ? { backgroundColor: `${stateColor}18`, borderWidth: 1, borderColor: `${stateColor}40` } : null,
                            pastDay ? { opacity: 0.25 } : null,
                          ]}
                        >
                          <Text
                            className="text-[12px] font-medium text-[#374151]"
                            style={[
                              selected ? { color: '#fff', fontWeight: '800' } : null,
                              isToday && !selected ? { color: '#13206b', fontWeight: '700' } : null,
                              blocked ? { color: stateColor, fontWeight: '700' } : null,
                            ]}
                          >
                            {dayNum}
                          </Text>
                          {blocked && stateColor && (
                            <View className="w-1 h-1 rounded-sm mt-[1px]" style={{ backgroundColor: stateColor }} />
                          )}
                          {isToday && !selected && !blocked && (
                            <View className="w-1 h-1 rounded-sm mt-[1px] bg-[#13206b]" />
                          )}
                        </TouchableOpacity>
                      </View>
                    )
                  })}
                </View>

                {/* Legend */}
                <View className="flex-row flex-wrap gap-3 px-4 py-3 border-t border-[#f1f5f9]">
                  {[
                    { color: '#13206b', label: 'Selected' },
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

          {/* Selected dates summary */}
          {selectedDates.length > 0 && (
            <View className="mt-3 rounded-2xl border border-[#e2e8f0] bg-white p-[14px] flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="text-[10px] text-[#64748b] mb-[6px] font-semibold mt-3">SELECTED</Text>
                <Text className="text-[13px] font-bold text-[#13206b]">
                  {selectedDates.length} day{selectedDates.length !== 1 ? 's' : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedDates([])} className="p-[6px]">
                <Text className="text-[11px] text-[#ef4444] font-semibold">Clear All</Text>
              </TouchableOpacity>
            </View>
          )}

        </ScrollView>

        {/* Continue button */}
        {selectedDates.length > 0 && (
          <View className="absolute bottom-0 left-0 right-0 px-[14px] py-[14px] bg-white border-t border-[#e2e8f0]">
            <TouchableOpacity
              onPress={() => setStep('form')}
              className="mt-3 h-11 rounded-[6px] bg-[#13206b] items-center justify-center flex-row"
              activeOpacity={0.85}
            >
              <Text className="text-white text-[15px] font-bold">
                Continue with {selectedDates.length} Day{selectedDates.length !== 1 ? 's' : ''} →
              </Text>
            </TouchableOpacity>
          </View>
        )}

      </View>
    </Modal>
  )
}
