import { useMemo, useState } from 'react';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { DayGroup, hhmm, isoDateKey, isInPunch, minsToDisplay, dayHeadLabel, RawPunch, todayKey } from '../_utils';

const DATA_CHECK_URL = process.env.EXPO_PUBLIC_DATA_CHECK_URL ?? 'muster/data_check/search';

type UsePunchHistoryResult = {
  loading:  boolean;
  hasError: boolean;
  groups:   DayGroup[];
  retry:    () => void;
};

export function usePunchHistory(shiftEnd: string): UsePunchHistoryResult {
  const [punches,  setPunches]  = useState<RawPunch[]>([]);
  const [hasError, setHasError] = useState(false);
  const [fetchKey, setFetchKey] = useState(0);

  const { loading } = useGetRequest<RawPunch[]>({
    url: DATA_CHECK_URL,
    method: 'POST',
    params: { offset: 0, limit: 200 },
    data: [],
    enabled: true,
    dependencies: [fetchKey],
    onSuccess: (data) => { setHasError(false); setPunches(Array.isArray(data) ? data : []); },
    onError:   ()     => { setHasError(true);  setPunches([]); },
  });

  const groups = useMemo((): DayGroup[] => {
    const map = new Map<string, RawPunch[]>();
    punches.forEach((p) => {
      const key = isoDateKey(p.transactionTime || p.punchedTime);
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
            new Date(a.transactionTime || a.punchedTime).getTime() -
            new Date(b.transactionTime || b.punchedTime).getTime()
        );

        const ins     = sorted.filter(isInPunch);
        const outs    = sorted.filter((p) => !isInPunch(p));
        const firstIn = ins[0];
        const lastOut = outs[outs.length - 1];
        const isLive  = key === tk && !lastOut;

        let workedMins = 0;
        if (firstIn && lastOut) {
          workedMins = Math.max(0, Math.floor(
            (new Date(lastOut.transactionTime || lastOut.punchedTime).getTime() -
             new Date(firstIn.transactionTime || firstIn.punchedTime).getTime()) / 60000
          ));
        } else if (firstIn && isLive) {
          workedMins = Math.max(0, Math.floor(
            (Date.now() - new Date(firstIn.transactionTime || firstIn.punchedTime).getTime()) / 60000
          ));
        }

        const { label } = dayHeadLabel(key);
        const entries: DayGroup['entries'] = sorted.map((p) => ({
          type: isInPunch(p) ? ('in' as const) : ('out' as const),
          time: hhmm(p.transactionTime || p.punchedTime),
          area: p.readerSerialNumber || 'Face reader',
        }));

        if (isLive) entries.push({ type: 'pending' as const, time: shiftEnd });

        return { key, label, total: minsToDisplay(workedMins, isLive), isLive, entries };
      });
  }, [punches, shiftEnd]);

  return { loading, hasError, groups, retry: () => setFetchKey(k => k + 1) };
}
