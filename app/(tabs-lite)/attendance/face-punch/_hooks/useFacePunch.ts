import { useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { Area } from '../_components/PunchArea';

const DATA_CHECK_URL = process.env.EXPO_PUBLIC_DATA_CHECK_URL ?? 'muster/data_check/search';

type TodayPunch = {
  _id: string;
  punchedTime: string;
  transactionTime: string;
  inOut: string;
  typeOfMovement: string;
  readerSerialNumber: string;
};

type FirstPunch = { time: string; location: string; isIn: boolean };

function fmt(iso: string) {
  if (!iso) return '--:--';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch { return '--:--'; }
}

function todayISOKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type Params = {
  shiftStart: string;
  shiftEnd:   string;
  gateName:   string;
  plantName:  string;
};

type UseFacePunchResult = {
  firstPunch:      FirstPunch | null;
  workedDisplay:   string;
  progressPct:     number;
  punchDirection:  'in' | 'out';
  areas:           Area[];
  selectedAreaId:  number;
  selectedArea:    Area | null;
  setSelectedAreaId: (id: number) => void;
  gpsAccuracy:     number | null;
  isLocatingGps:   boolean;
  handleRefreshGps: () => Promise<void>;
};

export function useFacePunch({ shiftStart, shiftEnd, gateName, plantName }: Params): UseFacePunchResult {
  const [todayPunches,   setTodayPunches]   = useState<TodayPunch[]>([]);
  const [selectedAreaId, setSelectedAreaId] = useState(1);
  const [gpsAccuracy,    setGpsAccuracy]    = useState<number | null>(null);
  const [isLocatingGps,  setIsLocatingGps]  = useState(false);

  useGetRequest<TodayPunch[]>({
    url: DATA_CHECK_URL,
    method: 'POST',
    params: { offset: 0, limit: 20 },
    data: [{ field: 'date', value: todayISOKey(), operator: 'eq' }],
    enabled: true,
    dependencies: [],
    onSuccess: (data) => setTodayPunches(data ?? []),
    onError:   () => setTodayPunches([]),
  });

  const sortedPunches = useMemo(
    () => [...todayPunches].sort((a, b) =>
      new Date(a.transactionTime || a.punchedTime).getTime() -
      new Date(b.transactionTime || b.punchedTime).getTime()
    ),
    [todayPunches]
  );

  const firstPunch = useMemo((): FirstPunch | null => {
    if (sortedPunches.length === 0) return null;
    const p = sortedPunches[0];
    const isIn = p.inOut?.toUpperCase() === 'I' || p.typeOfMovement?.toUpperCase() === 'I';
    return {
      time: fmt(p.transactionTime || p.punchedTime),
      location: p.readerSerialNumber || `${gateName} · ${plantName}`,
      isIn,
    };
  }, [sortedPunches, gateName, plantName]);

  const punchDirection = useMemo((): 'in' | 'out' => {
    if (sortedPunches.length === 0) return 'in';
    const p = sortedPunches[sortedPunches.length - 1];
    const isIn = p.inOut?.toUpperCase() === 'I' || p.typeOfMovement?.toUpperCase() === 'I';
    return isIn ? 'out' : 'in';
  }, [sortedPunches]);

  const workedMinutes = useMemo(() => {
    if (!firstPunch) return 0;
    const [h, m] = firstPunch.time.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return 0;
    const punchInMs = new Date().setHours(h, m, 0, 0);
    return Math.max(0, Math.floor((Date.now() - punchInMs) / 60000));
  }, [firstPunch]);

  const shiftTotalMinutes = useMemo(() => {
    const [sh, sm] = shiftStart.split(':').map(Number);
    const [eh, em] = shiftEnd.split(':').map(Number);
    return Math.max(1, (eh * 60 + em) - (sh * 60 + sm));
  }, [shiftStart, shiftEnd]);

  const workedDisplay = `${Math.floor(workedMinutes / 60)}h ${workedMinutes % 60}m`;
  const progressPct   = Math.min(1, workedMinutes / shiftTotalMinutes);

  const areas: Area[] = useMemo(() => [
    { id: 1, name: `${gateName} · ${plantName}`,    iconName: 'location-outline', distance: 20,  inRange: true  },
    { id: 2, name: `${plantName} · Assembly floor`, iconName: 'business-outline', distance: 280, inRange: false },
    { id: 3, name: 'Main Entrance',                  iconName: 'home-outline',     distance: 650, inRange: false },
  ], [gateName, plantName]);

  const selectedArea = areas.find(a => a.id === selectedAreaId && a.inRange) ?? null;

  const handleRefreshGps = async () => {
    if (isLocatingGps) return;
    setIsLocatingGps(true);
    try {
      if (Platform.OS === 'web' && navigator?.geolocation) {
        await new Promise<void>((res, rej) =>
          navigator.geolocation.getCurrentPosition(
            pos => { setGpsAccuracy(Math.round(pos.coords.accuracy)); res(); },
            () => rej(),
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
          )
        );
      }
    } catch { /* ignore */ } finally {
      setIsLocatingGps(false);
    }
  };

  return {
    firstPunch,
    workedDisplay,
    progressPct,
    punchDirection,
    areas,
    selectedAreaId,
    selectedArea,
    setSelectedAreaId,
    gpsAccuracy,
    isLocatingGps,
    handleRefreshGps,
  };
}
