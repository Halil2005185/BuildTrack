import { t } from '../../i18n';
import type { Stage } from '../../types/stage';
import { formatDate } from '../../utils/format';
import { progressLines } from './progressLines';

interface ProgressChartProps {
  stages: Stage[];
  siteFloors: number;
  startDate: string;
  endDate: string;
  today: string;
}

export function ProgressChart({ stages, siteFloors, startDate, endDate, today }: ProgressChartProps) {
  const lines = progressLines(stages, siteFloors, startDate, endDate, today);
  const x = (part: number) => 50 + part * 698;
  const y = (percent: number) => 160 - percent * 1.42;
  const points = (line: { x: number; y: number }[]) => line.map((point) => `${x(point.x).toFixed(1)},${y(point.y).toFixed(1)}`).join(' ');
  const key = 'inline-flex items-center gap-1.5';

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-end gap-3.5 text-xs whitespace-nowrap text-muted">
        <span className={key}><i className="inline-block h-0.5 w-4 bg-blue" />{t('Planned')}</span>
        <span className={key}><i className="inline-block h-0.5 w-4 bg-brand" />{t('Actual')}</span>
        <span className={key}><i className="inline-block h-3 w-0.5 bg-danger-strong" />{t('Today')}</span>
      </div>
      <div className="overflow-x-auto" dir="ltr">
        <svg className="block h-52 w-full min-w-[600px] overflow-visible max-sm:h-45" viewBox="0 0 760 190" role="img"
          aria-label={t('Planned {0}% by today, actual {1}%', Math.round(lines.planned.findLast((point) => point.x <= lines.today)?.y ?? 0), Math.round(lines.actual.at(-1)?.y ?? 0))}>
          {[0, 25, 50, 75, 100].map((value) => (
            <g key={value}>
              <line x1="50" x2="748" y1={y(value)} y2={y(value)} stroke="var(--color-line)" strokeWidth="1" />
              <text x="8" y={y(value) + 4} fill="var(--color-muted)" fontSize="12">{value}%</text>
            </g>
          ))}
          <line x1={x(lines.today)} x2={x(lines.today)} y1="18" y2="160" stroke="var(--color-danger-strong)" strokeWidth="1.5" />
          <polyline points={points(lines.planned)} fill="none" stroke="var(--color-blue)" strokeWidth="2.5" />
          <polyline points={points(lines.actual)} fill="none" stroke="var(--color-brand)" strokeWidth="2.5" />
          <text x="50" y="182" fill="var(--color-muted)" fontSize="12">{formatDate(startDate)}</text>
          <text x="748" y="182" fill="var(--color-muted)" fontSize="12" textAnchor="end">{formatDate(lines.end)}</text>
        </svg>
      </div>
    </div>
  );
}
