import { t } from '../../i18n';
import type { AttendanceRecord } from '../../types/attendance';

/** "08:05" on the clock of the site, also when this browser is in another country. */
export function clock(time: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(time));
}

/** "8 h 25 min" between checking in and out, or null without a check-out. */
export function workedTime(record: AttendanceRecord): string | null {
  if (!record.check_out) return null;
  const minutes = Math.floor((Date.parse(record.check_out) - Date.parse(record.check_in)) / 60_000);
  return t('{0} h {1} min', Math.floor(minutes / 60), String(minutes % 60).padStart(2, '0'));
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
