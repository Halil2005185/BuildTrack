import { formatCurrency, formatDate, plannedProgress, projectBudget, projectBudgetMetrics, projectHealth, projectProgress, projectSpent } from '../../domain/calculations';
import type { ApplicationSnapshot } from '../../types/application';
import type { Project } from '../../types/project';
import { Button } from '../../components/ui/Button';

interface ProjectCardProps {
  project: Project;
  snapshot: ApplicationSnapshot;
  onManage: () => void;
  onEstimate: () => void;
}

export function ProjectCard({ project, snapshot, onManage, onEstimate }: ProjectCardProps) {
  const estimate = snapshot.estimates.find((entry) => entry.projectId === project.id);
  const progress = projectProgress(project, snapshot.stages);
  const spent = projectSpent(project.id, snapshot.stages);
  const budget = projectBudget(estimate);
  const health = projectHealth(project, snapshot);
  const forecast = projectBudgetMetrics(project, snapshot);
  const healthClasses = health === 'Healthy'
    ? 'bg-success-light text-success'
    : health === 'At risk'
      ? 'bg-warning-light text-warning'
      : 'bg-danger-light text-danger';

  return (
    <article className="min-w-0 rounded-md border border-line bg-surface p-4 max-sm:p-3.5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="mt-px mb-0 text-base font-bold">{project.name}</h3>
        <span className={`inline-flex items-center rounded-full px-2 py-1 text-[10px] leading-none font-bold ${healthClasses}`}>{health}</span>
      </div>
      <p className="mt-1 mb-4 text-xs text-muted">{project.location || '—'} <span className="px-1">·</span> {project.floorCount}</p>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">PROGRESS</span>
        <span className="font-mono text-xs tabular-nums">{progress}% <span className="text-muted">/ plan {plannedProgress(project, snapshot.stages)}%</span></span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${progress}%` }} /></div>
      <div className="grid grid-cols-2 gap-x-4.5 gap-y-3 pt-3.5 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&_strong]:text-xs [&_strong]:font-medium">
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">BUDGET</span><strong>{formatCurrency(budget)}</strong></div>
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">SPENT</span><strong>{formatCurrency(spent)}</strong></div>
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">FORECAST COST</span><strong>{formatCurrency(forecast.forecastCost)}</strong></div>
        <div><span className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">FORECAST FINISH</span><strong className="font-mono text-xs tabular-nums">{formatDate(project.forecastFinishDate ?? project.plannedFinishDate, { day: '2-digit', month: 'short' })}</strong></div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" onClick={onManage}>Manage</Button>
        <Button size="sm" onClick={onEstimate}>Estimation</Button>
      </div>
    </article>
  );
}
