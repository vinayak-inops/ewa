import { useMemo } from 'react';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

import { useSelectedEmployeeId } from './SelectedEmployee';

import type { DayDetail, DayRecord, DayStatus, Punch } from './types';
import { mins } from './utils';

/**
 * POST <base>/api/query/attendance/details
 *   { tenantCode, organizationCode, employeeID, fromDate, toDate }
 * Same API the edit-punch panel uses: one row per day with attendanceID (PP/AA/HH/WW),
 * leaveCode, firstIn, lastOut and punchDetails { inPunches, outPunches, defaultPunches }.
 */
type Row = Record<string, any>;

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isRec = (v: unknown): v is Row => typeof v === 'object' && v !== null;

function dateKey(v: unknown): string {
  const t = typeof v === 'string' ? v.trim() : '';
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return '';
}

export function rowDateKey(r: Row): string {
  for (const k of ['date', 'attendanceDate', 'attendanceOn', 'shiftDate', 'createdAt']) {
    const key = dateKey(r[k]);
    if (key) return key;
  }
  if (r.year && r.month && r.day) return `${r.year}-${pad(Number(r.month))}-${pad(Number(r.day))}`;
  return '';
}

/** First array of objects found inside `o` (the API may nest the day rows a few levels down). */
function findRows(o: Row, depth: number): Row[] | undefined {
  for (const v of Object.values(o)) {
    if (Array.isArray(v) && v.length && v.every(isRec)) return v as Row[];
  }
  if (depth > 0) for (const v of Object.values(o)) if (isRec(v) && !Array.isArray(v)) { const r = findRows(v, depth - 1); if (r) return r; }
  return undefined;
}

/** The API may wrap day rows in attendanceDetails / data / details / content. */
export function normalizeRows(raw: unknown): Row[] {
  let data: unknown = raw;
  if (isRec(data) && !Array.isArray(data)) {
    const inner = data.attendanceDetails ?? data.data ?? data.details ?? data.content ?? findRows(data, 3);
    data = Array.isArray(inner) ? inner : [data];
  }
  if (!Array.isArray(data)) return [];
  return data.flatMap((item): Row[] => {
    if (!isRec(item)) return [];
    if (!Array.isArray(item.attendanceDetails)) return [item];
    return item.attendanceDetails.filter(isRec).map(d => ({
      ...d, month: d.month ?? item.month, year: d.year ?? item.year,
    }));
  });
}

/** "10:13" or an ISO date-time → "HH:MM" (local time, same as the edit-punch panel). */
function hhmm(v: unknown): string | null {
  if (typeof v !== 'string' || !v.trim()) return null;
  const t = v.trim();
  const plain = t.match(/^(\d{1,2}):(\d{2})/);
  if (plain && !t.includes('T') && !t.includes('-')) return `${plain[1].padStart(2, '0')}:${plain[2]}`;
  const d = new Date(t);
  return isNaN(d.getTime()) ? null : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function punchesOf(r: Row): Punch[] {
  const pd = isRec(r.punchDetails) ? r.punchDetails : null;
  const raw: Row[] = [
    ...(Array.isArray(pd?.inPunches) ? pd.inPunches : []),
    ...(Array.isArray(pd?.outPunches) ? pd.outPunches : []),
    ...(Array.isArray(pd?.defaultPunches) ? pd.defaultPunches : []),
  ].filter(isRec);

  const list: (Punch & { at: number })[] = raw
    .map(p => {
      const time = hhmm(p.punchedTime ?? p.transactionTime);
      const at = new Date(p.punchedTime ?? p.transactionTime ?? '').getTime();
      return { type: String(p.inOut).toUpperCase() === 'O' ? 'out' as const : 'in' as const,
               time, reader: p.readerSerialNumber || undefined, at: isNaN(at) ? 0 : at,
               id: p._id || p.id || undefined, punchedTime: p.punchedTime || p.transactionTime || undefined,
               typeOfMovement: p.typeOfMovement || undefined };
    })
    .filter(p => p.time)
    .sort((a, b) => a.at - b.at);

  if (list.length) return list.map(({ at, ...p }) => p);
  const fi = hhmm(r.firstIn), lo = hhmm(r.lastOut);
  return [
    ...(fi ? [{ type: 'in' as const, time: fi }] : []),
    ...(lo ? [{ type: 'out' as const, time: lo }] : []),
  ];
}

function statusOf(r: Row, punches: Punch[]): DayStatus {
  const id = String(r.attendanceID ?? r.attendanceId ?? r.status ?? '').trim().toUpperCase();
  const leave = String(r.leaveCode ?? '').trim().toUpperCase();
  const hasIn = punches.some(p => p.type === 'in'), hasOut = punches.some(p => p.type === 'out');
  if (id === 'WW') return 'off';
  if (id === 'HD' || id === 'HH') return 'holiday';
  if (leave && leave !== '00' && leave !== '0' && leave !== '-') return 'leave';
  if (hasIn && !hasOut) return 'noout';
  if (hasIn && hasOut) return 'present';
  return 'absent';
}

export function toDayDetail(r: Row): DayDetail {
  const punches = punchesOf(r);
  const ins = punches.filter(p => p.type === 'in'), outs = punches.filter(p => p.type === 'out');
  const id = String(r.attendanceID ?? r.attendanceId ?? r.status ?? '').trim().toUpperCase();
  const leave = String(r.leaveCode ?? '').trim().toUpperCase();
  const hasLeave = leave && leave !== '00' && leave !== '0' && leave !== '-';
  return {
    status: statusOf(r, punches), punches,
    code: [id, hasLeave ? leave : ''].filter(Boolean).join(' · ') || undefined,
    in: ins[0]?.time ?? undefined, out: outs[outs.length - 1]?.time ?? undefined,
  };
}

/** Hours run from the first punch to the last one (same rule as the Day details screen). */
export const toDayRecord = (d: DayDetail): DayRecord => {
  const t = d.punches.filter(p => p.time).map(p => p.time as string);
  const hours = t.length > 1 ? Math.max(0, mins(t[t.length - 1]) - mins(t[0])) : undefined;
  return { status: d.status, code: d.code, in: d.in, out: d.out, hours };
};

/** Day-wise attendance for the calendar month containing `month`, keyed "YYYY-MM-DD". */
export function useMonthAttendance(month: Date) {
  const employeeID = useSelectedEmployeeId();
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? '';
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);

  const { data, loading, error, refetch } = useGetRequest<unknown>({
    url: 'details',
    method: 'POST',
    data: { tenantCode, organizationCode: tenantCode, employeeID, fromDate: ymd(first), toDate: ymd(last) },
    enabled: !!(tenantCode && employeeID),
  });

  const details = useMemo(() => {
    const out: Record<string, DayDetail> = {};
    for (const r of normalizeRows(data)) {
      const k = rowDateKey(r);
      if (k) out[k] = toDayDetail(r);
    }
    // days with no row: "no data" once past (not assumed absent), otherwise left out (future)
    const today = ymd(new Date());
    for (let n = 1; n <= last.getDate(); n++) {
      const k = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(n)}`;
      if (!out[k] && k <= today && data) out[k] = { status: 'nodata', punches: [] };
    }
    return out;
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  return { details, loading, error, refetch };
}
