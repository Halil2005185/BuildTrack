import type { AttendanceRecord } from '../../types/attendance';

/** "08:05" */
export function clock(time: string): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(time));
}

/** "8 h 25 min" between checking in and out, or null without a check-out. */
export function workedTime(record: AttendanceRecord): string | null {
  if (!record.check_out) return null;
  const minutes = Math.floor((Date.parse(record.check_out) - Date.parse(record.check_in)) / 60_000);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}
