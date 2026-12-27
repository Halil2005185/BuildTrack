import { t } from '../../i18n';
import type { AttendanceRecord } from '../../types/attendance';
import { clock, duration } from './times';

// The newest scan in big letters, so whoever stands at the entrance can check that it is really this person.
export function LastScan({ records }: { records: AttendanceRecord[] }) {
  const scans = records.filter((record) => !record.by_hand).flatMap((record) => [
    { key: `${record.id}-in`, record, time: record.check_in, text: t('checked in at {0}'), delay: record.late_minutes ? t('{0} late', duration(record.late_minutes)) : '' },
    ...(record.check_out ? [{ key: `${record.id}-out`, record, time: record.check_out, text: t('checked out at {0}'), delay: record.early_minutes ? t('{0} early', duration(record.early_minutes)) : '' }] : []),
  ]);
  const last = scans.sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
  return (
    <section aria-live="polite" aria-label={t('Last scan')} className="rounded-md border border-primary bg-primary px-5 py-4 text-white">
      {last ? (
        <div key={last.key} className="new-scan">
          <p className="m-0 text-3xl font-bold tracking-[-.02em] break-words max-sm:text-2xl">{last.record.worker_name}</p>
          <p className="mt-1 mb-0 text-base text-white/85">{t(last.text, clock(last.time, last.record.time_zone))}{' '}{last.delay && <strong className="ms-2 rounded-md bg-brand px-2 py-0.5 text-white">{last.delay}</strong>}</p>
        </div>
      ) : (
        <p className="m-0 text-base text-white/85">{t('The name of each worker appears here when they scan.')}</p>
      )}
    </section>
  );
}
