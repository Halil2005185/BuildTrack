import { t } from '../../i18n';

interface MetricCardProps {
  label: string;
  value: string;
  helper?: string;
  progress?: number;
  tone?: 'default' | 'green' | 'orange';
}

export function MetricCard({ label, value, helper, progress, tone = 'default' }: MetricCardProps) {
  const toneClass = tone === 'green' ? 'text-success' : tone === 'orange' ? 'text-brand' : 'text-primary';
  return (
    <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
      <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{label}</div>
      <div className={`mt-2 text-2xl leading-none font-bold tracking-[-.04em] max-sm:text-2xl ${toneClass}`}>{value}</div>
      {progress !== undefined && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track" aria-label={t('{0}% complete', progress)}>
          <div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(progress, 100))}%` }} />
        </div>
      )}
      {helper && <p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug">{helper}</p>}
    </article>
  );
}
