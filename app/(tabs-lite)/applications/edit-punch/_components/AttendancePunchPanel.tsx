import { Ionicons } from "@expo/vector-icons"
import { useMemo, useRef, useState } from "react"
import { Pressable, ScrollView, StatusBar, Text, TouchableOpacity, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import EditPunchFormModal from "./EditPunchFormModal"

const ATTENDANCE_SEARCH_URL = process.env.EXPO_PUBLIC_ATTENDANCE_SEARCH_URL ?? "muster/muster/search"
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const DOW_SHORT   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]

// ─── Types ─────────────────────────────────────────────────────────────────────
type AttendanceRow = Record<string, unknown>

export type PunchRow = {
  id: string; employeeID: string; inOut: string; typeOfMovement: string
  punchedTime: string; readerSerialNumber: string; processed: string
}

type AttendanceDetail = {
  workOrderNumber: string; shiftsAllocated: string; shiftCode: string; extraManShift: string
  attendanceID: string; hoursWorked: number; lateIn: number; earlyOut: number
  extraHoursPostShift: number; extraHoursPreShift: number; extraHours: number
  personalOut: number; officialOut: number; otHours: number; leaveCode: string
  firstIn: string; lastOut: string; inPunchCount: number; outPunchCount: number
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function getDaysInMonth(year: number, month: number) { return new Date(year, month + 1, 0).getDate() }
function isSameDay(a: Date, b: Date) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate() }
function isFuture(date: Date, today: Date) { return date.getTime() > new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() }
function toKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}` }

function isRecord(v: unknown): v is Record<string, unknown> { return typeof v === "object" && v !== null }
function str(record: AttendanceRow, keys: string[]) {
  for (const k of keys) { const v = record[k]; if (typeof v === "string" && v.trim()) return v.trim(); if (typeof v === "number") return String(v) }
  return ""
}
function byKeys(record: AttendanceRow, keys: string[]): unknown {
  for (const k of keys) { if (k in record) return record[k] }
  const m = new Map<string, unknown>()
  for (const [k, v] of Object.entries(record)) m.set(k.toLowerCase(), v)
  for (const k of keys) { const v = m.get(k.toLowerCase()); if (v !== undefined) return v }
  return undefined
}
function numByKeys(record: AttendanceRow, keys: string[]): number | null {
  const v = byKeys(record, keys)
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) { const n = Number(v); return Number.isFinite(n) ? n : null }
  return null
}
function numVal(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) { const n = Number(v); return Number.isFinite(n) ? n : 0 }
  return 0
}
function numField(record: AttendanceRow, key: string): number | null {
  const v = record[key]
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) { const n = Number(v); return Number.isFinite(n) ? n : null }
  return null
}
function dateKeyFrom(value: unknown) {
  const t = typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : ""; if (!t) return ""
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const dmy = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2,"0")}-${dmy[1].padStart(2,"0")}`
  const p = new Date(t); if (isNaN(p.getTime())) return ""
  return toKey(p)
}
function attendanceDateKey(record: AttendanceRow) {
  const k =
    dateKeyFrom(byKeys(record, ["date","Date"])) ||
    dateKeyFrom(byKeys(record, ["attendanceDate","attendance_date"])) ||
    dateKeyFrom(byKeys(record, ["attendanceOn","attendance_on"])) ||
    dateKeyFrom(byKeys(record, ["shiftDate","shift_date"])) ||
    dateKeyFrom(byKeys(record, ["createdAt","created_at"])) ||
    dateKeyFrom(byKeys(record, ["createdOn","created_on"]))
  if (k) return k
  const year = numByKeys(record, ["year","Year"]), month = numByKeys(record, ["month","Month"])
  const day = numByKeys(record, ["day","Day"]) ?? numByKeys(record, ["dateNo","date_no"]) ?? numByKeys(record, ["dayOfMonth","day_of_month"])
  if (!year || !month || !day) return ""
  const r = new Date(year, month - 1, day)
  return isNaN(r.getTime()) ? "" : toKey(r)
}
function normalizeRows(data: unknown): AttendanceRow[] {
  if (!Array.isArray(data)) return []
  return data.flatMap(item => {
    if (!isRecord(item)) return []
    const details = item.attendanceDetails
    if (!Array.isArray(details)) return [item]
    return details.filter(d => isRecord(d)).map(d => ({
      ...d,
      organizationCode: (d as any).organizationCode ?? item.organizationCode ?? "",
      tenantCode: (d as any).tenantCode ?? item.tenantCode ?? "",
      employeeID: (d as any).employeeID ?? item.employeeID ?? "",
      month: (d as any).month ?? item.month,
      year: (d as any).year ?? item.year,
    }))
  })
}
function buildDetail(record: AttendanceRow): AttendanceDetail {
  const pd = isRecord(record.punchDetails) ? record.punchDetails : null
  const inP = Array.isArray(pd?.inPunches) ? pd!.inPunches : []
  const outP = Array.isArray(pd?.outPunches) ? pd!.outPunches : []
  const fIn  = inP.find((i: any) => isRecord(i) && typeof i.punchedTime === "string" && i.punchedTime.trim())
  const fOut = [...outP].reverse().find((i: any) => isRecord(i) && typeof i.punchedTime === "string" && i.punchedTime.trim())
  return {
    workOrderNumber: str(record, ["workOrderNumber","workOrderNo","woNumber"]) || "-",
    shiftsAllocated: str(record, ["shiftsAllocated","shiftAllocated"]) || "-",
    shiftCode: str(record, ["shiftCode","shift"]) || "-",
    extraManShift: str(record, ["extraManShift"]) || "-",
    attendanceID: str(record, ["attendanceID","attendanceId","attendanceid","attendanceCode","attendanceStatus","status"]) || "-",
    hoursWorked: numVal(record.hoursWorked), lateIn: numVal(record.lateIn), earlyOut: numVal(record.earlyOut),
    extraHoursPostShift: numVal(record.extraHoursPostShift), extraHoursPreShift: numVal(record.extraHoursPreShift),
    extraHours: numVal(record.extraHours), personalOut: numVal(record.personalOut),
    officialOut: numVal(record.officialOut), otHours: numVal(record.otHours),
    leaveCode: str(record, ["leaveCode","leave_code","leave","leaveId"]) || "-",
    firstIn: str(record, ["firstIn"]) || (isRecord(fIn) ? str(fIn, ["punchedTime"]) : ""),
    lastOut: str(record, ["lastOut"]) || (isRecord(fOut) ? str(fOut, ["punchedTime"]) : ""),
    inPunchCount: inP.length, outPunchCount: outP.length,
  }
}
function extractPunches(record: AttendanceRow): PunchRow[] {
  const pd = isRecord(record.punchDetails) ? record.punchDetails : null
  const buckets = [
    ...(Array.isArray(pd?.inPunches)      ? pd!.inPunches      : []),
    ...(Array.isArray(pd?.outPunches)     ? pd!.outPunches     : []),
    ...(Array.isArray(pd?.defaultPunches) ? pd!.defaultPunches : []),
  ]
  return buckets.filter(isRecord).map((item: any, idx) => ({
    id: str(item, ["_id","id"]) || `${item.punchedTime || "row"}-${idx}`,
    employeeID: str(item, ["employeeID"]) || str(record, ["employeeID"]) || "-",
    inOut: str(item, ["inOut"]) || "-",
    typeOfMovement: str(item, ["typeOfMovement"]) || "-",
    punchedTime: str(item, ["punchedTime","transactionTime","date"]) || "",
    readerSerialNumber: str(item, ["readerSerialNumber"]) || "-",
    processed: typeof item.processed === "boolean" ? (item.processed ? "Processed" : "Pending") : "Processed",
  })).sort((a, b) => (a.punchedTime ? new Date(a.punchedTime).getTime() : 0) - (b.punchedTime ? new Date(b.punchedTime).getTime() : 0))
}
function punchTime(value: string) {
  if (!value?.trim()) return ""
  try { const d = new Date(value); if (isNaN(d.getTime())) return value; return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }) } catch { return value }
}
function rowForDay(date: Date, rows: AttendanceRow[]) {
  const k = toKey(date); return rows.find(r => attendanceDateKey(r) === k) ?? null
}
function dayCardColor(detail: AttendanceDetail | null, hasData: boolean): string {
  if (!hasData || !detail) return "#e5e7eb"
  const lc  = (detail.leaveCode    || "").trim().toUpperCase()
  const aid = (detail.attendanceID || "").trim().toUpperCase()
  if (lc && lc !== "00" && lc !== "0" && lc !== "-") {
    if (lc === "AL" || lc === "AL001") return "#dbeafe"
    if (lc === "SL" || lc === "SL001") return "#cffafe"
    if (lc === "CL" || lc === "CL001") return "#faf5ff"
    if (lc === "PL" || lc === "PL001") return "#fce7f3"
    if (lc === "EL")                   return "#fef2f2"
    if (lc === "ML" || lc === "ML001") return "#ede9fe"
    if (lc === "LWP")                  return "#ffedd5"
    if (lc === "HL")                   return "#e0e7ff"
    if (lc === "VL")                   return "#ccfbf1"
    if (lc === "FL")                   return "#fef3c7"
    return "#eff6ff"
  }
  if (aid === "AA") return "#fee2e2"
  if (aid === "HH") return "#fef3c7"
  if (aid === "PP") return "#dbeafe"
  if (aid === "WW") return "#f3f4f6"
  return "#eff6ff"
}

