import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

import { DaySummary } from '../muster/DaySummary';
import { MonthlySummary } from '../muster/MonthlySummary';
import { PunchRecords, buildAttendanceDetail, type AttendanceDetail } from '../muster/PunchRecords';
import { TodayPunches } from '../muster/TodayPunches';
import { WeekDayStrip } from '../muster/WeekDayStrip';

const { height: SCREEN_H } = Dimensions.get('window');

const ATTENDANCE_SEARCH_URL = process.env.EXPO_PUBLIC_ATTENDANCE_SEARCH_URL ?? 'muster/muster/search';
const DATA_CHECK_URL        = process.env.EXPO_PUBLIC_DATA_CHECK_URL        ?? 'muster/data_check/search';
const FACE_PUNCH_URL        = process.env.EXPO_PUBLIC_FACE_PUNCH_URL        ?? 'mobile_attendance_punches/search';

type TodayPunch = {
  _id: string; employeeID: string; punchedTime: string; transactionTime: string;
  inOut: string; typeOfMovement: string; readerSerialNumber: string;
  processed: boolean; organizationCode: string; tenantCode: string;
};

type FacePunchRecord = {
  _id: string; employeeID: string; dateTime: string;
  latitude: number; longitude: number; accuracy: number; tenantCode: string;
  punchPhotoPath: string; status: string; geofenceValidated: boolean;
  matchedSiteCode: string; distanceFromSiteMeters: number; radiusMeters: number;
  accuracyToleranceMeters: number; effectiveRadiusMeters: number;
  validated: boolean; errorDescription: string;
};

type AttendanceRow = Record<string, unknown>;
type GridDay = { date: Date; isCurrentMonth: boolean; label: number };

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const DAY_NAMES = ['Mo','Tu','We','Th','Fr','Sa','Su'];

type BannerDef = {
  id: string; title: string; sub: string; bg: string;
  ringA: string; ringB: string; accent: string;
  primaryIcon: React.ComponentProps<typeof Ionicons>['name'];
  secondaryIcon: React.ComponentProps<typeof Ionicons>['name'];
  tertiaryIcon: React.ComponentProps<typeof Ionicons>['name'];
};

