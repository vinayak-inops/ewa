import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { getBffUserProfile } from '@/hooks/auth/bff-session';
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

type DayStatus = {
  date: string;
  isPresent?: boolean; isHoliday?: boolean; isWeekOff?: boolean; onLeave?: boolean;
  leaveType?: string | null; onHalfDayLeave?: boolean;
  firstHalfLeaveType?: string | null; secondHalfLeaveType?: string | null;
  hoursWorked?: number; extraHours?: number; shiftCode?: string | null;
  firstIn?: any; lastOut?: any;
};
const punchTime = (p: any): string => (p ? fmt(p.transactionTime || p.punchedTime || p.time || p.punchTime || '') : '');
const punchPlace = (p: any): string => p?.readerSerialNumber || p?.location || p?.siteName || '';

type FirstPunch = { time: string; location: string; isIn: boolean };
export type DayState = 'notStarted' | 'onShift' | 'completed' | 'holiday' | 'weekOff' | 'leave';

function fmt(iso: string) {
  if (!iso) return '--:--';
  if (/^\d{1,2}:\d{2}/.test(iso)) return iso.slice(0, 5).padStart(5, '0');
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch { return '--:--'; }
}

function todayISOKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type SiteAssignment = {
  siteCode: string;
  siteName?: string;
  latitude?: number | string;
  longitude?: number | string;
  coordinates?: [number | string, number | string];
  timeWindow?: { fromTime?: string; toTime?: string };
  geofence?: { enabled?: boolean; radiusMeters?: number };
};
type SiteMapping = {
  fromDate?: string; toDate?: string; isActive?: boolean;
  assignments?: SiteAssignment[];
};

const SITE_MAPPING_URL = () => `${getApiBaseUrl()}/api/query/employeeDetails/siteMapping`;

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

type Params = {
  employeeId?:       string;
  tenantCode?:       string;
  organizationCode?: string;
  shiftStart: string;
  shiftEnd:   string;
  gateName:   string;
  plantName:  string;
};

type UseFacePunchResult = {
  firstPunch:      FirstPunch | null;
  lastPunch:       { time: string; location: string } | null;
  dayState:        DayState;
  dayNote:         string;
  workedDisplay:   string;
  progressPct:     number;
  punchDirection:  'in' | 'out';
  areas:           Area[];
  selectedAreaId:  number;
  selectedArea:    Area | null;
  setSelectedAreaId: (id: number) => void;
  gpsAccuracy:     number | null;
  locationError:   string | null;
  currentCoords:   { latitude: number; longitude: number; accuracy: number } | null;
  isLocatingGps:   boolean;
  handleRefreshGps: () => Promise<void>;
  nearestName?:    string;
};

