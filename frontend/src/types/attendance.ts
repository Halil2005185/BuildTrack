export interface AttendanceRecord {
  id: string;
  worker_name: string;
  day: string;                // YYYY-MM-DD
  check_in: string;
  check_out: string | null;   // null = still at work, or forgot to check out
}

export interface AttendanceDay {
  today: string;
  day: string;
  /** Today's QR code, or null when it is not made yet. */
  code: string | null;
  records: AttendanceRecord[];
}

/** What a scanned QR code opens. */
export interface ScannedCode {
  projectId: string;
  projectName: string;
  record: AttendanceRecord | null;
}
