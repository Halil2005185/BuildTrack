import { t } from '../../i18n';
import type { Scan } from '../../types/attendance';
import { clock, duration } from './times';

// The newest scan in big letters, so whoever stands at the entrance can check that it is really this person.
export function LastScan({ scan }: { scan: Scan | null }) {
  const delay = !scan ? '' : scan.late_minutes ? t('{0} late', duration(scan.late_minutes)) : scan.early_minutes ? t('{0} early', duration(scan.early_minutes)) : '';
  return (
    <section aria-live="polite" aria-label={t('Last scan')} className="rounded-md border border-primary bg-primary px-5 py-4 text-white">
      {scan ? (
        <div key={`${scan.name}-${scan.time}`} className="new-scan">
          <p className="m-0 text-3xl font-bold tracking-[-.02em] break-words max-sm:text-2xl">{scan.name}</p>
          <p className="mt-1 mb-0 text-base text-white/85">{scan.action === 'in' ? t('checked in at {0}', clock(scan.time, scan.time_zone)) : t('checked out at {0}', clock(scan.time, scan.time_zone))}{' '}{delay && <strong className="ms-2 rounded-md bg-brand px-2 py-0.5 text-white">{delay}</strong>}</p>
        </div>
      ) : (
        <p className="m-0 text-base text-white/85">{t('The name of each worker appears here when they scan.')}</p>
      )}
    </section>
  );
}