export function useFacePunch({ employeeId, tenantCode, organizationCode, shiftStart, shiftEnd, gateName, plantName }: Params): UseFacePunchResult {
  const [todayPunches,   setTodayPunches]   = useState<TodayPunch[]>([]);
  const [selectedAreaId, setSelectedAreaId] = useState(-1);
  const [mappings,       setMappings]       = useState<SiteMapping[]>([]);
  const [coords,         setCoords]         = useState<{ lat: number; lon: number } | null>(null);
  const [gpsAccuracy,    setGpsAccuracy]    = useState<number | null>(null);
  const [locationError,  setLocationError]  = useState<string | null>(null);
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

  // ── Today's day status (dayStatus API) ────────────────────────────────────
  const [dayStatus, setDayStatus] = useState<DayStatus | null>(null);
  const today = todayISOKey();
  useGetRequest<DayStatus[]>({
    url: 'dayStatus',
    method: 'POST',
    data: { employeeID: employeeId, fromDate: today, toDate: today },
    enabled: !!employeeId,
    onSuccess: (rows) => setDayStatus((Array.isArray(rows) ? rows : []).find(r => r?.date?.slice(0, 10) === today) ?? null),
    onError: () => setDayStatus(null),
  });

  const sortedPunches = useMemo(
    () => [...todayPunches].sort((a, b) =>
      new Date(a.transactionTime || a.punchedTime).getTime() -
      new Date(b.transactionTime || b.punchedTime).getTime()
    ),
    [todayPunches]
  );

  const firstPunch = useMemo((): FirstPunch | null => {
    if (dayStatus?.firstIn) {
      return { time: punchTime(dayStatus.firstIn), location: punchPlace(dayStatus.firstIn) || `${gateName} · ${plantName}`, isIn: true };
    }
    if (sortedPunches.length === 0) return null;
    const p = sortedPunches[0];
    const isIn = p.inOut?.toUpperCase() === 'I' || p.typeOfMovement?.toUpperCase() === 'I';
    return {
      time: fmt(p.transactionTime || p.punchedTime),
      location: p.readerSerialNumber || `${gateName} · ${plantName}`,
      isIn,
    };
  }, [dayStatus, sortedPunches, gateName, plantName]);

  const punchDirection = useMemo((): 'in' | 'out' => {
    if (sortedPunches.length === 0) return 'in';
    const p = sortedPunches[sortedPunches.length - 1];
    const isIn = p.inOut?.toUpperCase() === 'I' || p.typeOfMovement?.toUpperCase() === 'I';
    return isIn ? 'out' : 'in';
  }, [sortedPunches]);

  const lastPunch = useMemo(() => {
    const out = dayStatus?.lastOut;
    if (!out) return null;
    const t = punchTime(out);
    // A single punch can come back as both first-in and last-out.
    if (dayStatus?.firstIn && t === punchTime(dayStatus.firstIn)) return null;
    return { time: t, location: punchPlace(out) };
  }, [dayStatus]);

  const workedMinutes = useMemo(() => {
    if (typeof dayStatus?.hoursWorked === 'number' && dayStatus.hoursWorked > 0) return Math.round(dayStatus.hoursWorked * 60);
    if (lastPunch) return 0;
    if (!firstPunch) return 0;
    const [h, m] = firstPunch.time.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return 0;
    const punchInMs = new Date().setHours(h, m, 0, 0);
    return Math.max(0, Math.floor((Date.now() - punchInMs) / 60000));
  }, [dayStatus, firstPunch, lastPunch]);

  const shiftTotalMinutes = useMemo(() => {
    const [sh, sm] = shiftStart.split(':').map(Number);
    const [eh, em] = shiftEnd.split(':').map(Number);
    return Math.max(1, (eh * 60 + em) - (sh * 60 + sm));
  }, [shiftStart, shiftEnd]);

  const workedDisplay = `${Math.floor(workedMinutes / 60)}h ${workedMinutes % 60}m`;
  const progressPct   = Math.min(1, workedMinutes / shiftTotalMinutes);

  const dayState: DayState = dayStatus?.isHoliday ? 'holiday'
    : dayStatus?.isWeekOff ? 'weekOff'
    : dayStatus?.onLeave ? 'leave'
    : lastPunch ? 'completed'
    : firstPunch ? 'onShift' : 'notStarted';
  const dayNote = dayStatus?.onHalfDayLeave
    ? `Half-day leave${dayStatus.firstHalfLeaveType || dayStatus.secondHalfLeaveType ? ` (${dayStatus.firstHalfLeaveType || dayStatus.secondHalfLeaveType})` : ''}`
    : dayState === 'leave' && dayStatus?.leaveType ? `On leave (${dayStatus.leaveType})` : '';

  // ── Allotted sites (siteMapping API) ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profile = await getBffUserProfile();
        const tenant = tenantCode || profile?.tenantCode || '';
        const res = await authedFetch(SITE_MAPPING_URL(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            organizationCode: organizationCode || tenant,
            tenantCode: tenant,
            employeeID: employeeId || profile?.username || '',
          }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const json = await res.json();
        if (!cancelled) setMappings(json?.siteMappings ?? []);
      } catch {
        if (!cancelled) setMappings([]);
      }
    })();
    return () => { cancelled = true; };
  }, [employeeId, tenantCode, organizationCode]);

  const fetchPosition = useCallback(async () => {
    setIsLocatingGps(true);
    setLocationError(null);
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          throw new Error('Location is unavailable in this browser. Open the app over HTTPS and allow location access.');
        }
        await new Promise<void>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
              setGpsAccuracy(Math.round(pos.coords.accuracy));
              resolve();
            },
            (err) => reject(new Error(
              err.code === 1 ? 'Location permission is blocked. Allow location access in your browser settings, then refresh.'
                : err.code === 2 ? 'Current location is unavailable. Turn on device location services and try again.'
                  : 'Location request timed out. Try Refresh again.'
            )),
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
          ),
        );
      } else {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') throw new Error('Location permission is blocked. Allow location access in device settings, then refresh.');
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setCoords({ lat: loc.coords.latitude, lon: loc.coords.longitude });
        setGpsAccuracy(Math.round(loc.coords.accuracy ?? 0));
      }
    } catch (err) {
      setCoords(null);
      setGpsAccuracy(null);
      setLocationError(err instanceof Error ? err.message : 'Could not read current location. Try Refresh again.');
    } finally {
      setIsLocatingGps(false);
    }
  }, []);

  useEffect(() => { void fetchPosition(); }, [fetchPosition]);

  const areas: Area[] = useMemo(() => {
    const seen = new Set<string>();
    const list: Area[] = [];
    mappings
      // Show the assignments returned by the active site mapping. Dates are
      // retained by the API for audit/history and should not hide locations here.
      .filter((m) => m.isActive !== false)
      .forEach((m) => (m.assignments ?? []).forEach((a) => {
        const win = a.timeWindow?.fromTime && a.timeWindow?.toTime ? `${a.timeWindow.fromTime}–${a.timeWindow.toTime}` : '';
        const key = `${a.siteCode}|${win}`;
        if (seen.has(key)) return;
        seen.add(key);
        // Some API records include the Mongo-style [longitude, latitude]
        // coordinates array, so support it when the named fields are missing.
        const latitude = Number(a.latitude ?? a.coordinates?.[1]);
        const longitude = Number(a.longitude ?? a.coordinates?.[0]);
        const hasSiteCoords = Number.isFinite(latitude) && Number.isFinite(longitude);
        const distance = coords && hasSiteCoords
          ? Math.round(haversineMeters(coords.lat, coords.lon, latitude, longitude))
          : null;
        const radius = a.geofence?.enabled === false ? Infinity : a.geofence?.radiusMeters ?? 150;
        list.push({
          id: list.length,
          name: a.siteName || a.siteCode,
          subtitle: win,
          iconName: 'location-outline',
          distance,
          // Only unlock a site after GPS confirms the employee is inside its fence.
          inRange: distance != null && distance <= radius,
        });
      }));
    return list;
  }, [mappings, coords]);

  useEffect(() => {
    if (selectedAreaId >= 0 && areas.some((a) => a.id === selectedAreaId && a.inRange)) return;
    const presentArea = areas.find((area) => area.inRange);
    setSelectedAreaId(presentArea?.id ?? -1);
  }, [areas, selectedAreaId]);

  const selectedArea = areas.find(a => a.id === selectedAreaId && a.inRange) ?? null;
  const nearestName = [...areas].filter(a => a.distance != null && a.inRange).sort((x, y) => x.distance! - y.distance!)[0]?.name;

  const handleRefreshGps = async () => { if (!isLocatingGps) await fetchPosition(); };

  return {
    firstPunch,
    lastPunch,
    dayState,
    dayNote,
    workedDisplay,
    progressPct,
    punchDirection,
    areas,
    selectedAreaId,
    selectedArea,
    setSelectedAreaId,
    gpsAccuracy,
    locationError,
    currentCoords: coords ? { latitude: coords.lat, longitude: coords.lon, accuracy: gpsAccuracy ?? 0 } : null,
    isLocatingGps,
    handleRefreshGps,
    nearestName,
  };
}
