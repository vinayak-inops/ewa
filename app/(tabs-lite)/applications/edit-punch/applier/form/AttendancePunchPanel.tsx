import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import { memo, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, StatusBar, Text, TouchableOpacity, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useSelectedEmployeeId } from "@/hooks/selected-employee"
import { RootState } from "@/store"
import { useSelector } from "react-redux"
import EditPunchFormModal from "./EditPunchFormModal"

// POST /api/query/attendance/details  { tenantCode, organizationCode, employeeID, fromDate, toDate }
const ATTENDANCE_DETAILS_URL = "details"
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const PAGE_DAYS = 30        // days fetched per request
const PREFETCH_AT = 0.8     // load older days once 80% of the loaded strip has been scrolled
const MAX_BACK_DAYS = 365   // oldest history the strip will load
const DOW_SHORT   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]

// ─── Types ─────────────────────────────────────────────────────────────────────
type AttendanceRow = Record<string, unknown>

export type PunchRow = {
  id: string; employeeID: string; inOut: string; typeOfMovement: string
  punchedTime: string; readerSerialNumber: string; processed: string
}

type AttendanceDetail = {
  attendanceID: string; leaveCode: string; inPunchCount: number; outPunchCount: number
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function addDays(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n) }
function fromKey(k: string) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d) }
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
function normalizeRows(raw: unknown): AttendanceRow[] {
  let data: unknown = raw
  if (isRecord(data) && !Array.isArray(data)) {
    const inner = data.attendanceDetails ?? data.data ?? data.details ?? data.content
    data = Array.isArray(inner) ? inner : [data]
  }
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
  const pd   = isRecord(record.punchDetails) ? record.punchDetails : null
  const inP  = Array.isArray(pd?.inPunches)  ? pd!.inPunches  : []
  const outP = Array.isArray(pd?.outPunches) ? pd!.outPunches : []
  return {
    attendanceID: str(record, ["attendanceID","attendanceId","attendanceid","attendanceCode","attendanceStatus","status"]) || "-",
    leaveCode:    str(record, ["leaveCode","leave_code","leave","leaveId"]) || "-",
    inPunchCount: inP.length || (str(record, ["firstIn"]) ? 1 : 0),
    outPunchCount: outP.length || (str(record, ["lastOut"]) ? 1 : 0),
  }
}
function extractPunches(record: AttendanceRow): PunchRow[] {
  const pd = isRecord(record.punchDetails) ? record.punchDetails : null
  const buckets = [
    ...(Array.isArray(pd?.inPunches)      ? pd!.inPunches      : []),
    ...(Array.isArray(pd?.outPunches)     ? pd!.outPunches     : []),
    ...(Array.isArray(pd?.defaultPunches) ? pd!.defaultPunches : []),
  ]
  if (buckets.length === 0) {
    const firstIn = str(record, ["firstIn"]), lastOut = str(record, ["lastOut"])
    const emp = str(record, ["employeeID"]) || "-"
    if (firstIn) buckets.push({ id: `firstIn-${firstIn}`, employeeID: emp, inOut: "I", typeOfMovement: "P", punchedTime: firstIn })
    if (lastOut) buckets.push({ id: `lastOut-${lastOut}`, employeeID: emp, inOut: "O", typeOfMovement: "P", punchedTime: lastOut })
  }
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

// ─── Day card (memoized so only 2 cards re-render on selection change) ─────────
const DayCard = memo(({ dk, date, isActive, isToday, row, onSelect, monthLabel }: {
  dk: string; date: Date; isActive: boolean; isToday: boolean
  row: AttendanceRow | null; onSelect: (d: Date) => void; monthLabel?: string
}) => {
  const detail      = row ? buildDetail(row) : null
  const hasData     = !!row
  const missing     = hasData && detail ? (detail.inPunchCount === 0 || detail.outPunchCount === 0) : false
  const cardBg      = isActive ? "#1f6b3f" : dayCardColor(detail, hasData)
  const dowColor    = isActive ? "#cfe6d8" : "#7a8499"
  const dateColor   = isActive ? "#ffffff"  : isToday ? "#1f6b3f" : "#1b2333"
  const borderColor = isActive || isToday ? "#1f6b3f" : "transparent"
  const moColor     = isActive ? "rgba(255,255,255,0.7)" : "#1f6b3f"
  return (
    <TouchableOpacity
      onPress={() => onSelect(date)}
      style={{ width: DAY_W, backgroundColor: cardBg, borderColor, borderWidth: isActive || isToday ? 1.5 : 0, borderRadius: 12, paddingTop: 8, paddingBottom: monthLabel ? 6 : 14, alignItems: "center", position: "relative" }}
    >
      <Text style={{ fontSize: 11, fontWeight: "500", color: dowColor }}>{DOW_SHORT[date.getDay()]}</Text>
      <Text style={{ fontSize: 20, fontWeight: "700", color: dateColor, marginTop: 1 }}>{String(date.getDate()).padStart(2, "0")}</Text>
      {monthLabel ? (
        <Text style={{ fontSize: 9, fontWeight: "700", color: moColor, marginTop: 2, letterSpacing: 0.3 }}>{monthLabel}</Text>
      ) : missing ? (
        <View style={{ position: "absolute", bottom: 5, alignSelf: "center", width: 5, height: 5, borderRadius: 3, backgroundColor: isActive ? "#fff" : "#c53030" }} />
      ) : hasData && !isActive ? (
        <View style={{ position: "absolute", bottom: 5, alignSelf: "center", width: 5, height: 5, borderRadius: 3, backgroundColor: "#1f6b3f" }} />
      ) : null}
    </TouchableOpacity>
  )
})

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
  const router = useRouter()
  const today = useMemo(() => new Date(), [])
  const employeeId = useSelectedEmployeeId()
  const tenantCode = useSelector((st: RootState) => st.role.org) ?? ""
  const { data: profile } = useGetRequest<Record<string, any>>({
    url: "employeeDetails/profile", method: "POST", attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode, isActive: true },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {}, onError: () => {},
  })
  const empName = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ")
  const empLocation = profile?.deployment?.location?.locationName || ""
  const empInitials = (empName || employeeId).split(" ").filter(Boolean).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()
  const [selectedDate, setSelectedDate] = useState<Date>(today)
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null)
  const stripRef = useRef<ScrollView>(null)
  const stripWidthRef = useRef(320) // updated on layout

  const todayKey = toKey(today)

  // Oldest day currently shown; moves back PAGE_DAYS at a time as the user scrolls left
  const [rangeStart, setRangeStart] = useState<Date>(() => addDays(today, -(PAGE_DAYS - 1)))

  const allDays = useMemo(() => {
    const days: Date[] = []
    const cur = new Date(rangeStart)
    while (cur <= today) { days.push(new Date(cur)); cur.setDate(cur.getDate() + 1) }
    return days
  }, [today, rangeStart])

  const allDayKeys = useMemo(() => allDays.map(d => toKey(d)), [allDays])

  // Strip items: first day of each month carries a monthLabel shown inside the card
  const stripItems = useMemo(() =>
    allDays.map((date, i) => ({
      date,
      dk: allDayKeys[i],
      monthLabel: (i === 0 || date.getMonth() !== allDays[i - 1].getMonth())
        ? `${MONTH_NAMES[date.getMonth()].slice(0, 3)} '${String(date.getFullYear()).slice(2)}`
        : undefined,
    }))
  , [allDays, allDayKeys])

  const todayIndex = useMemo(() => allDayKeys.indexOf(todayKey), [allDayKeys, todayKey])

  // Left/right visible month labels (updated on scroll)
  const [leftLabel, setLeftLabel] = useState("")

  const scrolledRef = useRef(false)
  const handleStripLayout = (e: any) => {
    const w = e.nativeEvent.layout.width
    stripWidthRef.current = w
    if (scrolledRef.current) return
    scrolledRef.current = true
    const offset = Math.max(0, (todayIndex + 1) * (DAY_W + DAY_GAP) - w + 32)
    stripRef.current?.scrollTo({ x: offset, animated: false })
    // seed left label for initial position
    const li = Math.max(0, Math.floor(offset / (DAY_W + DAY_GAP)))
    if (allDays[li]) setLeftLabel(monthShort(allDays[li]))
  }

  const monthShort = (date: Date) =>
    `${MONTH_NAMES[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`

  const handleStripScroll = (e: any) => {
    const x = e.nativeEvent.contentOffset.x
    scrollXRef.current = x
    // near the old (left) end of the loaded days → fetch the previous 30 days
    if (x <= e.nativeEvent.contentSize.width * (1 - PREFETCH_AT)) loadOlder()
    const leftIdx = Math.max(0, Math.floor(x / (DAY_W + DAY_GAP)))
    if (allDays[leftIdx]) setLeftLabel(monthShort(allDays[leftIdx]))
  }

  // Day-wise attendance, fetched in 30-day windows (latest first, older on scroll)
  const [allRows, setAllRows] = useState<AttendanceRow[]>([])
  const [dataLoaded, setDataLoaded] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [fetchWin, setFetchWin] = useState(() => ({ from: toKey(addDays(today, -(PAGE_DAYS - 1))), to: todayKey }))
  const fetchingRef = useRef(true)
  const exhaustedRef = useRef(false)
  const scrollXRef = useRef(0)
  const pendingShiftRef = useRef(0)

  const finishFetch = () => { fetchingRef.current = false; setLoadingMore(false); setDataLoaded(true) }

  useGetRequest<any>({
    url: ATTENDANCE_DETAILS_URL, method: "POST",
    data: { tenantCode, organizationCode: tenantCode, employeeID: employeeId, fromDate: fetchWin.from, toDate: fetchWin.to },
    enabled: !!(tenantCode && employeeId),
    onSuccess: d => {
      setAllRows(prev => [...prev, ...normalizeRows(d)])
      const winStart = fromKey(fetchWin.from)
      if (winStart < rangeStart) {
        pendingShiftRef.current = Math.round((rangeStart.getTime() - winStart.getTime()) / 86400000)
        setRangeStart(winStart)
      }
      finishFetch()
    },
    onError: () => { exhaustedRef.current = true; finishFetch() }, // stop retrying on failure
  })

  const loadOlder = () => {
    if (fetchingRef.current || exhaustedRef.current) return
    const backDays = Math.round((today.getTime() - rangeStart.getTime()) / 86400000)
    if (backDays >= MAX_BACK_DAYS) { exhaustedRef.current = true; return }
    fetchingRef.current = true
    setLoadingMore(true)
    setFetchWin({ from: toKey(addDays(rangeStart, -PAGE_DAYS)), to: toKey(addDays(rangeStart, -1)) })
  }

  // After older days are prepended, keep the user's current day under their finger
  useEffect(() => {
    const shift = pendingShiftRef.current
    if (!shift) return
    pendingShiftRef.current = 0
    requestAnimationFrame(() => stripRef.current?.scrollTo({ x: scrollXRef.current + shift * (DAY_W + DAY_GAP), animated: false }))
  }, [rangeStart])

  const dataLoading = !dataLoaded

  // O(1) lookup by date key — rebuilt only when allRows changes
  const rowMap = useMemo(() => {
    const m = new Map<string, AttendanceRow>()
    for (const r of allRows) { const k = attendanceDateKey(r); if (k) m.set(k, r) }
    return m
  }, [allRows])

  const selectedKey  = toKey(selectedDate)
  const selectedRecord = rowMap.get(selectedKey) ?? null
  const punchRows    = useMemo(() => selectedRecord ? extractPunches(selectedRecord) : [], [selectedRecord])

  const handleEditPunch = (punch: PunchRow) => {
    setEditTarget({ punch, attendanceDate: toKey(selectedDate), month: selectedDate.getMonth() + 1, year: selectedDate.getFullYear() })
  }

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

      {dataLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1f6b3f" />
          <Text className="text-[13px] text-[#7a8499] mt-3">Loading attendance data...</Text>
        </View>
      ) : (
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View className="px-4">

          {/* ── Employee card ── */}
          <View className="mt-4 flex-row items-center gap-3 p-3.5 bg-white border border-[#e7eaf0] rounded-2xl" style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
            <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
              <Text className="text-[13px] font-bold text-[#1f6b3f]">{empInitials}</Text>
            </View>
            <View className="flex-1">
              <Text numberOfLines={1} className="text-[15px] font-bold text-[#1b2333]">{empName || employeeId || "Loading..."}</Text>
              <Text numberOfLines={1} className="text-xs text-[#7a8499] mt-px">Employee ID {employeeId}{empLocation ? ` · ${empLocation}` : ""}</Text>
            </View>
            <View className="flex-row items-center gap-1 border border-[#e7eaf0] rounded-2xl px-2 py-1">
              <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
              <Text className="text-[11px] font-medium text-[#7a8499]">Auto</Text>
            </View>
          </View>

          {/* ── SELECT DATE label ── */}
          <View className="flex-row justify-center items-center mt-[18px] mb-[10px]">
            <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-[0.06em]">Select date</Text>
            {loadingMore && <ActivityIndicator size="small" color="#1f6b3f" style={{ position: "absolute", left: 0 }} />}
            {!!leftLabel && (
              <View className="absolute right-0 bg-[#e8f3ec] rounded-full px-2.5 py-[3px]">
                <Text className="text-[11px] font-bold text-[#1f6b3f]">{leftLabel}</Text>
              </View>
            )}
          </View>

          {/* ── Continuous date strip — scroll left for older months ── */}
          <View style={{ marginHorizontal: -16 }}>
          <ScrollView
            ref={stripRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onLayout={handleStripLayout}
            onScroll={handleStripScroll}
            scrollEventThrottle={32}
            contentContainerStyle={{ gap: DAY_GAP, paddingHorizontal: 16 }}
          >
            {stripItems.map(item => (
              <DayCard
                key={item.dk}
                dk={item.dk}
                date={item.date}
                isActive={item.dk === selectedKey}
                isToday={item.dk === todayKey}
                row={rowMap.get(item.dk) ?? null}
                onSelect={setSelectedDate}
                monthLabel={item.monthLabel}
              />
            ))}
          </ScrollView>
          </View>

          {/* Legend */}
          <View className="flex-row items-center gap-[6px] mt-[10px]">
            <View style={{ width: 6, height: 6, borderRadius: 2, backgroundColor: "#c53030" }} />
            <Text className="text-[11px] text-[#7a8499]">Missing punch</Text>
          </View>

          {/* ── Punches label ── */}
          <View className="flex-row justify-between items-center mt-5 mb-2.5">
            <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase">Punches</Text>
            <Text className="text-[11px] text-[#7a8499]">Tap a punch to correct it</Text>
          </View>

          {/* ── Punch list card ── */}
          <View className="bg-white border border-[#e7eaf0] rounded-2xl overflow-hidden" style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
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
                  {/* Icon tile */}
                  <View className={`w-9 h-9 rounded-[10px] items-center justify-center ${time ? (isIn ? "bg-[#e8f3ec]" : "bg-[#eef0f6]") : "bg-red-50"}`}>
                    <Ionicons name={isIn ? "log-in-outline" : "log-out-outline"} size={18} color={time ? (isIn ? "#1f6b3f" : "#14213a") : "#c53030"} />
                  </View>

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
            // a missing punch is raised as a punch application for the selected day
            onPress={() => router.push({
              pathname: "/(tabs-lite)/applications/punch-application/applier/form",
              params: { employeeId, date: toKey(selectedDate) },
            } as any)}
            activeOpacity={0.75}
            className="mt-4 h-12 bg-white flex-row justify-center items-center gap-2 rounded-2xl"
            style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "#9cc7ad" }}
          >
            <Ionicons name="add" size={16} color="#1f6b3f" />
            <Text className="text-[14px] font-semibold text-[#1f6b3f]">Add new punch</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>
      )}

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
