import PunchSubmitSuccess from "../../_components/punch-submit-success"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { Check, ChevronDown, Search, X } from "lucide-react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { useSelector } from "react-redux"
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

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const MON_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const DOW_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const ATTENDANCE_URL = process.env.EXPO_PUBLIC_ATTENDANCE_SEARCH_URL ?? "muster/muster/search"

// ── Types ─────────────────────────────────────────────────────────────────────

interface FormErrors {
  attendanceDate?: string
  typeOfMovement?: string
  punchedTimeStr?: string
  remarks?: string
}

interface Props {
  onClose: () => void
  prefillEmployeeId?: string
  prefillDate?: string
  onSuccess?: () => void
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function thirtyDaysAgoStr() {
  const d = new Date(); d.setDate(d.getDate() - 30)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function nowTimeStr() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

function formatDisplayDate(iso: string) {
  if (!iso) return ""
  const [yyyy, mm, dd] = iso.split("-")
  if (!yyyy || !mm || !dd) return iso
  return `${dd} ${MON_SHORT[parseInt(mm, 10) - 1]} ${yyyy}`
}

function formatDayLabel(iso: string) {
  if (!iso) return ""
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return formatDisplayDate(iso)
  return `${String(d.getDate()).padStart(2,"0")} ${MON_SHORT[d.getMonth()]}, ${DOW_SHORT[d.getDay()]}`
}

function dateDiffHelp(attDate: string, punchDate: string): { text: string; warn: boolean } {
  if (!attDate || !punchDate || attDate === punchDate) return { text: "Same as attendance date", warn: false }
  const a = new Date(attDate), p = new Date(punchDate)
  const diff = Math.round((p.getTime() - a.getTime()) / 86400000)
  if (diff === 1) return { text: "Day after attendance date (e.g. night shift)", warn: false }
  return { text: "Different from attendance date — please check", warn: true }
}

function getInitials(id: string) {
  if (!id) return "?"
  const parts = id.trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return id.slice(0, 2).toUpperCase()
}

function validate(fields: {
  attendanceDate: string; typeOfMovement: string; punchedTimeStr: string; remarks: string
}): FormErrors {
  const e: FormErrors = {}
  if (!fields.attendanceDate) e.attendanceDate = "Attendance date is required"
  else {
    const selected = new Date(fields.attendanceDate)
    const today = new Date(); today.setHours(23, 59, 59, 999)
    if (selected > today) e.attendanceDate = "Attendance date cannot be in the future"
  }
  if (!fields.typeOfMovement) e.typeOfMovement = "Type of movement is required"
  if (!fields.punchedTimeStr || !/^\d{2}:\d{2}/.test(fields.punchedTimeStr)) e.punchedTimeStr = "Enter a valid punched time (HH:mm)"
  if (!fields.remarks.trim()) e.remarks = "Remarks are required"
  else if (fields.remarks.trim().length < 10) e.remarks = "Remarks must be at least 10 characters"
  else if (fields.remarks.trim().length > 500) e.remarks = "Remarks must not exceed 500 characters"
  return e
}

// ── Date Picker ───────────────────────────────────────────────────────────────

function DatePickerModal({ visible, onClose, onSelect, minDate, maxDate, title, selected }: {
  visible: boolean; onClose: () => void; onSelect: (iso: string) => void
  minDate?: string; maxDate?: string; title: string; selected: string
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

  const maxObj = useMemo(() => {
    const d = maxDate ? new Date(maxDate + "T00:00:00") : new Date(9999, 11, 31); d.setHours(23,59,59,999); return d
  }, [maxDate])

  const days = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate()
    const today = new Date(); today.setHours(0,0,0,0)
    return Array.from({ length: count }, (_, i) => {
      const d = i + 1
      const date = new Date(year, month, d); date.setHours(0,0,0,0)
      return { d, disabled: date < minObj || date > maxObj, isToday: date.getTime() === today.getTime() }
    })
  }, [year, month, minObj, maxObj])

  const blanks = Array(new Date(year, month, 1).getDay()).fill(null)
  const prev = () => month === 0 ? (setMonth(11), setYear(y => y - 1)) : setMonth(m => m - 1)
  const next = () => month === 11 ? (setMonth(0), setYear(y => y + 1)) : setMonth(m => m + 1)

  const todayIso = todayStr()
  const todayDisabled = new Date(todayIso + "T00:00:00") < minObj || new Date(todayIso + "T00:00:00") > maxObj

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

// ── Time Picker Modal ─────────────────────────────────────────────────────────

const ITEM_H = 40
const VISIBLE = 5

function WheelColumn({ items, selectedIndex, onChange, visible, width }: {
  items: string[]; selectedIndex: number; onChange: (i: number) => void; visible: boolean; width: number
}) {
  const ref = useRef<ScrollView>(null)
  const pad = ITEM_H * Math.floor(VISIBLE / 2)

  useEffect(() => {
    if (!visible) return
    const t = setTimeout(() => ref.current?.scrollTo({ y: selectedIndex * ITEM_H, animated: false }), 60)
    return () => clearTimeout(t)
  }, [visible])

  const settle = (y: number) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(y / ITEM_H)))
    onChange(i)
    ref.current?.scrollTo({ y: i * ITEM_H, animated: true })
  }

  return (
    <View style={{ width, height: ITEM_H * VISIBLE }}>
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        onMomentumScrollEnd={e => settle(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={e => { if (!e.nativeEvent.velocity || Math.abs(e.nativeEvent.velocity.y) < 0.1) settle(e.nativeEvent.contentOffset.y) }}
        contentContainerStyle={{ paddingVertical: pad }}
      >
        {items.map((it, i) => {
          const dist = Math.abs(i - selectedIndex)
          return (
            <Pressable
              key={it}
              onPress={() => { onChange(i); ref.current?.scrollTo({ y: i * ITEM_H, animated: true }) }}
              style={{ height: ITEM_H }}
              className="items-center justify-center"
            >
              <Text
                className={dist === 0 ? "text-[22px] font-bold text-[#1f6b3f]" : "text-[16px] font-medium text-[#1b2333]"}
                style={{ opacity: dist === 0 ? 1 : dist === 1 ? 0.55 : 0.28 }}
              >
                {it}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

function TimePickerModal({ visible, onClose, onSelect, value }: {
  visible: boolean; onClose: () => void
  onSelect: (time: string) => void; value: string
}) {
  const insets = useSafeAreaInsets()
  const hours   = Array.from({ length: 12 }, (_, i) => String(i + 1))
  const minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"))
  const periods = ["AM", "PM"]

  const parseValue = (v: string) => {
    const [hh, mm] = (v || "09:00").split(":")
    const h24 = parseInt(hh || "0", 10)
    const rawMin = parseInt(mm || "0", 10)
    return {
      h: (h24 % 12 || 12) - 1,
      m: Math.min(11, Math.round(rawMin / 5)),
      p: h24 >= 12 ? 1 : 0,
    }
  }

  const init = parseValue(value)
  const [hIdx, setHIdx] = useState(init.h)
  const [mIdx, setMIdx] = useState(init.m)
  const [pIdx, setPIdx] = useState(init.p)

  useEffect(() => {
    if (!visible) return
    const p = parseValue(value)
    setHIdx(p.h); setMIdx(p.m); setPIdx(p.p)
  }, [visible])

  const handleConfirm = () => {
    const h = hIdx + 1
    const h24 = pIdx === 0 ? (h === 12 ? 0 : h) : (h === 12 ? 12 : h + 12)
    onSelect(`${String(h24).padStart(2, "0")}:${minutes[mIdx]}`)
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-slate-900/50 justify-end" onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()}>
          <View className="bg-white rounded-t-3xl px-5" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
            <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />

            <View className="flex-row items-center justify-between pt-3.5 pb-1">
              <View>
                <Text className="text-[17px] font-bold text-[#1b2333]">Select time</Text>
                <Text className="text-[12px] text-[#7a8499] mt-0.5">
                  {hours[hIdx]}:{minutes[mIdx]} {periods[pIdx]}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <View className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center">
                  <X size={14} color="#64748b" />
                </View>
              </TouchableOpacity>
            </View>

            <View className="mt-3 justify-center">
              {/* centre highlight band */}
              <View
                pointerEvents="none"
                className="absolute left-0 right-0 rounded-xl bg-[#e8f3ec]"
                style={{ top: ITEM_H * Math.floor(VISIBLE / 2), height: ITEM_H }}
              />
              <View className="flex-row items-center justify-center">
                <WheelColumn items={hours}   selectedIndex={hIdx} onChange={setHIdx} visible={visible} width={90} />
                <Text className="text-[22px] font-bold text-[#1f6b3f] w-5 text-center">:</Text>
                <WheelColumn items={minutes} selectedIndex={mIdx} onChange={setMIdx} visible={visible} width={90} />
                <WheelColumn items={periods} selectedIndex={pIdx} onChange={setPIdx} visible={visible} width={90} />
              </View>
            </View>

            <Text className="text-[11px] text-[#7a8499] text-center mt-3 mb-4">Swipe or tap a value · 5-minute steps</Text>

            <View className="flex-row gap-2.5">
              <TouchableOpacity onPress={onClose} className="flex-1 items-center py-3.5 rounded-xl border border-[#e1e5ee] bg-white">
                <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleConfirm} className="flex-1 items-center py-3.5 rounded-xl bg-[#1f6b3f]">
                <Text className="text-[14px] font-bold text-white">Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

// ── Picker Modal ──────────────────────────────────────────────────────────────

function PickerModal({ visible, onClose, title, options, onSelect, selectedValue, loading }: {
  visible: boolean; onClose: () => void; title: string
  options: { value: string; label: string }[]
  onSelect: (value: string) => void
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
                    onPress={() => { onSelect(item.value); onClose() }}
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

export default function PunchFormPopup({ onClose, prefillEmployeeId = "", prefillDate = "", onSuccess }: Props) {
  const insets = useSafeAreaInsets()
  const jwtEmployeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const employeeID = prefillEmployeeId || jwtEmployeeId

  const { data: profile } = useGetRequest<Record<string, any>>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: { employeeID, tenantCode, organizationCode: tenantCode, isActive: true },
    enabled: !!(tenantCode && employeeID),
    onSuccess: () => {},
    onError: () => {},
  })

  const fullName = useMemo(() => {
    const parts = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean)
    return parts.join(" ") || employeeID
  }, [profile, employeeID])

  const designation = profile?.deployment?.designation?.designationName || ""
  const dept        = profile?.deployment?.department?.departmentName || ""
  const subLabel    = [designation, dept].filter(Boolean).join(" · ") || tenantCode

  const initials = getInitials(fullName)

  const [attendanceDate, setAttendanceDate] = useState(prefillDate || todayStr())
  const [typeOfMovement, setTypeOfMovement] = useState("")
  const [punchedDate, setPunchedDate] = useState(prefillDate || todayStr())
  const [punchedTimeStr, setPunchedTimeStr] = useState("")
  const [inOut, setInOut] = useState<"I" | "O">("I")
  const [remarks, setRemarks] = useState("")
  const [missingHint, setMissingHint] = useState<{ dir: "I" | "O"; dayLabel: string } | null>(null)

  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [submittedId, setSubmittedId] = useState("")
  const [successData, setSuccessData] = useState<{ employeeID: string; attendanceDate: string } | null>(null)
  const [currentTime, setCurrentTime] = useState(nowTimeStr())

  const [showAttendancePicker, setShowAttendancePicker] = useState(false)
  const [showPunchedDatePicker, setShowPunchedDatePicker] = useState(false)
  const [showMovementPicker, setShowMovementPicker] = useState(false)
  const [showTimePicker, setShowTimePicker] = useState(false)

  const pulseAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(nowTimeStr()), 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (prefillDate) { setAttendanceDate(prefillDate); setPunchedDate(prefillDate) }
  }, [prefillDate])

  const currentMonth = new Date().getMonth() + 1
  const { data: attendanceData } = useGetRequest<any[]>({
    url: ATTENDANCE_URL, method: "POST",
    data: [{ field: "month", value: currentMonth, operator: "eq" }],
    enabled: Boolean(tenantCode),
  })

  const handleForgotPunch = () => {
    if (!Array.isArray(attendanceData)) { setShowAttendancePicker(true); return }
    const today = new Date()
    for (let daysBack = 0; daysBack < 30; daysBack++) {
      const d = new Date(today); d.setDate(d.getDate() - daysBack)
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`
      const record = attendanceData.find((r: any) => {
        const dk = (r.date || r.attendanceDate || "").slice(0, 10)
        return dk === key
      }) as any
      if (record) {
        const pd = record.punchDetails
        const inPunches = Array.isArray(pd?.inPunches) ? pd.inPunches : []
        const outPunches = Array.isArray(pd?.outPunches) ? pd.outPunches : []
        const missingIn = inPunches.length === 0
        const missingOut = outPunches.length === 0
        if (missingIn || missingOut) {
          const dir = missingIn ? "I" : "O"
          setAttendanceDate(key)
          setPunchedDate(key)
          setInOut(dir)
          setMissingHint({ dir, dayLabel: formatDayLabel(key) })
          return
        }
      }
    }
    setShowAttendancePicker(true)
  }

  const handleAttendanceChange = (iso: string) => {
    setAttendanceDate(iso)
    setPunchedDate(iso)
    setMissingHint(null)
    if (submitted) setErrors(p => ({ ...p, attendanceDate: undefined }))
  }

  const { data: orgData, loading: orgLoading } = useGetRequest<any[]>({
    url: "organization/search", method: "POST",
    data: [{ field: "tenantCode", operator: "eq", value: tenantCode }],
    enabled: Boolean(tenantCode),
  })

  const reasonCodes = useMemo((): { value: string; label: string }[] => {
    if (!Array.isArray(orgData) || orgData.length === 0) return []
    const codes = orgData[0]?.reasonCodes
    if (!Array.isArray(codes)) return []
    return codes.map((r: any) => ({ value: r.reasonCode ?? "", label: r.reasonName ?? r.reasonCode ?? "" }))
  }, [orgData])

  useEffect(() => {
    if (!showSuccess) return
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [showSuccess])

  const { post, loading: posting } = usePostRequest<any>({
    url: "forgotPunchApplication",
    onSuccess: (data: any) => { setSubmittedId(data?._id || data?.id || ""); setShowSuccess(true) },
    onError: (err) => setErrors(p => ({ ...p, remarks: (err as any)?.message || "Submission failed. Please try again." })),
  })

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate({ attendanceDate, typeOfMovement, punchedTimeStr, remarks })
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSuccessData({ employeeID, attendanceDate: formatDisplayDate(attendanceDate) })

    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    // IST = UTC + 5:30 via UTC getters (parsing toLocaleString output gives NaN on Hermes)
    const ist = new Date(Date.now() + 330 * 60 * 1000)
    const yyyy = ist.getUTCFullYear(), mm = pad(ist.getUTCMonth() + 1), dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours()), mi = pad(ist.getUTCMinutes()), ss = pad(ist.getUTCSeconds())
    const txTime = nowTimeStr()
    const punchedTimeFull = punchedTimeStr.length === 5 ? `${punchedTimeStr}:00` : punchedTimeStr
    const transTimeFull = `${txTime}:00`

    post({
      tenant: tenantCode, action: "insert", id: null, event: "application",
      collectionName: "forgotPunchApplication",
      data: {
        tenantCode, organizationCode: tenantCode,
        workflowName: "forgotPunch Application",
        stateEvent: "NEXT", workflowState: "INITIATED",
        uploadedBy: jwtEmployeeId, createdBy: jwtEmployeeId,
        createdOn: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        uploadTime: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        appliedDate: `${yyyy}-${mm}-${dd}`,
        employeeID, attendanceDate,
        punchedTime: `${punchedDate}T${punchedTimeFull}`,
        transactionTime: `${attendanceDate}T${transTimeFull}`,
        inOut, typeOfMovement, remarks: remarks.trim(),
        isDeleted: false,
      },
    })
  }

  const handleClose = () => { setErrors({}); setSubmitted(false); onClose() }

  const dateHelp = dateDiffHelp(attendanceDate, punchedDate)
  const movementLabel = reasonCodes.find(r => r.value === typeOfMovement)?.label || typeOfMovement
  const hasErrors = submitted && Object.values(errors).some(Boolean)

  // ── Success screen ───────────────────────────────────────────────────────────

  if (showSuccess) {
    return (
      <PunchSubmitSuccess
        attendanceDate={successData?.attendanceDate}
        punchedTime={punchedTimeStr}
        inOut={inOut}
        onDone={() => { setShowSuccess(false); onSuccess?.(); handleClose() }}
      />
    )
  }

  // ── Form ─────────────────────────────────────────────────────────────────────

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />

      {/* Header */}
      <SafeAreaView edges={["top"]} className="bg-[#14213a]">
        <View className="flex-row items-center px-4 pt-3.5 pb-[18px]">
          <Pressable hitSlop={10} onPress={handleClose} className="mr-3">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-base font-semibold text-white">Punch apply</Text>
            <Text className="text-xs text-white/70 mt-0.5">Fix a missed or wrong punch</Text>
          </View>
          <TouchableOpacity
            onPress={handleForgotPunch}
            className="bg-[#2a3a5c] px-[11px] py-[7px] rounded-2xl"
          >
            <Text className="text-white text-[11px] font-semibold">Forgot punch</Text>
          </TouchableOpacity>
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
          className="mt-4 bg-white border border-[#e7eaf0] rounded-2xl flex-row items-center gap-3 p-3.5"
          style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
        >
          <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
            <Text className="text-[#1f6b3f] font-bold text-[13px]">{initials}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{fullName}</Text>
            <Text className="text-xs text-[#7a8499] mt-px" numberOfLines={1}>{employeeID}{subLabel ? `  ·  ${subLabel}` : ""}</Text>
          </View>
          <View className="flex-row items-center gap-1 border border-[#e7eaf0] rounded-2xl px-2 py-1">
            <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
            <Text className="text-[11px] font-medium text-[#7a8499]">Auto</Text>
          </View>
        </View>

        {/* Punch details section label */}
        <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">
          Punch details
        </Text>

        <View
          className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
          style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
        >
          {/* Attendance date */}
          <View className="mb-3.5">
            <FieldLabel text="Attendance date" />
            <TouchableOpacity onPress={() => setShowAttendancePicker(true)} activeOpacity={0.75}>
              <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} error={!!errors.attendanceDate} filled={!!attendanceDate}>
                <Text className={`flex-1 text-sm font-semibold ${attendanceDate ? "text-[#1b2333]" : "text-gray-400"}`}>
                  {attendanceDate ? formatDayLabel(attendanceDate) : "Select date"}
                </Text>
                <ChevronDown size={14} color="#9ca3af" />
              </InputRow>
            </TouchableOpacity>
            <ErrText msg={errors.attendanceDate} />
          </View>

          {/* Type of movement */}
          <View className="mb-3.5">
            <FieldLabel text="Type of movement" />
            <TouchableOpacity
              onPress={() => { if (reasonCodes.length > 0) setShowMovementPicker(true) }}
              activeOpacity={0.75}
            >
              <InputRow icon={<Ionicons name="pricetag-outline" size={16} color="#1f6b3f" />} error={!!errors.typeOfMovement} filled={!!movementLabel}>
                <Text className={`flex-1 text-sm font-semibold ${movementLabel ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1}>
                  {orgLoading ? "Loading..." : movementLabel || (reasonCodes.length === 0 ? "No reasons configured" : "Select reason")}
                </Text>
                {orgLoading ? <ActivityIndicator size="small" color="#14213a" /> : <ChevronDown size={14} color="#9ca3af" />}
              </InputRow>
            </TouchableOpacity>
            <ErrText msg={errors.typeOfMovement} />
          </View>

          {/* Punched date + time — 2 columns */}
          <View className="flex-row gap-2.5 mb-0">
            <View className="flex-1">
              <FieldLabel text="Punched date" />
              <TouchableOpacity onPress={() => setShowPunchedDatePicker(true)} activeOpacity={0.75}>
                <InputRow icon={<Ionicons name="calendar-outline" size={16} color="#1f6b3f" />} filled={!!punchedDate}>
                  <Text className={`flex-1 text-[13px] font-semibold ${punchedDate ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1} adjustsFontSizeToFit>
                    {punchedDate ? formatDayLabel(punchedDate) : "Select date"}
                  </Text>
                </InputRow>
              </TouchableOpacity>
            </View>
            <View className="flex-1">
              <FieldLabel text="Punched time" />
              <TouchableOpacity onPress={() => setShowTimePicker(true)} activeOpacity={0.75}>
                <InputRow icon={<Ionicons name="time-outline" size={16} color="#1f6b3f" />} error={!!errors.punchedTimeStr} filled={!!punchedTimeStr}>
                  <Text className={`flex-1 text-[13px] font-semibold ${punchedTimeStr ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1} adjustsFontSizeToFit>
                    {punchedTimeStr ? (() => {
                      const [hh, mm] = punchedTimeStr.split(":")
                      const h = parseInt(hh || "0", 10)
                      return `${String(h % 12 || 12).padStart(2, "0")}:${(mm || "00").padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`
                    })() : "Select time"}
                  </Text>
                </InputRow>
              </TouchableOpacity>
              <ErrText msg={errors.punchedTimeStr} />
            </View>
          </View>

          {/* Date help text */}
          <Text className={`text-[11px] mt-1.5 mb-3.5 ${dateHelp.warn ? "text-[#b7791f]" : "text-[#7a8499]"}`}>
            {dateHelp.text}
          </Text>

          {/* In / Out toggle */}
          <FieldLabel text="In / Out" />
          <View className="flex-row gap-2.5">
            {(["I", "O"] as const).map(v => {
              const active = inOut === v
              const isIn = v === "I"
              return (
                <TouchableOpacity
                  key={v}
                  onPress={() => { setInOut(v); setMissingHint(null) }}
                  activeOpacity={0.75}
                  className={`flex-1 flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl border ${active ? "border-[#1f6b3f] bg-[#e8f3ec]" : "border-[#e1e5ee] bg-[#f9fafc]"}`}
                >
                  <View className={`w-8 h-8 rounded-lg items-center justify-center ${active ? "bg-[#1f6b3f]" : "bg-[#eef1f6]"}`}>
                    <Ionicons name={isIn ? "enter-outline" : "exit-outline"} size={16} color={active ? "#fff" : "#7a8499"} />
                  </View>
                  <View className="flex-1">
                    <Text className={`text-[13px] font-bold ${active ? "text-[#1f6b3f]" : "text-[#1b2333]"}`}>{isIn ? "Punch In" : "Punch Out"}</Text>
                    <Text className="text-[10px] text-[#7a8499]" numberOfLines={1}>{isIn ? "Arrival (I)" : "Departure (O)"}</Text>
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* "Picked for you" hint */}
          {missingHint && (
            <Text className="text-[11px] font-semibold text-[#1f6b3f] mt-2">
              Picked for you: your punch <Text className="text-[#c53030]">{missingHint.dir === "I" ? "in" : "out"}</Text> is{" "}
              <Text className="text-[#c53030]">missing</Text> on{" "}
              <Text className="text-[#3b5bdb]">{missingHint.dayLabel}</Text>
            </Text>
          )}

          {/* Transaction time — display only */}
          <View className="flex-row items-center gap-2.5 border-t border-[#e7eaf0] mt-3.5 pt-3">
            <Ionicons name="time-outline" size={18} color="#1f6b3f" />
            <View className="flex-1">
              <Text className="text-[13px] font-bold text-[#1b2333]">Transaction time</Text>
              <Text className="text-[11px] text-[#7a8499]">
                Set automatically <Text className="text-[#3b5bdb]">when you submit</Text>
              </Text>
            </View>
            <Text className="text-[13px] font-bold text-[#1b2333]">Today, {currentTime}</Text>
          </View>
        </View>

        {/* Remarks section label */}
        <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">
          Remarks
        </Text>

        <View
          className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
          style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
        >
          <FieldLabel text="Remarks" />
          <TextInput
            value={remarks}
            onChangeText={v => {
              setRemarks(v)
              if (submitted) {
                const e = !v.trim() ? "Remarks are required"
                  : v.trim().length < 10 ? "Minimum 10 characters"
                  : v.trim().length > 500 ? "Maximum 500 characters"
                  : undefined
                setErrors(p => ({ ...p, remarks: e }))
              }
            }}
            placeholder="E.g. Forgot to punch out at the main gate"
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            maxLength={500}
            className={`min-h-[90px] border rounded-xl p-3 text-[13px] text-[#1b2333] ${errors.remarks ? "border-red-300 bg-red-50" : "border-[#e1e5ee] bg-[#f9fafc]"}`}
          />
          <View className="flex-row justify-between mt-1.5">
            <ErrText msg={errors.remarks} />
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
              : <Text className="text-white text-[15px] font-semibold">Submit request</Text>
            }
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Date pickers */}
      <DatePickerModal
        visible={showAttendancePicker} onClose={() => setShowAttendancePicker(false)}
        title="Attendance Date" selected={attendanceDate}
        maxDate={todayStr()}
        onSelect={handleAttendanceChange}
      />
      <DatePickerModal
        visible={showPunchedDatePicker} onClose={() => setShowPunchedDatePicker(false)}
        title="Punched Date" selected={punchedDate}
        maxDate={todayStr()}
        onSelect={v => setPunchedDate(v)}
      />
      <PickerModal
        visible={showMovementPicker} onClose={() => setShowMovementPicker(false)}
        title="Type of Movement"
        options={reasonCodes} selectedValue={typeOfMovement} loading={orgLoading}
        onSelect={v => { setTypeOfMovement(v); if (submitted) setErrors(p => ({ ...p, typeOfMovement: undefined })) }}
      />
      <TimePickerModal
        visible={showTimePicker} onClose={() => setShowTimePicker(false)}
        value={punchedTimeStr}
        onSelect={v => {
          setPunchedTimeStr(v)
          if (submitted) setErrors(p => ({ ...p, punchedTimeStr: undefined }))
        }}
      />
    </View>
  )
}
