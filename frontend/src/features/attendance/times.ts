import { t } from '../../i18n';
import type { AttendanceRecord } from '../../types/attendance';

/** "08:05" on the clock of the site, also when this browser is in another country. */
export function clock(time: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(time));
}

/** "8 h 25 min" of work without the breaks, or null while the last check-out is missing. */
export function workedTime(record: AttendanceRecord): string | null {
  if (!record.check_out) return null;
  return t('{0} h {1} min', Math.floor(record.minutes / 60), String(record.minutes % 60).padStart(2, '0'));
}

/** "08:00–12:00, 13:00–17:00" for who left and came back, or an empty text. */
export function breaks(record: AttendanceRecord): string {
  if (record.periods.length < 2) return '';
  return record.periods.map((period) => `${clock(period.check_in, record.time_zone)}–${period.check_out ? clock(period.check_out, record.time_zone) : '…'}`).join(', ');
}

/** 75 → "1 h 15 min" */
export function duration(minutes: number): string {
  if (minutes < 60) return t('{0} min', minutes);
  return minutes % 60 ? t('{0} h {1} min', Math.floor(minutes / 60), minutes % 60) : t('{0} h', minutes / 60);
}

/** "15 min late, left 1 h early", or an empty text. */
export function delays(record: AttendanceRecord): string {
  return [
    record.late_minutes > 0 && t('{0} late', duration(record.late_minutes)),
    record.early_minutes > 0 && t('left {0} early', duration(record.early_minutes)),
  ].filter(Boolean).join(', ');
}

export const tableClass = 'w-full border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-1.5 [&_td]:py-2.5 [&_th]:border-b [&_th]:border-line [&_th]:px-1.5 [&_th]:py-2 [&_th]:text-start [&_th]:text-[10px] [&_th]:tracking-[.08em] [&_th]:text-muted';
