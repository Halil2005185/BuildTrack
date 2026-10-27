import { formatCurrency, formatDate, projectBudgetMetrics, projectProgress, projectSpent, projectStages } from '../../domain/calculations';
import { useConstructionApp } from '../../hooks/useConstructionApp';
import type { Project } from '../../types/project';
import { Button } from '../../components/ui/Button';
import { MetricCard } from '../../components/ui/MetricCard';
import { Panel } from '../../components/ui/Panel';
import { PageIntro } from '../overview/OverviewPage';
import { NoProjectState } from '../projects/NoProjectState';
import { ScheduleChart } from './ScheduleChart';
import { StageTable } from './StageTable';

interface ManagementPageProps {
  project?: Project;
  onEditProject: () => void;
  onDeleteProject: () => void;
  onCreateProject: () => void;
}

export function ManagementPage({ project, onEditProject, onDeleteProject, onCreateProject }: ManagementPageProps) {
  const { snapshot } = useConstructionApp();
  if (!project) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="PROJECT MANAGEMENT" title="No project selected" /><NoProjectState onCreate={onCreateProject} /></div>;
  }

  const stages = projectStages(project.id, snapshot.stages);
  const metrics = projectBudgetMetrics(project, snapshot);
  const progress = projectProgress(project, snapshot.stages);
  const spent = projectSpent(project.id, snapshot.stages);

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="PROJECT MANAGEMENT"
        title={project.name}
        subtitle={`${project.location || '—'} Client: ${project.client || '—'} ${project.floorCount} floors ${formatDate(project.startDate)} → ${formatDate(project.plannedFinishDate)}`}
        action={<div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1"> <Button onClick={onEditProject}>Edit project</Button><Button onClick={onDeleteProject}>Delete project</Button></div>}
      />
      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label="OVERALL PROGRESS" value={`${progress}%`} helper={`Planned by today: ${metrics.plan}%`} progress={progress} />
        <MetricCard label="SPENT OF BUDGET" value={formatCurrency(spent)} helper={`${metrics.budget > 0 ? Math.round((spent / metrics.budget) * 100) : 0}% of ${formatCurrency(metrics.budget)}`} progress={metrics.budget > 0 ? (spent / metrics.budget) * 100 : 0} />
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">COST &amp; SCHEDULE INDEX</div>
          <div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{metrics.cpi.toFixed(2)} / {metrics.spi.toFixed(2)}</div>
          <div className="mt-2 flex items-center gap-1 text-xs text-muted max-sm:flex-wrap"><span className="inline-flex items-center rounded-full bg-success-light px-2 py-1 text-[10px] leading-none font-bold text-success">CPI</span><span className="inline-flex items-center rounded-full bg-success-light px-2 py-1 text-[10px] leading-none font-bold text-success">SPI</span><span>{metrics.spi.toFixed(2)} = on plan</span></div>
        </article>
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">FORECAST FINISH</div>
          <div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{formatDate(project.forecastFinishDate ?? project.plannedFinishDate, { day: '2-digit', month: 'short', year: '2-digit' })}</div>
          <p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug"><span className="inline-flex items-center rounded-full bg-success-light px-2 py-1 text-[10px] leading-none font-bold text-success">On time</span> Forecast cost {formatCurrency(metrics.forecastCost)}</p>
        </article>
      </div>
      <Panel
        title="Stages"
        description={`${project.floorCount} floors. Open a stage's floors and tick each finished floor; progress updates automatically. Use “Add cost” to record money spent.`}
      >
        <StageTable project={project} stages={stages} />
      </Panel>
      <Panel title="Schedule" action={<div className="flex items-center gap-3.5 whitespace-nowrap text-xs text-muted max-sm:gap-2 max-sm:text-[10px]"><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-blue bg-blue-light" />Planned span</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-brand bg-brand" />Completed share</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 border-0 border-l-2 border-solid border-l-[var(--color-danger-strong)] bg-transparent" />Today</span></div>}>
        <ScheduleChart project={project} stages={stages} />
      </Panel>
    </div>
  );
}
