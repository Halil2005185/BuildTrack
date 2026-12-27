import { locale, t } from '../../i18n';
import { stageName } from '../../utils/stages';
import { useSlideOnReorder } from '../../hooks/useSlideOnReorder';
import { formatDate } from '../../utils/format';
import type { Project } from '../../types/project';
import type { Stage } from '../../types/stage';

interface ScheduleChartProps {
  project: Project;
  stages: Stage[];
  /** Called when the user clicks a stage row. */
  onSelectStage: (stageId: string) => void;
}

export function ScheduleChart({ project, stages, onSelectStage }: ScheduleChartProps) {
  // Rows slide to their new place when the stage order changes.
  const rememberRow = useSlideOnReorder(stages.map((s) => s.id).join(','));

  const start = new Date(`${project.start_date}T00:00:00`);
  const end = new Date(`${project.end_date}T00:00:00`);
  const range = Math.max(end.getTime() - start.getTime(), 1);
  const today = new Date().getTime();
  const todayPct = Math.max(0, Math.min(100, ((today - start.getTime()) / range) * 100));
  const months: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cursor <= end && months.length < 60) {
    months.push(new Date(cursor));
    cursor.setMonth(cursor.getMonth() + 2);
  }

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[880px] pt-1">
        <div className="grid grid-cols-[220px_minmax(0,1fr)]">
          <div className="min-h-6" />
          <div className="flex justify-between gap-2 overflow-hidden whitespace-nowrap text-[10px] text-muted">
            {months.map((month) => <span key={month.toISOString()}>{new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(month)}</span>)}
          </div>
        </div>
        {stages.map((stage) => {
          const stageStart = new Date(`${stage.start_date}T00:00:00`).getTime();
          const stageEnd = new Date(`${stage.end_date}T00:00:00`).getTime();
          const left = Math.max(0, ((stageStart - start.getTime()) / range) * 100);
          const width = Math.max(1.5, Math.min(100 - left, ((stageEnd - stageStart) / range) * 100));
          return (
            <div
              className="grid min-h-9 cursor-pointer grid-cols-[220px_minmax(0,1fr)] items-center rounded hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-blue"
              key={stage.id}
              ref={(row) => rememberRow(stage.id, row)}
              role="button"
              tabIndex={0}
              title={t('Go to {0} in the stages table', stageName(stage))}
              onClick={() => onSelectStage(stage.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectStage(stage.id);
                }
              }}
            >
              <div className="overflow-hidden px-1 text-ellipsis whitespace-nowrap text-xs text-primary">{stage.stage_order}. {stageName(stage)}</div>
              <div className="relative h-7">
                <div className="absolute inset-0 border-s border-chart-grid bg-[linear-gradient(to_right,var(--color-chart-grid)_1px,transparent_1px)] bg-repeat" style={{ backgroundSize: `${100 / Math.max(months.length, 1)}% 100%` }} />
                {today >= start.getTime() && today <= end.getTime() && <div className="absolute top-0 bottom-0 z-[1] w-px bg-danger-strong" style={{ insetInlineStart: `${todayPct}%` }} />}
                <div className="absolute top-1 h-5 overflow-hidden rounded border border-blue bg-blue-light" style={{ insetInlineStart: `${left}%`, width: `${width}%` }}><span className="block h-full bg-brand opacity-90" style={{ width: `${stage.progress}%` }} /></div>
                <span className="absolute top-1.5 whitespace-nowrap text-[10px] text-blue" style={{ insetInlineStart: `min(calc(${left + width}% + 5px), calc(100% - 34px))` }}>{stage.progress}%</span>
              </div>
            </div>
          );
        })}
        <div className="flex justify-between pt-2 ps-55 text-[10px] text-muted"><span>{formatDate(project.start_date)}</span><span>{formatDate(project.end_date)}</span></div>
      </div>
    </div>
  );
}
