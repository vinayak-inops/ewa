export type DayStatus = 'absent' | 'noout' | 'off' | 'half' | 'present' | 'leave' | 'holiday' | 'nodata';

export type DayRecord = {
  /** Attendance code from the API, e.g. PP, AA, WW, or "AA · CL". */
  code?: string;
  status: DayStatus;
  /** 24-hour "HH:MM" */
  in?: string;
  out?: string;
  /** Minutes worked, first punch → last punch (when known). */
  hours?: number;
};

export type Employee = { name: string; id: string; team: string };
export type Shift = { start: string; hours: number };

export type Punch = {
  type: 'in' | 'out'; time: string | null; reader?: string; synced?: string;
  /** From the API: punch _id, raw punchedTime and typeOfMovement (needed to file a correction). */
  id?: string; punchedTime?: string; typeOfMovement?: string;
};
/** One day from the `details` API: status, every punch, first in / last out. */
export type DayDetail = { status: DayStatus; /** attendanceID from the API (PP, AA, HH, WW…), plus leave code if any */ code?: string; punches: Punch[]; in?: string; out?: string };
