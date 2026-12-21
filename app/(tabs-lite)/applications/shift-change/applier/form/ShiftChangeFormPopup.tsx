import { useEmployeeShiftGraphql } from "@/hooks/api/useEmployeeShiftGraphql"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { Check, ChevronDown, Search, X } from "lucide-react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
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
import { useSelector } from "react-redux"
import EmployeeSearchField from "./EmployeeSearchField"

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const MON_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const DOW_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ShiftChangeApplication {
  employeeID: string
  fromDate: string
  toDate: string
  shiftGroupCode: string
  shift: any
  isAutomatic: boolean
  Remarks: string
  appliedDate: string
  workflowState: string
  remarks: string
  uploadedBy: string
  createdOn: string
  uploadTime: string
  organizationCode: string
  tenantCode: string
}

interface ShiftChangeFormPopupProps {
  isOpen: boolean
  onClose: () => void
  initialValues?: Partial<ShiftChangeApplication>
  onSubmit?: (data: ShiftChangeApplication) => void
}

interface FormErrors {
  employeeID?: string
  fromDate?: string
  toDate?: string
  shiftGroupCode?: string
  shift?: string
  Remarks?: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function validate(fields: {
  employeeID: string; fromDate: string; toDate: string
  shiftGroupCode: string; shift: string; Remarks: string
}): FormErrors {
  const e: FormErrors = {}
  if (!fields.employeeID.trim()) e.employeeID = "Employee ID is required"
  if (!fields.fromDate) e.fromDate = "From date is required"
  if (!fields.toDate) { e.toDate = "To date is required" }
  else if (fields.fromDate && new Date(fields.toDate) < new Date(fields.fromDate)) {
    e.toDate = "To date cannot be before from date"
  }
  if (!fields.shiftGroupCode) e.shiftGroupCode = "Shift group is required"
  if (!fields.shift) e.shift = "Shift is required"
  if (fields.Remarks.trim().length > 500) { e.Remarks = "Remarks must not exceed 500 characters" }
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
  return `${dd} ${MON_SHORT[parseInt(mm, 10) - 1]} ${yyyy}`
}

function formatDDMMYYYY(iso: string) {
  if (!iso) return ""
  const [yyyy, mm, dd] = iso.split("-")
  return `${dd}-${mm}-${yyyy}`
}

function formatDayLabel(iso: string) {
  if (!iso) return ""
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return formatDisplayDate(iso)
  return `${String(d.getDate()).padStart(2,"0")} ${MON_SHORT[d.getMonth()]}, ${DOW_SHORT[d.getDay()]}`
}

// ── Date Picker ───────────────────────────────────────────────────────────────

function DatePickerModal({ visible, onClose, onSelect, minDate, title, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void
  minDate?: string; title: string; selected: string
}) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  useEffect(() => {
    if (!visible) return
    const base = selected ? new Date(selected + "T00:00:00") : minDate ? new Date(minDate + "T00:00:00") : new Date()
    const b = isNaN(base.getTime()) ? new Date() : base
    setYear(b.getFullYear()); setMonth(b.getMonth())
  }, [visible])

