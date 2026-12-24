import { useCallback, useMemo, useRef, useState } from 'react';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { DayGroup, dayHeadLabel, getPunchType, hhmm, isoDateKey, minsToDisplay, punchDateTime, RawPunch, todayKey } from '../_utils';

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
  const loadingMoreRef = useRef(false);
  const requestLoadingRef = useRef(true);
  const canLoadMoreRef = useRef(true);

  const { loading } = useGetRequest<RawPunch[] | { data?: RawPunch[]; totalCount?: number }>({
    url: FACE_PUNCH_URL,
    method: 'POST',
    params: { offset, limit: PAGE_SIZE},
    data: employeeId ? [{ field: 'employeeID', value: employeeId, operator: 'eq' },{field: 'dateTime', value: "", operator: 'desc'}] : [],
    enabled: true,
    dependencies: [fetchKey, offset],
    onSuccess: (result) => {
      const rows = Array.isArray(result) ? result : result?.data ?? [];
      const total = Array.isArray(result) ? null : result?.totalCount ?? null;
      setHasError(false);
      setPunches((current) => offset === 0 ? rows : [...current, ...rows]);
      setCanLoadMore(total != null ? offset + rows.length < total : rows.length === PAGE_SIZE);
      setLoadingMore(false);
      loadingMoreRef.current = false;
    },
    onError: () => {
      setHasError(offset === 0);
      setLoadingMore(false);
      loadingMoreRef.current = false;
      setCanLoadMore(false);
      if (offset === 0) setPunches([]);
    },
  });

  requestLoadingRef.current = loading;
  canLoadMoreRef.current = canLoadMore;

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

        const ins     = sorted.filter((p) => getPunchType(p) === 'in');
        const outs    = sorted.filter((p) => getPunchType(p) === 'out');
        const firstIn = ins[0];
        const lastOut = outs[outs.length - 1];
        const isLive  = key === tk && Boolean(firstIn) && !lastOut;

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
          type: getPunchType(p),
          time: hhmm(punchDateTime(p)),
          area: p.matchedSiteCode || p.siteCode || p.readerSerialNumber || undefined,
          verified: typeof p.validated === 'boolean' ? p.validated
            : typeof p.faceMatched === 'boolean' ? p.faceMatched
              : p.status?.toUpperCase() === 'VALIDATED' ? true
                : p.status?.toUpperCase() === 'FAILED' ? false : undefined,
          status: p.status,
          error: p.errorDescription || undefined,
        }));

        return { key, label, total: minsToDisplay(workedMins, isLive), isLive, entries };
      });
  }, [punches, shiftEnd]);

  const loadMore = useCallback(() => {
    if (requestLoadingRef.current || loadingMoreRef.current || !canLoadMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setOffset((current) => current + PAGE_SIZE);
  }, []);

  const retry = () => {
    setOffset(0);
    setCanLoadMore(true);
    setLoadingMore(false);
    loadingMoreRef.current = false;
    setFetchKey((key) => key + 1);
  };

  return { loading, loadingMore, hasMore: canLoadMore, hasError, groups, loadMore, retry };
}
