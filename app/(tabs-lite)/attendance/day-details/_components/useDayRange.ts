import { useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

import { useSelectedEmployeeId } from '../../_components/month-trends/SelectedEmployee';

import type { DayDetail } from '../../_components/month-trends/types';
import { normalizeRows, rowDateKey, toDayDetail } from '../../_components/month-trends/useMonthAttendance';
import { toDate } from './utils';

const PAGE_DAYS = 30;       // days fetched per request
const MAX_BACK_DAYS = 365;  // oldest history the strip will load

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (key: string, n: number) => { const d = toDate(key); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a: string, b: string) => Math.round((toDate(a).getTime() - toDate(b).getTime()) / 864e5);

/**
 * Day-wise attendance in 30-day windows from POST attendance/details (same as the edit-punch
 * strip). Starts with the month of `anchor`; `loadOlder` / `loadNewer` extend it.
 */
export function useDayRange(anchor: string) {
  const employeeID = useSelectedEmployeeId();
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? '';
  const todayKey = ymd(new Date());

  const initial = useMemo(() => {
    const d = toDate(anchor);
    const monthEnd = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return { from: ymd(new Date(d.getFullYear(), d.getMonth(), 1)), to: monthEnd > todayKey ? todayKey : monthEnd };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [range, setRange] = useState(initial);   // days loaded so far
  const [win, setWin] = useState(initial);       // window being fetched
  const [rows, setRows] = useState<Record<string, DayDetail>>({});
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const fetching = useRef(true);
  const exhausted = useRef(false);

  const finish = () => { fetching.current = false; setLoadingMore(false); setLoaded(true); };

  const { error, refetch } = useGetRequest<unknown>({
    url: 'details', method: 'POST',
    data: { tenantCode, organizationCode: tenantCode, employeeID, fromDate: win.from, toDate: win.to },
    enabled: !!(tenantCode && employeeID),
    onSuccess: d => {
      const next: Record<string, DayDetail> = {};
      for (const r of normalizeRows(d)) { const k = rowDateKey(r); if (k) next[k] = toDayDetail(r); }
      setRows(prev => ({ ...prev, ...next }));
      setRange(r => ({ from: win.from < r.from ? win.from : r.from, to: win.to > r.to ? win.to : r.to }));
      finish();
    },
    onError: () => { exhausted.current = true; finish(); }, // stop retrying on failure
  });

  const loadOlder = () => {
    if (fetching.current || exhausted.current || !loaded) return;
    if (diffDays(todayKey, range.from) >= MAX_BACK_DAYS) { exhausted.current = true; return; }
    fetching.current = true; setLoadingMore(true);
    setWin({ from: addDays(range.from, -PAGE_DAYS), to: addDays(range.from, -1) });
  };

  const loadNewer = () => {
    if (fetching.current || !loaded || range.to >= todayKey) return;
    const to = addDays(range.to, PAGE_DAYS);
    fetching.current = true; setLoadingMore(true);
    setWin({ from: addDays(range.to, 1), to: to > todayKey ? todayKey : to });
  };

  // every day in range; a past day without a row is "no data"
  const days = useMemo(() => {
    const out: Record<string, DayDetail> = {};
    if (!loaded) return out;
    for (let k = range.from; k <= range.to && k <= todayKey; k = addDays(k, 1)) {
      out[k] = rows[k] ?? { status: 'nodata', punches: [] };
    }
    return out;
  }, [rows, range, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  return { days, loaded, loadingMore, error, refetch, loadOlder, loadNewer };
}