  const minObj = useMemo(() => {
    const d = minDate ? new Date(minDate + "T00:00:00") : new Date(0); d.setHours(0,0,0,0); return d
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
      <View className="flex-1 bg-slate-900/50 justify-end">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="bg-white rounded-t-3xl">
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />

          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-2">
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-[#1b2333]">{title}</Text>
              <Text className="text-[12px] text-[#7a8499] mt-0.5">
                {selected ? formatDayLabel(selected) : "Pick a date"}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center">
                <X size={14} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>

          <View className="px-4 pb-6">
            <View className="flex-row items-center justify-between py-3">
              <TouchableOpacity onPress={prev} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center">
                <Ionicons name="chevron-back" size={18} color="#1b2333" />
              </TouchableOpacity>
              <Text className="text-[16px] font-bold text-[#1b2333]">{MONTHS[month]} {year}</Text>
              <TouchableOpacity onPress={next} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center">
                <Ionicons name="chevron-forward" size={18} color="#1b2333" />
              </TouchableOpacity>
            </View>

            <View className="flex-row mb-1 pb-2 border-b border-[#f0f2f5]">
              {["Su","Mo","Tu","We","Th","Fr","Sa"].map((d, k) => (
                <View key={d} className="flex-1 items-center">
                  <Text className={`text-[11px] font-bold ${k === 0 ? "text-[#d64545]" : "text-slate-400"}`}>{d}</Text>
                </View>
              ))}
            </View>

            <View className="flex-row flex-wrap pt-1">
              {blanks.map((_, k) => <View key={`b${k}`} className="w-[14.285%]" />)}
              {days.map(({ d, disabled, isToday }) => {
                const iso = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
                const sel = iso === selected
                const sunday = new Date(year, month, d).getDay() === 0
                return (
                  <View key={d} className="w-[14.285%] items-center py-[3px]">
                    <TouchableOpacity
                      disabled={disabled}
                      activeOpacity={0.7}
                      onPress={() => { onSelect(iso); onClose() }}
                      className={`w-10 h-10 rounded-full items-center justify-center ${sel ? "bg-[#1f6b3f]" : isToday ? "border border-[#1f6b3f] bg-[#f4faf6]" : ""}`}
                    >
                      <Text className={`text-[14px] ${sel ? "font-bold text-white" : disabled ? "text-[#c8cdd8]" : isToday ? "font-bold text-[#1f6b3f]" : sunday ? "font-medium text-[#d64545]" : "font-medium text-[#1b2333]"}`}>
                        {d}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )
              })}
            </View>

            <View className="flex-row gap-2.5 mt-3 pt-3 border-t border-[#f0f2f5]">
              <TouchableOpacity onPress={onClose} className="flex-1 items-center py-3 rounded-xl bg-[#f3f5f9]">
                <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={todayDisabled}
                onPress={() => { onSelect(todayIso); onClose() }}
                className={`flex-1 items-center py-3 rounded-xl bg-[#e8f3ec] ${todayDisabled ? "opacity-40" : ""}`}
              >
                <Text className="text-[14px] font-bold text-[#1f6b3f]">Today</Text>
              </TouchableOpacity>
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
  onSelect: (value: string, item: any) => void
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
        <View className="bg-white rounded-t-3xl h-[70%]">
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />

          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-3">
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-[#1b2333]">{title}</Text>
              {!loading && <Text className="text-[12px] text-[#7a8499] mt-0.5">{options.length} {options.length === 1 ? "option" : "options"} available</Text>}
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
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
              showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={() => <View className="h-px bg-[#f0f2f5] ml-1" />}
              renderItem={({ item }) => {
                const sel = item.value === selectedValue
                return (
                  <TouchableOpacity
                    onPress={() => { onSelect(item.value, item); onClose() }}
                    activeOpacity={0.7}
                    className={`flex-row items-center gap-3 px-3 h-[52px] rounded-xl ${sel ? "bg-[#e8f3ec]" : ""}`}
                  >
                    <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${sel ? "border-[#1f6b3f] bg-[#1f6b3f]" : "border-[#cfd5e0]"}`}>
                      {sel && <Check size={11} color="#fff" />}
                    </View>
                    <Text className={`text-[14px] flex-1 ${sel ? "font-bold text-[#1f6b3f]" : "font-medium text-[#1b2333]"}`} numberOfLines={1}>
                      {item.label}
                    </Text>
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
    <Text className="text-[12px] font-semibold text-[#4b5568] mb-1.5">
      {text}{required && <Text className="text-[#c53030]"> *</Text>}
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text className="mt-1 text-[11px] text-red-700">{msg}</Text>
}

function InputRow({ icon, children, error, disabled, filled }: {
  icon: React.ReactNode; children: React.ReactNode; error?: boolean; disabled?: boolean; filled?: boolean
}) {
  const tone = error ? "border-red-300 bg-red-50"
    : filled ? "border-[#bfe0cc] bg-[#f4faf6]"
    : disabled ? "border-[#eceff4] bg-[#f6f7fa]"
    : "border-[#e1e5ee] bg-[#f9fafc]"
  return (
    <View className={`flex-row items-center gap-2.5 border rounded-xl pl-2 pr-3 h-11 ${tone}`}>
      <View className={`w-7 h-7 rounded-md items-center justify-center ${filled ? "bg-[#dff0e6]" : "bg-[#eef1f6]"}`}>
        {icon}
      </View>
      {children}
    </View>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function ShiftChangeFormPopup({ isOpen, onClose, initialValues = {}, onSubmit }: ShiftChangeFormPopupProps) {
  const insets = useSafeAreaInsets()

  const [employeeID, setEmployeeID]         = useState(initialValues.employeeID || "")
  const [fromDate, setFromDate]             = useState(initialValues.fromDate || "")
  const [toDate, setToDate]                 = useState(initialValues.toDate || "")
  const [shiftGroupCode, setShiftGroupCode] = useState(initialValues.shiftGroupCode || "")
  const [shift, setShift]                   = useState(initialValues.shift || "")
  const [selectedShiftObj, setSelectedShiftObj] = useState<any>(null)
  const [isAutomatic, setIsAutomatic]       = useState(initialValues.isAutomatic ?? false)
  const [remarks, setRemarks]               = useState(initialValues.Remarks || "")
  const [errors, setErrors]                 = useState<FormErrors>({})
  const [submitted, setSubmitted]           = useState(false)
  const [showSuccess, setShowSuccess]       = useState(false)
  const [successData, setSuccessData]       = useState<{ employeeID: string; fromDate: string; toDate: string; shiftLabel: string } | null>(null)
  const pulseAnim = useRef(new Animated.Value(0)).current

  const [showFrom, setShowFrom]   = useState(false)
  const [showTo, setShowTo]       = useState(false)
  const [showGroup, setShowGroup] = useState(false)
  const [showShift, setShowShift] = useState(false)

  const jwtId  = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenant = useSelector((s: RootState) => s.role.org) ?? ""

  useEffect(() => {
    if (isOpen) {
      setEmployeeID(initialValues.employeeID || "")
      setFromDate(initialValues.fromDate || "")
      setToDate(initialValues.toDate || "")
      setShiftGroupCode(initialValues.shiftGroupCode || "")
      setShift(initialValues.shift || "")
      setSelectedShiftObj(null)
      setIsAutomatic(initialValues.isAutomatic ?? false)
      setRemarks(initialValues.Remarks || "")
      setErrors({})
      setSubmitted(false)
      setShowSuccess(false)
    }
  }, [isOpen])

  useEffect(() => {
    if (!showSuccess) return
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [showSuccess])

  const canEdit = !jwtId
  useEffect(() => {
    if (!canEdit && jwtId && !employeeID) setEmployeeID(jwtId)
  }, [jwtId, canEdit])

  const effectiveId = (employeeID || jwtId).trim()

  const { data: empProfile } = useGetRequest<Record<string, any>>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: { employeeID: effectiveId, tenantCode: tenant, organizationCode: tenant, isActive: true },
    enabled: !!(tenant && effectiveId),
    onSuccess: () => {},
    onError: () => {},
  })
  const empName = [empProfile?.firstName, empProfile?.middleName, empProfile?.lastName].filter(Boolean).join(" ")
  const empLocation = empProfile?.deployment?.location?.locationName || ""
  const empInitials = (empName || effectiveId).split(" ").filter(Boolean).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()

  const { shiftGroups, shiftGroupsLoading: groupsLoading, shiftOptions: rawShifts } = useEmployeeShiftGraphql({
    tenantCode: effectiveId ? tenant : undefined,
    employeeId: effectiveId,
    shiftGroupCode,
    shiftGroupSearch: "",
  })

  const groupOptions = useMemo((): { value: string; label: string }[] =>
    shiftGroups.map((g: any) => ({ value: g.shiftGroupCode || g.code || "", label: g.shiftGroupName || g.name || g.shiftGroupCode || "" }))
  , [shiftGroups])

  const shiftOpts = useMemo((): { value: string; label: string; raw: any }[] =>
    (rawShifts as any[]).map((s: any) => {
      const raw = s.shift || s
      const { __typename, ...clean } = raw
      return { value: raw.shiftCode || raw.code || s.shiftCode || s.code || "", label: raw.shiftName || raw.name || s.shiftName || s.name || "", raw: clean }
    })
  , [rawShifts])

  const { post, loading: posting } = usePostRequest<any>({
    url: "shiftChangeApplication",
    onSuccess: () => { setShowSuccess(true) },
    onError: () => setErrors(p => ({ ...p, Remarks: "Submission failed. Please try again." })),
  })

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate({ employeeID: effectiveId, fromDate, toDate, shiftGroupCode, shift, Remarks: remarks })
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSuccessData({
      employeeID: effectiveId,
      fromDate: fromDate ? formatDisplayDate(fromDate) : fromDate,
      toDate: toDate ? formatDisplayDate(toDate) : toDate,
      shiftLabel: shiftOpts.find(o => o.value === shift)?.label || shift,
    })

    const pad = (n: number) => n < 10 ? `0${n}` : String(n)
    const ist = new Date(Date.now() + 330 * 60 * 1000)
    const yy = ist.getUTCFullYear(), mo = pad(ist.getUTCMonth()+1), dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours()), mi = pad(ist.getUTCMinutes()), ss = pad(ist.getUTCSeconds())
    const ms = String(ist.getUTCMilliseconds()).padStart(3,"0")

    post({
      tenant, action: "insert", id: null, event: "application", collectionName: "shiftChangeApplication",
      data: {
        employeeID: effectiveId,
        fromDate: formatDDMMYYYY(fromDate), toDate: formatDDMMYYYY(toDate),
        shiftGroupCode, shift: selectedShiftObj, isAutomatic,
        Remarks: remarks, remarks: "",
        appliedDate: `${yy}-${mo}-${dd}`, workflowState: "INITIATED",
        uploadedBy: jwtId, createdBy: jwtId,
        createdOn: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`,
        uploadTime: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}`,
        organizationCode: tenant, tenantCode: tenant,
        workflowName: "shiftChange Application", stateEvent: "NEXT",
      },
    })
  }

  const handleClose = () => { setErrors({}); setSubmitted(false); onClose() }

  // ── Success screen ────────────────────────────────────────────────────────────

  if (showSuccess) {
    const haloScale   = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.28] })
    const haloOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.04] })
    const rows = [
      { label: "Employee ID", value: successData?.employeeID || "—" },
      { label: "From date",   value: successData?.fromDate || "—" },
      { label: "To date",     value: successData?.toDate || "—" },
      { label: "Shift",       value: successData?.shiftLabel || "—" },
    ]
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <View className="flex-1 bg-[#f3f5f9]">
          {/* Navy hero */}
          <View className="bg-[#14213a] items-center px-6 pb-[84px] pt-14">
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute', top: 56, alignSelf: 'center',
                width: 120, height: 120, borderRadius: 60,
                backgroundColor: 'rgba(31,107,63,0.18)',
                opacity: haloOpacity, transform: [{ scale: haloScale }],
              }}
            />
            <View
              className="w-[76px] h-[76px] rounded-full items-center justify-center mb-5"
              style={{ backgroundColor: 'rgba(31,107,63,0.25)' }}
            >
              <View className="w-[54px] h-[54px] rounded-full bg-[#1f6b3f] items-center justify-center">
                <Ionicons name="checkmark" size={26} color="#fff" />
              </View>
            </View>
            <Text className="text-xl font-bold text-white text-center">Request Submitted</Text>
            <Text className="text-[13px] text-[#b7c0d1] mt-2 text-center leading-5" style={{ maxWidth: 280 }}>
              Your shift change request has been submitted and is pending approval.
            </Text>
          </View>

          {/* Summary card overlapping hero */}
          <View className="px-4" style={{ marginTop: -56 }}>
            <View
              className="bg-white rounded-[14px] border border-[#e7eaf0]"
              style={{ shadowColor: "#14213a", shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}
            >
              {rows.map(({ label, value }, i) => (
                <View key={label} className={`flex-row justify-between items-center gap-4 px-4 py-[13px] ${i < rows.length - 1 ? "border-b border-[#e7eaf0]" : ""}`}>
                  <Text className="text-[13px] text-[#7a8499]">{label}</Text>
                  <Text className="text-[13px] font-semibold text-[#1b2333] text-right flex-1">{value}</Text>
                </View>
              ))}
              <View className="flex-row justify-between items-center gap-4 px-4 py-[13px]">
                <Text className="text-[13px] text-[#7a8499]">Status</Text>
                <View className="rounded-[20px] px-[10px] py-1 bg-[#e3f2fd]">
                  <Text className="text-[11px] font-semibold text-[#1565c0]">Initiated</Text>
                </View>
              </View>
            </View>
          </View>

          <View className="flex-1" />

          <View className="px-4 pt-6 gap-1.5" style={{ paddingBottom: insets.bottom + 20 }}>
            <Pressable
              onPress={() => { setShowSuccess(false); if (onSubmit) onSubmit({} as any); handleClose() }}
              className="bg-[#1f6b3f] rounded-xl py-[15px] items-center"
            >
              <Text className="text-[15px] font-semibold text-white">Back to Applications</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    )
  }

  // ── Form ──────────────────────────────────────────────────────────────────────

  const hasErrors = submitted && Object.values(errors).some(Boolean)

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <View className="flex-1 bg-[#f3f5f9]">
        <StatusBar barStyle="light-content" backgroundColor="#14213a" />

        {/* Header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center px-4 pt-3.5 pb-[18px]">
            <Pressable hitSlop={10} onPress={handleClose} className="mr-3">
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-base font-semibold text-white">Shift change</Text>
              <Text className="text-xs text-white/70 mt-0.5">Request a shift change</Text>
            </View>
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
            className="mt-4 bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
          >
            {canEdit ? (
              <EmployeeSearchField
                tenantCode={tenant}
                required
                errorText={errors.employeeID}
                onSelect={(emp) => {
                  setEmployeeID(emp.employeeID)
                  setShiftGroupCode(""); setShift(""); setSelectedShiftObj(null)
                  if (submitted) setErrors(p => ({ ...p, employeeID: undefined }))
                }}
                onClear={() => { setEmployeeID(""); setShiftGroupCode(""); setShift(""); setSelectedShiftObj(null) }}
              />
            ) : (
              <View className="flex-row items-center gap-3">
                <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
                  <Text className="text-[#1f6b3f] font-bold text-[13px]">{empInitials}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{empName || effectiveId}</Text>
                  <Text className="text-xs text-[#7a8499] mt-px" numberOfLines={1}>
                    Employee ID {effectiveId}{empLocation ? ` · ${empLocation}` : ""}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1 border border-[#e7eaf0] rounded-2xl px-2 py-1">
                  <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
                  <Text className="text-[11px] font-medium text-[#7a8499]">Auto</Text>
                </View>
              </View>
            )}
            {!!errors.employeeID && <ErrText msg={errors.employeeID} />}
          </View>

          {/* Shift details section */}
          <View className="flex-row items-center justify-between mt-5 mb-2.5">
            <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase">Shift details</Text>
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
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
          >
            {/* From / To dates */}
            <View className="flex-row gap-2.5 mb-3.5">
              <View className="flex-1">
                <FieldLabel text="From date" />
                <TouchableOpacity onPress={() => setShowFrom(true)} activeOpacity={0.75}>
                  <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.fromDate} filled={!!fromDate}>
                    <Text className={`flex-1 text-[13px] font-semibold ${fromDate ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1} adjustsFontSizeToFit>
                      {fromDate ? formatDayLabel(fromDate) : "Select date"}
                    </Text>
                  </InputRow>
                </TouchableOpacity>
                <ErrText msg={errors.fromDate} />
              </View>
              <View className="flex-1">
                <FieldLabel text="To date" />
                <TouchableOpacity onPress={() => setShowTo(true)} activeOpacity={0.75}>
                  <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.toDate} filled={!!toDate}>
                    <Text className={`flex-1 text-[13px] font-semibold ${toDate ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1} adjustsFontSizeToFit>
                      {toDate ? formatDayLabel(toDate) : "Select date"}
                    </Text>
                  </InputRow>
                </TouchableOpacity>
                <ErrText msg={errors.toDate} />
              </View>
            </View>


            {/* Shift group */}
            <View className="mb-3.5">
              <FieldLabel text="Shift group" />
              <TouchableOpacity
                onPress={() => {
                  if (!effectiveId) { setErrors(p => ({ ...p, shiftGroupCode: "Enter employee ID first" })); return }
                  setErrors(p => ({ ...p, shiftGroupCode: undefined }))
                  setShowGroup(true)
                }}
                activeOpacity={0.75}
                disabled={!effectiveId}
              >
                <InputRow
                  icon={<Ionicons name="layers-outline" size={16} color={effectiveId ? "#1f6b3f" : "#c8cdd8"} />}
                  error={!!errors.shiftGroupCode}
                  disabled={!effectiveId}
                  filled={!!shiftGroupCode}
                >
                  <Text className={`flex-1 text-sm font-semibold ${shiftGroupCode ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1}>
                    {groupsLoading ? "Loading…"
                      : shiftGroupCode ? (groupOptions.find(o => o.value === shiftGroupCode)?.label || shiftGroupCode)
                      : effectiveId ? "Select shift group" : "Enter employee ID first"}
                  </Text>
                  {groupsLoading
                    ? <ActivityIndicator size="small" color="#14213a" />
                    : <ChevronDown size={14} color="#9ca3af" />}
                </InputRow>
              </TouchableOpacity>
              <ErrText msg={errors.shiftGroupCode} />
            </View>

            {/* Shift */}
            <View className="mb-3.5">
              <FieldLabel text="Shift" />
              <TouchableOpacity
                onPress={() => {
                  if (!shiftGroupCode) { setErrors(p => ({ ...p, shift: "Select shift group first" })); return }
                  setShowShift(true)
                }}
                activeOpacity={0.75}
                disabled={!shiftGroupCode}
              >
                <InputRow
                  icon={<Ionicons name="time-outline" size={16} color={shiftGroupCode ? "#1f6b3f" : "#c8cdd8"} />}
                  error={!!errors.shift}
                  disabled={!shiftGroupCode}
                  filled={!!shift}
                >
                  <Text className={`flex-1 text-sm font-semibold ${shift ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1}>
                    {groupsLoading ? "Loading…"
                      : shift ? (shiftOpts.find(o => o.value === shift)?.label || shift)
                      : shiftGroupCode ? "Select shift" : "Select shift group first"}
                  </Text>
                  {groupsLoading
                    ? <ActivityIndicator size="small" color="#14213a" />
                    : <ChevronDown size={14} color="#9ca3af" />}
                </InputRow>
              </TouchableOpacity>
              <ErrText msg={errors.shift} />
            </View>

            {/* Assignment type */}
            <FieldLabel text="Assignment type" />
            <View className="flex-row gap-2.5">
              {[
                { label: "Manual",    val: false, icon: "create-outline" as const, hint: "You pick the shift" },
                { label: "Automatic", val: true,  icon: "sync-outline" as const,   hint: "System assigns it" },
              ].map(opt => {
                const active = isAutomatic === opt.val
                return (
                  <TouchableOpacity
                    key={String(opt.val)}
                    onPress={() => setIsAutomatic(opt.val)}
                    activeOpacity={0.75}
                    className={`flex-1 flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl border ${active ? "border-[#1f6b3f] bg-[#e8f3ec]" : "border-[#e1e5ee] bg-[#f9fafc]"}`}
                  >
                    <View className={`w-8 h-8 rounded-lg items-center justify-center ${active ? "bg-[#1f6b3f]" : "bg-[#eef1f6]"}`}>
                      <Ionicons name={opt.icon} size={16} color={active ? "#fff" : "#7a8499"} />
                    </View>
                    <View className="flex-1">
                      <Text className={`text-[13px] font-bold ${active ? "text-[#1f6b3f]" : "text-[#1b2333]"}`}>{opt.label}</Text>
                      <Text className="text-[10px] text-[#7a8499]" numberOfLines={1}>{opt.hint}</Text>
                    </View>
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>

          {/* Remarks section */}
          <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">
            Remarks
          </Text>

          <View
            className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
          >
            <FieldLabel text="Remarks (optional)" required={false} />
            <TextInput
              value={remarks}
              onChangeText={v => {
                setRemarks(v)
                if (submitted) {
                  const e = v.trim().length > 500 ? "Maximum 500 characters" : undefined
                  setErrors(p => ({ ...p, Remarks: e }))
                }
              }}
              placeholder="Reason for the shift change (optional)"
              placeholderTextColor="#9ca3af"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              maxLength={500}
              className={`min-h-[90px] border rounded-[10px] p-3 text-[13px] text-[#1b2333] ${errors.Remarks ? "border-red-300 bg-red-50" : "border-[#e7eaf0] bg-[#f3f5f9]"}`}
            />
            <View className="flex-row justify-between mt-1.5">
              <ErrText msg={errors.Remarks} />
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
                : <Text className="text-white text-[15px] font-semibold">Submit Shift Change</Text>
              }
            </TouchableOpacity>
          </View>
        </SafeAreaView>

        {/* Date pickers */}
        <DatePickerModal
          visible={showFrom} onClose={() => setShowFrom(false)}
          title="From Date" selected={fromDate} minDate={todayStr()}
          onSelect={v => {
            setFromDate(v)
            if (toDate && new Date(toDate) < new Date(v)) setToDate("")
            if (submitted) setErrors(p => ({ ...p, fromDate: undefined }))
          }}
        />
        <DatePickerModal
          visible={showTo} onClose={() => setShowTo(false)}
          title="To Date" selected={toDate} minDate={fromDate || todayStr()}
          onSelect={v => { setToDate(v); if (submitted) setErrors(p => ({ ...p, toDate: undefined })) }}
        />
        <PickerModal
          visible={showGroup} onClose={() => setShowGroup(false)}
          title="Select Shift Group"
          options={groupOptions} selectedValue={shiftGroupCode} loading={groupsLoading}
          onSelect={(v) => {
            setShiftGroupCode(v); setShift(""); setSelectedShiftObj(null)
            if (submitted) setErrors(p => ({ ...p, shiftGroupCode: undefined }))
          }}
        />
        <PickerModal
          visible={showShift} onClose={() => setShowShift(false)}
          title="Select Shift"
          options={shiftOpts.map(o => ({ value: o.value, label: o.label }))}
          selectedValue={shift} loading={groupsLoading}
          onSelect={(v) => {
            setShift(v)
            const found = shiftOpts.find(o => o.value === v)
            if (found?.raw) { const { __typename, ...clean } = found.raw; setSelectedShiftObj(clean) }
            else setSelectedShiftObj(null)
            if (submitted) setErrors(p => ({ ...p, shift: undefined }))
          }}
        />
      </View>
    </Modal>
  )
}