const BANNERS: BannerDef[] = [
  { id:'b1', title:'Track Your\nAttendance.', sub:'View monthly logs and daily punch records', bg:'#1d4ed8', ringA:'rgba(59,130,246,0.35)', ringB:'rgba(96,165,250,0.2)', accent:'#bfdbfe', primaryIcon:'calendar-outline', secondaryIcon:'checkmark-done-outline', tertiaryIcon:'time-outline' },
  { id:'b2', title:'Mark Face\nAttendance.', sub:'Scan your face to mark in/out instantly', bg:'#0369a1', ringA:'rgba(14,165,233,0.35)', ringB:'rgba(56,189,248,0.2)', accent:'#bae6fd', primaryIcon:'scan-circle-outline', secondaryIcon:'person-outline', tertiaryIcon:'shield-checkmark-outline' },
  { id:'b3', title:'Review Punch\nRecords.', sub:'Check in/out times and movement history', bg:'#1e3a8a', ringA:'rgba(37,99,235,0.4)', ringB:'rgba(59,130,246,0.2)', accent:'#93c5fd', primaryIcon:'finger-print-outline', secondaryIcon:'create-outline', tertiaryIcon:'list-outline' },
  { id:'b4', title:'Monitor\nWork Hours.', sub:'Late in, early out, OT and extra hours at a glance', bg:'#4338ca', ringA:'rgba(99,102,241,0.4)', ringB:'rgba(129,140,248,0.2)', accent:'#c7d2fe', primaryIcon:'hourglass-outline', secondaryIcon:'stats-chart-outline', tertiaryIcon:'trending-up-outline' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getDaysInMonth(year: number, month: number) { return new Date(year, month + 1, 0).getDate(); }
function getFirstDayOffset(year: number, month: number) { const d = new Date(year, month, 1).getDay(); return d === 0 ? 6 : d - 1; }
function isSameCalendarDay(a: Date, b: Date) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function isFutureCalendarDay(date: Date, today: Date) { return date.getTime() > new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime(); }

function buildMonthGrid(anchor: Date): GridDay[] {
  const year = anchor.getFullYear(), month = anchor.getMonth();
  const startOffset = getFirstDayOffset(year, month);
  const daysThisMonth = getDaysInMonth(year, month);
  const cells: GridDay[] = [];
  const lastDayPrev = new Date(year, month, 0).getDate();
  for (let i = 0; i < startOffset; i++) {
    const dayNum = lastDayPrev - startOffset + i + 1;
    cells.push({ date: new Date(year, month - 1, dayNum), isCurrentMonth: false, label: dayNum });
  }
  for (let d = 1; d <= daysThisMonth; d++) cells.push({ date: new Date(year, month, d), isCurrentMonth: true, label: d });
  const pad = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
  for (let i = 1; i <= pad; i++) cells.push({ date: new Date(year, month + 1, i), isCurrentMonth: false, label: i });
  return cells;
}

function isRecord(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null; }

function getValueByKnownKeys(record: AttendanceRow, keys: string[]) {
  for (const key of keys) { if (key in record) return record[key]; }
  const lower = new Map(Object.entries(record).map(([k, v]) => [k.toLowerCase(), v]));
  for (const key of keys) { const v = lower.get(key.toLowerCase()); if (v !== undefined) return v; }
  return undefined;
}

function getNumericByKnownKeys(record: AttendanceRow, keys: string[]) {
  const v = getValueByKnownKeys(record, keys);
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim()) { const n = Number(v); return Number.isFinite(n) ? n : null; }
  return null;
}

function toLocalDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

function getDateKeyFromValue(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
  if (!text) return '';
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = text.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`;
  const p = new Date(text);
  return Number.isNaN(p.getTime()) ? '' : toLocalDateKey(p);
}

function getAttendanceDateKey(record: AttendanceRow): string {
  const direct =
    getDateKeyFromValue(getValueByKnownKeys(record,['date','Date'])) ||
    getDateKeyFromValue(getValueByKnownKeys(record,['attendanceDate','attendance_date','AttendanceDate'])) ||
    getDateKeyFromValue(getValueByKnownKeys(record,['attendanceOn','attendance_on','AttendanceOn'])) ||
    getDateKeyFromValue(getValueByKnownKeys(record,['shiftDate','shift_date','ShiftDate'])) ||
    getDateKeyFromValue(getValueByKnownKeys(record,['createdAt','created_at','CreatedAt'])) ||
    getDateKeyFromValue(getValueByKnownKeys(record,['createdOn','created_on','CreatedOn']));
  if (direct) return direct;
  const year = getNumericByKnownKeys(record,['year','Year']);
  const month = getNumericByKnownKeys(record,['month','Month']);
  const day = getNumericByKnownKeys(record,['day','Day']) ?? getNumericByKnownKeys(record,['dateNo','date_no','DateNo']) ?? getNumericByKnownKeys(record,['dayOfMonth','day_of_month']) ?? getNumericByKnownKeys(record,['date','Date']);
  if (!year || !month || !day) return '';
  const resolved = new Date(year, month - 1, day);
  return Number.isNaN(resolved.getTime()) ? '' : toLocalDateKey(resolved);
}

function normalizeAttendanceRows(data: unknown): AttendanceRow[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((item) => {
    if (!isRecord(item)) return [];
    const details = item.attendanceDetails;
    if (!Array.isArray(details)) return [item];
    return details.filter(isRecord).map((d) => ({
      ...d,
      organizationCode: d.organizationCode ?? item.organizationCode ?? '',
      tenantCode: d.tenantCode ?? item.tenantCode ?? '',
      employeeID: d.employeeID ?? item.employeeID ?? '',
      month: d.month ?? item.month,
      year: d.year ?? item.year,
      workOrderNumber: d.workOrderNumber ?? item.workOrderNumber ?? '',
    }));
  });
}

function getNumericField(record: AttendanceRow, key: string): number | null {
  const v = record[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim()) { const n = Number(v); return Number.isFinite(n) ? n : null; }
  return null;
}

function getAttendanceRowForDay(date: Date, rows: AttendanceRow[]) {
  const key = toLocalDateKey(date);
  return rows.find((r) => getAttendanceDateKey(r) === key) ?? null;
}

function getDayCardColor(detail: AttendanceDetail | null, hasData: boolean): string {
  if (!hasData || !detail) return '#e5e7eb';
  const lc = (detail.leaveCode || '').trim().toUpperCase();
  const aid = (detail.attendanceID || '').trim().toUpperCase();
  if (lc && lc !== '00' && lc !== '0' && lc !== '-') {
    if (lc==='AL'||lc==='AL001') return '#dbeafe';
    if (lc==='SL'||lc==='SL001') return '#cffafe';
    if (lc==='CL'||lc==='CL001') return '#faf5ff';
    if (lc==='PL'||lc==='PL001') return '#fce7f3';
    if (lc==='EL') return '#fef2f2';
    if (lc==='ML'||lc==='ML001') return '#ede9fe';
    if (lc==='LWP') return '#ffedd5';
    if (lc==='HL') return '#e0e7ff';
    if (lc==='VL') return '#ccfbf1';
    if (lc==='FL') return '#fef3c7';
    return '#eff6ff';
  }
  if (aid==='PP') return '#2563eb';
  if (aid==='HD') return '#fed7aa';
  if (aid==='AA') return '#fee2e2';
  if (aid==='WW') return '#f3f4f6';
  if (aid==='HH') return '#fef3c7';
  return '#eff6ff';
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function BannerIllustration({ b }: { b: BannerDef }) {
  return (
    <View pointerEvents="none" className="absolute right-0 top-0 bottom-0 w-[110px] items-center justify-center">
      <View className="absolute w-24 h-24 rounded-full" style={{ backgroundColor: b.ringB }} />
      <View className="absolute w-[68px] h-[68px] rounded-full" style={{ backgroundColor: b.ringA }} />
      <View className="w-[52px] h-[52px] rounded-full items-center justify-center bg-white/[0.12]">
        <Ionicons name={b.primaryIcon} size={36} color={b.accent} />
      </View>
      <View className="absolute top-[14px] right-[10px] w-[26px] h-[26px] rounded-full items-center justify-center" style={{ backgroundColor: b.ringA }}>
        <Ionicons name={b.secondaryIcon} size={14} color={b.accent} />
      </View>
      <View className="absolute bottom-[18px] left-[6px] w-[22px] h-[22px] rounded-full items-center justify-center" style={{ backgroundColor: b.ringA }}>
        <Ionicons name={b.tertiaryIcon} size={12} color={b.accent} />
      </View>
    </View>
  );
}

// ─── Main Body ────────────────────────────────────────────────────────────────

export function AttendanceBody() {
  const router = useRouter();
  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? '';

  const today = useMemo(() => new Date(), []);
  const [currentDate, setCurrentDate]   = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<Date | null>(() => new Date());
  const [isFocused, setIsFocused]       = useState(true);

  useFocusEffect(useCallback(() => { setIsFocused(true); return () => setIsFocused(false); }, []));

  const [attendanceRows, setAttendanceRows]                     = useState<AttendanceRow[]>([]);
  const [currentMonthAttendanceRows, setCurrentMonthAttendanceRows] = useState<AttendanceRow[]>([]);
  const [todayPunches, setTodayPunches]   = useState<TodayPunch[]>([]);
  const [punchOffset, setPunchOffset]     = useState(0);
  const [hasMorePunches, setHasMorePunches] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const isFetchingMoreRef = useRef(false);
  const PUNCH_PAGE_SIZE   = 15;
  const [showCalendar, setShowCalendar]   = useState(false);

  const selectedMonthNumber  = currentDate.getMonth() + 1;
  const selectedYearNumber   = currentDate.getFullYear();
  const currentMonthNumber   = today.getMonth() + 1;
  const currentYearNumber    = today.getFullYear();
  const currentMonthDataNeeded = selectedMonthNumber !== currentMonthNumber || selectedYearNumber !== currentYearNumber;

  const { loading: attendanceLoading } = useGetRequest<any[]>({
    url: ATTENDANCE_SEARCH_URL, method: 'POST',
    data: [
      { field:'month',      value:selectedMonthNumber, operator:'eq' },
      { field:'year',       value:selectedYearNumber,  operator:'eq' },
      { field:'employeeID', value:employeeId,          operator:'eq' },
    ],
    enabled: Boolean(isFocused && employeeId),
    dependencies: [selectedMonthNumber, selectedYearNumber, isFocused, employeeId],
    onSuccess: (data) => {
      const rows = normalizeAttendanceRows(data);
      setAttendanceRows(rows);
      if (!currentMonthDataNeeded) setCurrentMonthAttendanceRows(rows);
    },
    onError: () => { setAttendanceRows([]); if (!currentMonthDataNeeded) setCurrentMonthAttendanceRows([]); },
  });

  const selectedDateKey = useMemo(() => (selectedDate ? toLocalDateKey(selectedDate) : ''), [selectedDate]);

  useGetRequest<any[]>({
    url: ATTENDANCE_SEARCH_URL, method: 'POST',
    data: [
      { field:'month',      value:currentMonthNumber, operator:'eq' },
      { field:'year',       value:currentYearNumber,  operator:'eq' },
      { field:'employeeID', value:employeeId,         operator:'eq' },
    ],
    enabled: Boolean(isFocused && currentMonthDataNeeded && employeeId),
    dependencies: [currentMonthNumber, currentMonthDataNeeded, isFocused, employeeId],
    onSuccess: (data) => setCurrentMonthAttendanceRows(normalizeAttendanceRows(data)),
    onError: () => setCurrentMonthAttendanceRows([]),
  });

  const totalMonthMinutes = useMemo(() =>
    currentMonthAttendanceRows.reduce((sum, row) => {
      const v = Number(row.hoursWorked);
      return sum + (Number.isFinite(v) ? Math.max(0, v) : 0);
    }, 0), [currentMonthAttendanceRows]);

  useEffect(() => {
    setPunchOffset(0); setTodayPunches([]); setHasMorePunches(true); isFetchingMoreRef.current = false;
  }, [selectedDateKey]);

  const punchParams = useMemo(() => ({ offset: punchOffset, limit: PUNCH_PAGE_SIZE }), [punchOffset]);
  const punchData   = useMemo(() => selectedDateKey ? [{ field:'date', value:selectedDateKey, operator:'eq' }] : [], [selectedDateKey]);

  useGetRequest<TodayPunch[]>({
    url: DATA_CHECK_URL, method: 'POST', params: punchParams, data: punchData,
    enabled: Boolean(selectedDateKey && isFocused),
    dependencies: [selectedDateKey, punchOffset, isFocused],
    onSuccess: (data) => {
      const page = data ?? [];
      setTodayPunches((prev) => (punchOffset === 0 ? page : [...prev, ...page]));
      setHasMorePunches(page.length === PUNCH_PAGE_SIZE);
      isFetchingMoreRef.current = false; setIsFetchingMore(false);
    },
    onError: () => {
      if (punchOffset === 0) setTodayPunches([]);
      setHasMorePunches(false); isFetchingMoreRef.current = false; setIsFetchingMore(false);
    },
  });

  useGetRequest<any[]>({
    url: FACE_PUNCH_URL, method: 'POST', params: { offset:0, limit:20 }, data: [],
    enabled: Boolean(isFocused), dependencies: [isFocused],
    onSuccess: () => {}, onError: () => {},
  });

  const gridDays  = useMemo(() => buildMonthGrid(currentDate), [currentDate]);
  const monthTitle = `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

  const selectedAttendanceRecord = useMemo(() => {
    if (!selectedDate) return null;
    const sYear = selectedDate.getFullYear(), sMonth = selectedDate.getMonth()+1, sDay = selectedDate.getDate();
    const sKey = toLocalDateKey(selectedDate);
    const exact = attendanceRows.find((r) => getAttendanceDateKey(r) === sKey);
    if (exact) return exact;
    const scoped = attendanceRows.filter((r) => getNumericField(r,'month') === sMonth && getNumericField(r,'year') === sYear);
    return scoped.find((r) => {
      const dt = typeof r.date === 'string' ? r.date : '';
      if (dt.length >= 10) { const d = Number(dt.slice(8,10)); return Number.isFinite(d) && d === sDay; }
      return false;
    }) ?? null;
  }, [selectedDate, attendanceRows]);

  const sortedPunches = useMemo(() =>
    [...todayPunches].sort((a,b) => new Date(a.transactionTime||a.punchedTime||'').getTime() - new Date(b.transactionTime||b.punchedTime||'').getTime()),
    [todayPunches]);

  const handleStripDateSelect = useCallback((date: Date) => {
    setSelectedDate(date);
    setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1));
  }, []);

  const navigateMonth = (direction: 'prev' | 'next') => {
    setSelectedDate(null); setAttendanceRows([]);
    setCurrentDate((prev) => { const next = new Date(prev); next.setMonth(prev.getMonth() + (direction==='next' ? 1 : -1)); return next; });
  };

  const jumpToTodayMonth = () => {
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  };

  const handleCellPress = (cell: GridDay) => {
    setShowCalendar(false);
    router.push(`/(tabs-lite)/attendance/muster?date=${toLocalDateKey(cell.date)}` as any);
  };

  const handleScroll = (event: any) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 120 && hasMorePunches && !isFetchingMoreRef.current) {
      isFetchingMoreRef.current = true; setIsFetchingMore(true); setPunchOffset((prev) => prev + PUNCH_PAGE_SIZE);
    }
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 96, gap: 20 }}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      scrollEventThrottle={16}
    >
      <WeekDayStrip
        today={today}
        selectedDate={selectedDate}
        attendanceRows={attendanceRows}
        onSelectDate={handleStripDateSelect}
        onOpenCalendar={() => setShowCalendar(true)}
        onMonthChange={(firstOfMonth) => { setAttendanceRows([]); setCurrentDate(firstOfMonth); }}
        loading={attendanceLoading}
      />

      <MonthlySummary attendanceRows={attendanceRows} selectedMonth={currentDate} />

      {selectedDate && (
        <PunchRecords selectedDate={selectedDate} attendanceRow={selectedAttendanceRecord} rawPunches={sortedPunches} />
      )}

      {sortedPunches.length > 0 && <TodayPunches punches={sortedPunches} />}

      {selectedDate && <DaySummary selectedDate={selectedDate} attendanceRow={selectedAttendanceRecord} />}

      {/* ── Calendar Modal ── */}
      <Modal visible={showCalendar} transparent animationType="slide" onRequestClose={() => setShowCalendar(false)}>
        <View className="flex-1 bg-black/45 justify-end">
          <Pressable className="absolute inset-0" onPress={() => setShowCalendar(false)} />
          <View className="bg-white rounded-tl-[28px] rounded-tr-[28px] px-[14px] pb-8" style={{ maxHeight: SCREEN_H * 0.88, elevation: 20 }}>
            <View className="w-9 h-1 rounded-sm bg-slate-300 self-center mt-[10px] mb-1" />

            <View className="flex-row items-center justify-between bg-[#1e3a8a] rounded-2xl px-[14px] py-3 mb-3 mt-1">
              <View className="gap-[3px]">
                <Text className="text-[15px] font-extrabold text-white tracking-[0.2px]">Select Date</Text>
                <Pressable onPress={jumpToTodayMonth}>
                  <Text className="text-[10px] text-white/55 font-medium">{monthTitle} · Tap to jump today</Text>
                </Pressable>
              </View>
              <View className="flex-row items-center gap-[6px]">
                <Pressable className="w-[30px] h-[30px] rounded-full bg-white/15 items-center justify-center" onPress={() => navigateMonth('prev')}>
                  <Ionicons name="chevron-back" size={16} color="#fff" />
                </Pressable>
                <Pressable className="w-[30px] h-[30px] rounded-full bg-white/15 items-center justify-center" onPress={() => navigateMonth('next')}>
                  <Ionicons name="chevron-forward" size={16} color="#fff" />
                </Pressable>
                <Pressable hitSlop={10} onPress={() => setShowCalendar(false)} className="w-[30px] h-[30px] rounded-full bg-white/10 items-center justify-center ml-[2px]">
                  <Ionicons name="close" size={16} color="#fff" />
                </Pressable>
              </View>
            </View>

            <View className="flex-row mb-1 py-[6px]">
              {DAY_NAMES.map((name) => (
                <Text key={name} className="text-center text-[11px] font-bold text-slate-500 tracking-[0.2px]" style={{ width: '14.285%' }}>{name}</Text>
              ))}
            </View>

            <View className="flex-row flex-wrap mt-[2px]">
              {gridDays.map((cell, index) => {
                const isToday    = isSameCalendarDay(cell.date, today);
                const isFuture   = isFutureCalendarDay(cell.date, today);
                const isSelected = selectedDate ? isSameCalendarDay(cell.date, selectedDate) : false;
                const dayRow     = cell.isCurrentMonth ? getAttendanceRowForDay(cell.date, attendanceRows) : null;
                const dayDetail  = dayRow ? buildAttendanceDetail(dayRow) : null;
                const dayColor   = cell.isCurrentMonth ? getDayCardColor(dayDetail, Boolean(dayRow)) : null;
                const cellKey    = `${cell.date.getFullYear()}-${cell.date.getMonth()}-${cell.date.getDate()}-${index}`;
                const cellBg     = isSelected ? '#2563eb' : (cell.isCurrentMonth && dayColor ? dayColor : (cell.isCurrentMonth ? '#f8fafc' : 'transparent'));

                return (
                  <Pressable key={cellKey} style={{ width: '14.285%', padding: 2 }} disabled={isFuture || !cell.isCurrentMonth} onPress={() => handleCellPress(cell)}>
                    <View style={[{ borderRadius:8, minHeight:54, alignItems:'center', paddingTop:5, paddingBottom:4, paddingHorizontal:2, backgroundColor:cellBg, opacity:isFuture?0.3:1, borderWidth:isToday&&!isSelected?1.5:0, borderColor:'#2563eb' }, isSelected ? { shadowColor:'#2563eb', shadowOffset:{width:0,height:3}, shadowOpacity:0.4, shadowRadius:6, elevation:5 } : undefined]}>
                      <Text style={{ fontSize:13, fontWeight:isSelected?'800':'600', color:isSelected||dayDetail?.attendanceID==='PP'?'#ffffff':!cell.isCurrentMonth?'#cbd5e1':'#0f172a', lineHeight:17 }}>
                        {String(cell.label).padStart(2,'0')}
                      </Text>
                      {cell.isCurrentMonth && dayDetail?.attendanceID && !isSelected && (
                        <Text style={{ fontSize:9, fontWeight:'700', color:dayDetail?.attendanceID==='PP'?'#ffffff':'#1e3a8a', marginTop:3, letterSpacing:0.2 }} numberOfLines={1}>{dayDetail.attendanceID}</Text>
                      )}
                      {cell.isCurrentMonth && dayDetail?.leaveCode && dayDetail.leaveCode.trim()!=='' && dayDetail.leaveCode!=='00' && dayDetail.leaveCode!=='0' && !isSelected && (
                        <Text style={{ fontSize:8, fontWeight:'700', color:'#6d28d9', marginTop:2, letterSpacing:0.2 }} numberOfLines={1}>{dayDetail.leaveCode.trim().substring(0,4)}</Text>
                      )}
                      {isToday && !isSelected && <View style={{ width:4, height:4, borderRadius:2, backgroundColor:'#2563eb', marginTop:2 }} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <View className="flex-row flex-wrap items-center justify-center gap-x-3 gap-y-2 mt-3 py-[10px] bg-[#f8fafc] rounded-xl">
              {[{bg:'#2563eb',label:'Present'},{bg:'#fed7aa',label:'Half Day'},{bg:'#fee2e2',label:'Absent'},{bg:'#f3f4f6',label:'Week Off'},{bg:'#ede9fe',label:'Leave'},{bg:'#fef3c7',label:'Holiday'}].map((item) => (
                <View key={item.label} className="flex-row items-center gap-[5px]">
                  <View style={{ width:10, height:10, borderRadius:3, backgroundColor:item.bg }} />
                  <Text className="text-[10px] text-slate-500 font-semibold">{item.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
