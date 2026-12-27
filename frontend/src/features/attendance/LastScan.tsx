import type { AttendanceRecord } from '../../types/attendance';
import { clock, duration } from './times';

// The newest scan in big letters, so whoever stands at the entrance can check that it is really this person.
export function LastScan({ records }: { records: AttendanceRecord[] }) {
  const scans = records.filter((record) => !record.by_hand).flatMap((record) => [
    { key: `${record.id}-in`, record, time: record.check_in, text: 'checked in', delay: record.late_minutes ? `${duration(record.late_minutes)} late` : '' },
    ...(record.check_out ? [{ key: `${record.id}-out`, record, time: record.check_out, text: 'checked out', delay: record.early_minutes ? `${duration(record.early_minutes)} early` : '' }] : []),
  ]);
  const last = scans.sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
  return (
    <section aria-live="polite" aria-label="Last scan" className="rounded-md border border-primary bg-primary px-5 py-4 text-white">
      {last ? (
        <div key={last.key} className="new-scan">
          <p className="m-0 text-3xl font-bold tracking-[-.02em] break-words max-sm:text-2xl">{last.record.worker_name}</p>
          <p className="mt-1 mb-0 text-base text-white/85">{last.text} at {clock(last.time, last.record.time_zone)}{' '}{last.delay && <strong className="ml-2 rounded-md bg-brand px-2 py-0.5 text-white">{last.delay}</strong>}</p>
        </div>
      ) : (
        <p className="m-0 text-base text-white/85">The name of each worker appears here when they scan.</p>
      )}
    </section>
  );
}
