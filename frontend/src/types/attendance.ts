export interface AttendanceRecord {
  id: string;
  user_id: string | null;     // null if that account was deleted
  worker_name: string;
  day: string;                // YYYY-MM-DD
  check_in: string;           // the first of the day
  check_out: string | null;   // the last of the day; null = still at work, or forgot to check out
  /** Who left and came back has more than one. */
  periods: { check_in: string; check_out: string | null }[];
  minutes: number;            // of all periods with a check-out
  at_work: boolean;           // now; false when the check-out was forgotten
  by_hand: boolean;           // written by the engineer, not scanned
  time_zone: string;          // of the project
  late_minutes: number;
  early_minutes: number;
}

export interface AttendanceDay {
  today: string;              // at the site
  timeZone: string;
  day: string;
  /** Today's QR code, or null when it is not made yet. */
  code: string | null;
  /** "08:00", or null when the work hours are not set. */
  workStart: string | null;
  workEnd: string | null;
  /** One page: who came, then the employees of the project who did not. */
  rows: AttendanceRow[];
  total: number;              // who match the search and the filter
  choosable: number;          // of them, who still have an account
  /** The numbers of the whole day. */
  counts: { all: number; came: number; late: number };
  /** The newest scan of today. */
  lastScan: Scan | null;
}

export interface Scan {
  action: 'in' | 'out';
  time: string;
  name: string;
  time_zone: string;
  late_minutes: number;
  early_minutes: number;
}

export interface AttendanceRow {
  userId: string | null;      // null if that account was deleted
  name: string;
  record: AttendanceRecord | null;   // null = did not come
}

export interface ByHandInput {
  day: string;
  workerIds: string[];
  periods: { checkIn: string; checkOut: string | null }[];   // HH:MM
}

/** What a scanned QR code opens. */
export interface ScannedCode {
  projectId: string;
  projectName: string;
  record: AttendanceRecord | null;
}