// ─── Component ─────────────────────────────────────────────────────────────────
interface EditTarget {
  punch: PunchRow
  attendanceDate: string
  month: number
  year: number
}

interface Props {
  onClose: () => void
  onSuccess?: () => void
}

const DAY_W = 54   // card width
const DAY_GAP = 8  // gap between cards

export default function AttendancePunchPanel({ onClose, onSuccess }: Props) {
  const today = useMemo(() => new Date(), [])
  const [selectedDate, setSelectedDate] = useState<Date>(today)
  const [visibleMonth, setVisibleMonth] = useState<Date>(today) // drives the label
  // cache: "YYYY-M" → AttendanceRow[]
  const [cache, setCache] = useState<Record<string, AttendanceRow[]>>({})
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null)
  const stripRef = useRef<ScrollView>(null)
  const stripWidthRef = useRef(320) // updated on layout

  // All days: from 12 months ago (day 1) up to today
  const allDays = useMemo(() => {
    const start = new Date(today.getFullYear(), today.getMonth() - 12, 1)
    const days: Date[] = []
    const cur = new Date(start)
    while (cur <= today) { days.push(new Date(cur)); cur.setDate(cur.getDate() + 1) }
    return days
  }, [today])

  // Index of today in allDays (for initial scroll)
  const todayIndex = useMemo(() => allDays.findIndex(d => isSameDay(d, today)), [allDays, today])

  // Scroll to today on first render
  const scrolledRef = useRef(false)
  const handleStripLayout = (e: any) => {
    stripWidthRef.current = e.nativeEvent.layout.width
    if (scrolledRef.current) return
    scrolledRef.current = true
    const offset = Math.max(0, (todayIndex + 1) * (DAY_W + DAY_GAP) - stripWidthRef.current)
    stripRef.current?.scrollTo({ x: offset, animated: false })
  }

  // Update visible month label as user scrolls
  const handleStripScroll = (e: any) => {
    const x = e.nativeEvent.contentOffset.x
    // rightmost visible day index
    const rightIdx = Math.min(allDays.length - 1, Math.floor((x + stripWidthRef.current) / (DAY_W + DAY_GAP)))
    if (allDays[rightIdx]) setVisibleMonth(allDays[rightIdx])
  }

  // Fetch selected month's data if not cached
  const selectedMonthKey = `${selectedDate.getFullYear()}-${selectedDate.getMonth() + 1}`
  const monthRows = cache[selectedMonthKey] ?? []

  useGetRequest<any[]>({
    url: ATTENDANCE_SEARCH_URL, method: "POST",
    data: [{ field: "month", value: selectedDate.getMonth() + 1, operator: "eq" }],
    enabled: !cache[selectedMonthKey],
    dependencies: [selectedMonthKey],
    onSuccess: d => setCache(prev => ({ ...prev, [selectedMonthKey]: normalizeRows(d) })),
    onError: () => setCache(prev => ({ ...prev, [selectedMonthKey]: [] })),
  })

  // Prefetch: 2 months before the currently visible month so data is ready before the user scrolls there
  const prefetchDate1 = useMemo(() => {
    const d = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1); return d
  }, [visibleMonth])
  const prefetchDate2 = useMemo(() => {
    const d = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 2, 1); return d
  }, [visibleMonth])
  const prefetchKey1 = `${prefetchDate1.getFullYear()}-${prefetchDate1.getMonth() + 1}`
  const prefetchKey2 = `${prefetchDate2.getFullYear()}-${prefetchDate2.getMonth() + 1}`

  useGetRequest<any[]>({
    url: ATTENDANCE_SEARCH_URL, method: "POST",
    data: [{ field: "month", value: prefetchDate1.getMonth() + 1, operator: "eq" }],
    enabled: !cache[prefetchKey1],
    dependencies: [prefetchKey1],
    onSuccess: d => setCache(prev => ({ ...prev, [prefetchKey1]: normalizeRows(d) })),
    onError: () => setCache(prev => ({ ...prev, [prefetchKey1]: [] })),
  })

  useGetRequest<any[]>({
    url: ATTENDANCE_SEARCH_URL, method: "POST",
    data: [{ field: "month", value: prefetchDate2.getMonth() + 1, operator: "eq" }],
    enabled: !cache[prefetchKey2],
    dependencies: [prefetchKey2],
    onSuccess: d => setCache(prev => ({ ...prev, [prefetchKey2]: normalizeRows(d) })),
    onError: () => setCache(prev => ({ ...prev, [prefetchKey2]: [] })),
  })

  // All cached rows (for color-coding days across months)
  const allRows = useMemo(() => Object.values(cache).flat(), [cache])

  // Punch data for selected date
  const selectedRecord = useMemo(() => {
    const k = toKey(selectedDate)
    const exact = monthRows.find(r => attendanceDateKey(r) === k)
    if (exact) return exact
    const sm = selectedDate.getMonth() + 1, sy = selectedDate.getFullYear(), sd = selectedDate.getDate()
    return monthRows
      .filter(r => numField(r, "month") === sm && numField(r, "year") === sy)
      .find(r => { const dt = typeof r.date === "string" ? r.date : ""; return dt.length >= 10 && Number(dt.slice(8,10)) === sd }) ?? null
  }, [selectedDate, monthRows])

  const punchRows = useMemo(() => selectedRecord ? extractPunches(selectedRecord) : [], [selectedRecord])

  const handleEditPunch = (punch: PunchRow) => {
    setEditTarget({ punch, attendanceDate: toKey(selectedDate), month: selectedDate.getMonth() + 1, year: selectedDate.getFullYear() })
  }

  // Label tracks scroll position, not selected date
  const monthLabel = `${MONTH_NAMES[visibleMonth.getMonth()]} ${visibleMonth.getFullYear()}`

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />

      {/* ── Header — same as index.tsx ── */}
      <SafeAreaView edges={["top"]} className="bg-[#14213a]">
        <View className="flex-row items-center px-4 pt-[14px] pb-[18px]">
          <Pressable hitSlop={10} onPress={onClose} className="mr-3">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-base font-semibold text-white">Edit Punch</Text>
            <Text className="text-xs text-white/80 mt-[2px]">Fix a missed or wrong punch</Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View className="px-4">

          {/* ── SELECT DATE label + current month label ── */}
          <View className="flex-row justify-between items-center mt-[18px] mb-[10px]">
            <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-[0.06em]">Select date</Text>
            <Text className="text-[12px] font-semibold text-[#7a8499]">{monthLabel}</Text>
          </View>

          {/* ── Continuous date strip — scroll left for older months ── */}
          <ScrollView
            ref={stripRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onLayout={handleStripLayout}
            onScroll={handleStripScroll}
            scrollEventThrottle={16}
            contentContainerStyle={{ gap: DAY_GAP, paddingRight: 4 }}
          >
            {allDays.map(date => {
              const active  = isSameDay(date, selectedDate)
              const isToday = isSameDay(date, today)

              const row     = rowForDay(date, allRows)
              const detail  = row ? buildDetail(row) : null
              const hasData = !!row
              const missing = hasData && detail ? (detail.inPunchCount === 0 || detail.outPunchCount === 0) : false
              const cardBg  = active ? "#1f6b3f" : dayCardColor(detail, hasData)

              const dowColor   = active ? "#cfe6d8" : "#7a8499"
              const dateColor  = active ? "#ffffff"  : isToday ? "#1f6b3f" : "#1b2333"
              const borderColor = active || isToday ? "#1f6b3f" : "transparent"

              return (
                <TouchableOpacity
                  key={date.toISOString()}
                  onPress={() => setSelectedDate(date)}
                  style={{
                    width: DAY_W,
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: active || isToday ? 1.5 : 0,
                    borderRadius: 12,
                    paddingTop: 8,
                    paddingBottom: 14,
                    alignItems: "center",
                    position: "relative",
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "500", color: dowColor }}>
                    {DOW_SHORT[date.getDay()]}
                  </Text>
                  <Text style={{ fontSize: 20, fontWeight: "700", color: dateColor, marginTop: 1 }}>
                    {String(date.getDate()).padStart(2, "0")}
                  </Text>
                  {missing ? (
                    <View style={{ position: "absolute", bottom: 5, alignSelf: "center", width: 5, height: 5, borderRadius: 3, backgroundColor: active ? "#fff" : "#c53030" }} />
                  ) : hasData && !active ? (
                    <View style={{ position: "absolute", bottom: 5, alignSelf: "center", width: 5, height: 5, borderRadius: 3, backgroundColor: "#1f6b3f" }} />
                  ) : null}
                </TouchableOpacity>
              )
            })}
          </ScrollView>

          {/* Legend */}
          <View className="flex-row items-center gap-[6px] mt-[10px]">
            <View style={{ width: 6, height: 6, borderRadius: 2, backgroundColor: "#c53030" }} />
            <Text className="text-[11px] text-[#7a8499]">Missing punch</Text>
          </View>

          {/* ── Punches label ── */}
          <View className="flex-row justify-between items-center mt-[18px] mb-[10px]">
            <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-[0.06em]">Punches</Text>
            <Text className="text-[11px] text-[#7a8499]">Tap a punch to correct it</Text>
          </View>

          {/* ── Punch list card ── */}
          <View className="bg-white border border-[#e7eaf0] rounded-[14px] overflow-hidden" style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
            {punchRows.length > 0 ? punchRows.map((row, idx) => {
              const isIn   = row.inOut?.toUpperCase() === "I"
              const time   = punchTime(row.punchedTime)
              const isLast = idx === punchRows.length - 1

              return (
                <TouchableOpacity
                  key={row.id}
                  onPress={() => handleEditPunch(row)}
                  activeOpacity={0.75}
                  className={`flex-row items-center gap-3 px-[14px] py-[13px] ${!isLast ? "border-b border-[#e7eaf0]" : ""}`}
                >
                  {/* Colored dot */}
                  <View className={`w-2 h-2 rounded-full flex-shrink-0 ${isIn ? "bg-[#1f6b3f]" : "bg-[#14213a]"}`} />

                  {/* Info */}
                  <View className="flex-1 min-w-0">
                    <Text className="text-[14px] font-bold text-[#1b2333]">{isIn ? "Punch in" : "Punch out"}</Text>
                    <Text className="text-[12px] text-[#7a8499] mt-[1px]" numberOfLines={1}>
                      {row.readerSerialNumber && row.readerSerialNumber !== "-" ? row.readerSerialNumber : "No reader info"}
                    </Text>
                  </View>

                  {/* Time */}
                  <View style={{ alignItems: "flex-end" }}>
                    {time
                      ? <Text style={{ fontSize: 15, fontWeight: "700", color: "#1b2333" }}>{time}</Text>
                      : <Text style={{ fontSize: 13, fontWeight: "600", color: "#c53030" }}>Missing</Text>
                    }
                  </View>

                  <Ionicons name="chevron-forward" size={16} color="#7a8499" />
                </TouchableOpacity>
              )
            }) : (
              <View className="py-6 items-center">
                <Text className="text-[13px] text-[#7a8499]">No punches on this day</Text>
              </View>
            )}
          </View>

          {/* ── Add new punch ── */}
          <TouchableOpacity
            onPress={() => {
              const blank: PunchRow = { id: "", employeeID: "", inOut: "I", typeOfMovement: "P", punchedTime: "", readerSerialNumber: "", processed: "" }
              handleEditPunch(blank)
            }}
            activeOpacity={0.75}
            className="mt-[14px] py-[14px] bg-white flex-row justify-center items-center gap-2 rounded-[14px]"
            style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "#9cc7ad" }}
          >
            <Ionicons name="add" size={16} color="#1f6b3f" />
            <Text className="text-[14px] font-semibold text-[#1f6b3f]">Add new punch</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>

      <EditPunchFormModal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        punchRecord={editTarget?.punch ?? null}
        attendanceDate={editTarget?.attendanceDate ?? ""}
        month={editTarget?.month ?? 0}
        year={editTarget?.year ?? 0}
        onSuccess={() => {
          setEditTarget(null)
          onSuccess?.()
        }}
      />
    </View>
  )
}
