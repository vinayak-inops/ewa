// ─── Types ────────────────────────────────────────────────────────────────────

export type RawPunch = {
  _id: string;
  dateTime?: string;
  punchedTime: string;
  transactionTime: string;
  inOut: string;
  typeOfMovement: string;
  readerSerialNumber: string;
  matchedSiteCode?: string;
  siteCode?: string;
  status?: string;
  validated?: boolean;
  faceMatched?: boolean;
  punchDirection?: string;
  direction?: string;
  employeeID?: string;
  tenantCode?: string;
  organizationCode?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  geofenceValidated?: boolean;
  geofenceEnabled?: boolean;
  validationStage?: string;
  errorDescription?: string | null;
  punchPhotoPath?: string;
};

export type PunchEntry =
  | {
      type: 'in' | 'out' | 'punch'; time: string; area?: string; verified?: boolean;
      status?: string; error?: string;
    }
  | { type: 'pending';    time: string };

export type DayGroup = {
  key:     string;   // "2026-11-04"
  label:   string;   // "Today · Tue, 4 Nov" | "Tue, 4 Nov"
  total:   string;   // "3h 48m so far" | "8h 11m"
  isLive:  boolean;
  entries: PunchEntry[];
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function hhmm(iso: string) {
  if (!iso) return '--:--';
  try {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch { return '--:--'; }
}

export function isoDateKey(iso: string) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  } catch { return ''; }
}

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dayHeadLabel(key: string): { label: string; isToday: boolean } {
  const tk = todayKey();
  if (key === tk) {
    const d = new Date();
    return { label: `Today · ${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`, isToday: true };
  }
  const d = new Date(key + 'T00:00:00');
  return { label: `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`, isToday: false };
}

export function minsToDisplay(mins: number, live: boolean) {
  if (mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m${live ? ' so far' : ''}`;
}

export function getPunchType(p: RawPunch): 'in' | 'out' | 'punch' {
  const direction = p.inOut || p.typeOfMovement || p.punchDirection || p.direction || '';
  const normalized = direction.toUpperCase();
  if (['I', 'IN', 'PUNCH IN'].includes(normalized)) return 'in';
  if (['O', 'OUT', 'PUNCH OUT'].includes(normalized)) return 'out';
  return 'punch';
}

export function punchDateTime(p: RawPunch) {
  return p.dateTime || p.transactionTime || p.punchedTime || '';
}
