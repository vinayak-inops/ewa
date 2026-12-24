import type { DayDetail, Punch } from '../../_components/month-trends/types';
import { SHIFT as BASE_SHIFT } from '../../_components/month-trends/data';
import { mins } from '../../_components/month-trends/utils';

export type { DayDetail, Punch };

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

export const SHIFT = {
  name: 'General shift',
  start: BASE_SHIFT.start,
  end: hhmm(mins(BASE_SHIFT.start) + BASE_SHIFT.hours * 60),
};
export const START = mins(SHIFT.start);
export const END = mins(SHIFT.end);

export const dur = (m: number) => (m <= 0 ? '—' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`);
export const toDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString('en', o);

/** Hours run from first to last punch, capped at shift end; time after shift end is extra. */
export function calc(day: DayDetail) {
  const p = day.punches;
  const first = p[0];
  const last = p[p.length - 1];
  const out = [...p].reverse().find(x => x.type === 'out');
  const from = first?.time ? mins(first.time) : 0;
  // Hours run first punch → last punch (even if the last one is another "in"); one punch alone gives none.
  const to = p.length > 1 && last.time ? mins(last.time) : 0;
  return {
    first, out, from,
    until: Math.min(to, END),
    late: first ? Math.max(0, from - START) : 0,
    worked: to ? Math.max(0, Math.min(to, END) - from) : 0,
    early: out?.time ? Math.max(0, END - mins(out.time)) : 0,
    extra: to ? Math.max(0, to - Math.max(END, from)) : 0,
  };
}

/** Punches on record. */
export const punchRows = (day: DayDetail): Punch[] => day.punches;
