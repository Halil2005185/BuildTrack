export interface AttendanceRecord {
  id: string;
  user_id: string | null;     // null if that account was deleted
  worker_name: string;
  day: string;                // YYYY-MM-DD
  check_in: string;
  check_out: string | null;   // null = still at work, or forgot to check out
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
  /** All employees who can come. */
  workers: { id: string; name: string }[];
  records: AttendanceRecord[];
}

export interface ByHandInput {
  day: string;
  workerIds: string[];
  checkIn: string;            // HH:MM
  checkOut: string | null;
}

/** What a scanned QR code opens. */
export interface ScannedCode {
  projectId: string;
  projectName: string;
  record: AttendanceRecord | null;
}
