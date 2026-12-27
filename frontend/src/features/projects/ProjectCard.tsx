import { t } from '../../i18n';
import { siteSize } from '../../utils/floors';
import { formatCurrency, formatDate } from '../../utils/format';
import type { ProjectCard as ProjectCardData } from '../../types/dashboard';
import { Button } from '../../components/ui/Button';

interface ProjectCardProps {
  project: ProjectCardData;
  onManage: () => void;
  onEstimate: () => void;
}

const healthLabels: Record<ProjectCardData['status'], { label: string; classes: string }> = {
  HEALTHY: { label: t('Healthy'), classes: 'bg-success-light text-success' },
  WATCH: { label: t('At risk'), classes: 'bg-warning-light text-warning' },
  NEEDS_ATTENTION: { label: t('Needs attention'), classes: 'bg-danger-light text-danger' },
};

export function ProjectCard({ project, onManage, onEstimate }: ProjectCardProps) {
  const health = healthLabels[project.status];
  const progress = Math.round(project.progress);

  return (
    <article className="min-w-0 rounded-md border border-line bg-surface p-4 max-sm:p-3.5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="mt-px mb-0 text-base font-bold">{project.name}</h3>
        <span className={`inline-flex items-center rounded-full px-2 py-1 text-[10px] leading-none font-bold ${health.classes}`}>{health.label}</span>
      </div>
      <p className="mt-1 mb-4 text-xs text-muted">{project.location || '—'} <span className="px-1">·</span> {siteSize(project)}</p>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('PROGRESS')}</span>
        <span className="font-mono text-xs tabular-nums">{progress}% <span className="text-muted">{t('/ plan')}{' '}{Math.round(project.plannedProgress)}%</span></span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${progress}%` }} /></div>
      <div className="grid grid-cols-2 gap-x-4.5 gap-y-3 pt-3.5 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&_strong]:text-xs [&_strong]:font-medium">
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('BUDGET')}</span><strong>{formatCurrency(project.budget)}</strong></div>
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('SPENT')}</span><strong>{formatCurrency(project.spent)}</strong></div>
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('FORECAST COST')}</span><strong>{formatCurrency(project.forecastCost)}</strong></div>
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('FORECAST FINISH')}</span><strong className="font-mono text-xs tabular-nums">{formatDate(project.forecastFinish, { day: '2-digit', month: 'short', year: 'numeric' })}</strong></div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" onClick={onManage}>{t('Manage')}</Button>
        <Button size="sm" onClick={onEstimate}>{t('Estimation')}</Button>
      </div>
    </article>
  );
}
