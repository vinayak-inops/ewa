import type { DayRecord, DayStatus } from './types';
import { SHIFT } from './data';

export const STATUS: Record<DayStatus, { label: string; color: string }> = {
  absent:  { label: 'Absent',       color: '#d64045' },
  noout:   { label: 'No out punch', color: '#e8892b' },
  off:     { label: 'Weekly off',   color: '#b4bdb8' },
  half:    { label: 'Half day',     color: '#2160e8' },
  present: { label: 'Present',      color: '#1e7a4a' },
  leave:   { label: 'On leave',     color: '#7c4dcc' },
  holiday: { label: 'Holiday',      color: '#c26a12' },
  nodata:  { label: 'No data',      color: '#9aa5a0' },
};

export const STATUS_KEYS = Object.keys(STATUS) as DayStatus[];

export const mins = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const dur = (m: number) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`);
export const worked = (d: DayRecord) =>
  d.hours ?? (d.in && d.out ? Math.max(0, mins(d.out) - mins(d.in)) : 0);
export const late = (d: DayRecord) => (d.in ? Math.max(0, mins(d.in) - mins(SHIFT.start)) : 0);
export const sum = (list: DayRecord[], fn: (d: DayRecord) => number) =>
  list.reduce((t, d) => t + fn(d), 0);

export const monthKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const monthName = (d: Date) => d.toLocaleString('en', { month: 'short' });
export const weekday = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), n).toLocaleString('en', { weekday: 'short' });

const DAY_CODE: Record<string, string> = {
  PP: 'Present', AA: 'Absent', HD: 'Holiday', HH: 'Holiday', WW: 'Weekly off',
};
const LEAVE_CODE: Record<string, string> = {
  AL: 'Annual leave', SL: 'Sick leave', CL: 'Casual leave', PL: 'Privilege leave', EL: 'Earned leave',
  ML: 'Maternity leave', LWP: 'Leave without pay', HL: 'Half-day leave', VL: 'Vacation leave', FL: 'Festival leave',
};

/** Message for an attendance code like "PP", "WW" or "AA · CL" (leave wins). Unknown codes are shown as they are. */
export function codeMessage(code?: string): string | undefined {
  if (!code) return undefined;
  const [id, leave] = code.split(' · ');
  if (leave) return LEAVE_CODE[leave.replace(/\d+$/, '')] ?? leave;
  return DAY_CODE[id] ?? LEAVE_CODE[id.replace(/\d+$/, '')] ?? id;
}
