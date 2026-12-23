import { useMemo, useState } from 'react';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { DayGroup, hhmm, isoDateKey, isInPunch, minsToDisplay, dayHeadLabel, RawPunch, todayKey, punchDateTime } from '../_utils';

const FACE_PUNCH_URL = process.env.EXPO_PUBLIC_FACE_PUNCH_URL ?? 'mobile_attendance_punches/search';

type UsePunchHistoryResult = {
  loading:  boolean;
  loadingMore: boolean;
  hasMore: boolean;
  hasError: boolean;
  groups:   DayGroup[];
  loadMore: () => void;
  retry:    () => void;
};

const PAGE_SIZE = 20;

export function usePunchHistory(shiftEnd: string, employeeId?: string): UsePunchHistoryResult {
  const [punches,  setPunches]  = useState<RawPunch[]>([]);
  const [hasError, setHasError] = useState(false);
  const [fetchKey, setFetchKey] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [canLoadMore, setCanLoadMore] = useState(true);

  const { loading } = useGetRequest<RawPunch[] | { data?: RawPunch[]; totalCount?: number }>({
    url: FACE_PUNCH_URL,
    method: 'POST',
    params: { offset, limit: PAGE_SIZE, sortBy: 'dateTime', sortOrder: 'desc' },
    data: employeeId ? [{ field: 'employeeID', value: employeeId, operator: 'eq' }] : [],
    enabled: true,
    dependencies: [fetchKey, offset],
    onSuccess: (result) => {
      const rows = Array.isArray(result) ? result : result?.data ?? [];
      const total = Array.isArray(result) ? null : result?.totalCount ?? null;
      setHasError(false);
      setPunches((current) => offset === 0 ? rows : [...current, ...rows]);
      setCanLoadMore(total != null ? offset + rows.length < total : rows.length === PAGE_SIZE);
      setLoadingMore(false);
    },
    onError: () => {
      setHasError(offset === 0);
      setLoadingMore(false);
      setCanLoadMore(false);
      if (offset === 0) setPunches([]);
    },
  });

  const groups = useMemo((): DayGroup[] => {
    const map = new Map<string, RawPunch[]>();
    punches.forEach((p) => {
      const key = isoDateKey(punchDateTime(p));
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    });

    const tk = todayKey();

    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, dayPunches]) => {
        const sorted = [...dayPunches].sort(
          (a, b) =>
            new Date(punchDateTime(a)).getTime() -
            new Date(punchDateTime(b)).getTime()
        );

        const ins     = sorted.filter(isInPunch);
        const outs    = sorted.filter((p) => !isInPunch(p));
        const firstIn = ins[0];
        const lastOut = outs[outs.length - 1];
        const isLive  = key === tk && !lastOut;

        let workedMins = 0;
        if (firstIn && lastOut) {
          workedMins = Math.max(0, Math.floor(
            (new Date(punchDateTime(lastOut)).getTime() -
             new Date(punchDateTime(firstIn)).getTime()) / 60000
          ));
        } else if (firstIn && isLive) {
          workedMins = Math.max(0, Math.floor(
            (Date.now() - new Date(punchDateTime(firstIn)).getTime()) / 60000
          ));
        }

        const { label } = dayHeadLabel(key);
        const entries: DayGroup['entries'] = [...sorted].reverse().map((p) => ({
          type: isInPunch(p) ? ('in' as const) : ('out' as const),
          time: hhmm(punchDateTime(p)),
          area: p.matchedSiteCode || p.siteCode || p.readerSerialNumber || undefined,
          verified: typeof p.validated === 'boolean' ? p.validated
            : typeof p.faceMatched === 'boolean' ? p.faceMatched
              : p.status ? p.status.toUpperCase() === 'VALIDATED' : undefined,
        }));

        return { key, label, total: minsToDisplay(workedMins, isLive), isLive, entries };
      });
  }, [punches, shiftEnd]);

  const loadMore = () => {
    if (loading || loadingMore || !canLoadMore) return;
    setLoadingMore(true);
    setOffset((current) => current + PAGE_SIZE);
  };

  const retry = () => {
    setOffset(0);
    setCanLoadMore(true);
    setLoadingMore(false);
    setFetchKey((key) => key + 1);
  };

  return { loading, loadingMore, hasMore: canLoadMore, hasError, groups, loadMore, retry };
}
