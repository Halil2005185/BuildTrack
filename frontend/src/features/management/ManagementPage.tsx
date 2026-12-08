import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/format';
import { getErrorMessage } from '../../api/client';
import { useLayout } from '../../app/layoutContext';
import { useCanEdit, useCanRecordWork } from '../../hooks/useCanEdit';
import { useDeleteProject, useProject, useProjectHealth } from '../../hooks/useProjects';
import { useStages } from '../../hooks/useStages';
import { Button } from '../../components/ui/Button';
import { MetricCard } from '../../components/ui/MetricCard';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { PageIntro } from '../../components/ui/PageIntro';
import { NoProjectState } from '../projects/NoProjectState';
import { ScheduleChart } from './ScheduleChart';
import { StageTable } from './StageTable';
import { BuildingTabs } from './BuildingTabs';
import { floorRange, siteSize } from '../../utils/floors';

export function ManagementPage() {
  const { projectId } = useParams();
  const { openCreateProject } = useLayout();
  if (!projectId) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="PROJECT MANAGEMENT" title="No project selected" /><NoProjectState onCreate={openCreateProject} /></div>;
  }
  return <ManagementContent key={projectId} projectId={projectId} />;
}

const badge = 'inline-flex items-center rounded-full px-2 py-1 text-[10px] leading-none font-bold';
const goodOrWarn = (ok: boolean) => (ok ? 'bg-success-light text-success' : 'bg-warning-light text-warning');

function ManagementContent({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const { openEditProject, goTo } = useLayout();
  const canEdit = useCanEdit();
  const canRecordWork = useCanRecordWork();
  const project = useProject(projectId);
  const stages = useStages(projectId);
  const health = useProjectHealth(projectId);
  const deleteProject = useDeleteProject();
  const [deleteError, setDeleteError] = useState('');
  // The stage clicked in the Schedule. `clickedAt` makes clicking the same stage again work too.
  const [selectedStage, setSelectedStage] = useState<{ stageId: string; clickedAt: number } | null>(null);
  // The tab from the URL: /projects/:projectId/management/:buildingId ('site' = site works).
  const { buildingId } = useParams();

  if (project.isPending || stages.isPending) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="PROJECT MANAGEMENT" title="Project management" /><LoadingState label="Loading stages…" /></div>;
  }
  if (project.isError || stages.isError) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow="PROJECT MANAGEMENT" title="Project management" />
        <ErrorState error={project.error ?? stages.error} onRetry={() => { void project.refetch(); void stages.refetch(); }} />
      </div>
    );
  }

  const activeProject = project.data;
  const { summary, buildings } = stages.data;
  // Which stages to show: the site works, or one building (the first one if none is picked).
  const isSite = buildingId === 'site';
  const building = isSite ? null : buildings.find((b) => b.id === buildingId) ?? buildings[0] ?? null;
  const tabStages = isSite
    ? stages.data.stages.filter((s) => s.is_site)
    : stages.data.stages.filter((s) => s.building_id === building?.id);

  function openTab(id: string) {
    navigate(`/projects/${projectId}/management/${id}`);
  }
  const forecast = health.data?.forecast;
  const progress = Math.round(summary.overallProgress);
  const spentPercent = summary.budget > 0 ? (summary.spent / summary.budget) * 100 : 0;

  function removeProject() {
    if (!window.confirm(`Delete project “${activeProject.name}” and all of its data? This cannot be undone.`)) return;
    setDeleteError('');
    deleteProject.mutate(activeProject.id, {
      onSuccess: () => navigate('/', { replace: true }),
      onError: (caught) => setDeleteError(getErrorMessage(caught)),
    });
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="PROJECT MANAGEMENT"
        title={activeProject.name}
        subtitle={`${activeProject.location || '—'} Client: ${activeProject.client || '—'} ${siteSize(activeProject)} ${formatDate(activeProject.start_date)} → ${formatDate(activeProject.end_date)}`}
        action={canEdit ? <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1"> <Button onClick={() => openEditProject(activeProject)}>Edit project</Button><Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={removeProject} disabled={deleteProject.isPending}>{deleteProject.isPending ? 'Deleting…' : 'Delete project'}</Button></div> : undefined}
      />
      {deleteError && <p className="m-0 text-xs text-danger" role="alert">{deleteError}</p>}
      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label="OVERALL PROGRESS" value={`${progress}%`} helper={`Planned by today: ${Math.round(summary.plannedProgress)}%`} progress={progress} />
        <MetricCard label="SPENT OF BUDGET" value={formatCurrency(summary.spent)} helper={`${Math.round(spentPercent)}% of ${formatCurrency(summary.budget)}`} progress={spentPercent} />
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">COST &amp; SCHEDULE INDEX</div>
          <div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast ? `${forecast.cpi.toFixed(2)} / ${forecast.spi.toFixed(2)}` : '—'}</div>
          <div className="mt-2 flex items-center gap-1 text-xs text-muted max-sm:flex-wrap"><span className={`${badge} ${goodOrWarn(!forecast || forecast.cpi >= 1)}`}>CPI</span><span className={`${badge} ${goodOrWarn(!forecast || forecast.spi >= 1)}`}>SPI</span><span>{health.isError ? 'Could not load forecast' : '1.00 = on plan'}</span></div>
        </article>
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">FORECAST FINISH</div>
          <div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast ? formatDate(forecast.forecastFinish, { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}</div>
          <p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug">{forecast && <><span className={`${badge} ${goodOrWarn(forecast.slipDays <= 7)}`}>{forecast.slipDays > 0 ? `${forecast.slipDays} days late` : 'On time'}</span> Forecast cost {formatCurrency(forecast.forecastCost)}</>}</p>
        </article>
      </div>
      <BuildingTabs buildings={buildings} stages={stages.data.stages} selectedId={isSite ? 'site' : building?.id ?? ''} onSelect={openTab} onManage={() => goTo('buildings', activeProject.id)} canEdit={canEdit} />
      {(isSite || building) && (
        <>
          <Panel
            title={building ? `${building.name} · stages` : 'Site works'}
            description={building
              ? `${floorRange(building)}. This building has its own stages and dates. Open a stage's floors and tick each finished floor; use “Add cost” to record money spent and “Add stage” for extra work.`
              : 'Work for the whole site, like roads, fences or landscaping. Each one has a single “finished” checkbox.'}
          >
            <StageTable key={building?.id ?? 'site'} projectId={activeProject.id} stages={tabStages} building={building} canEdit={canEdit} canRecordWork={canRecordWork} projectStart={activeProject.start_date} projectEnd={activeProject.end_date} selectedStage={selectedStage} />
          </Panel>
          <Panel title="Schedule" action={<div className="flex items-center gap-3.5 whitespace-nowrap text-xs text-muted max-sm:gap-2 max-sm:text-[10px]"><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-blue bg-blue-light" />Planned span</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-brand bg-brand" />Completed share</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 border-0 border-l-2 border-solid border-l-[var(--color-danger-strong)] bg-transparent" />Today</span></div>}>
            <ScheduleChart project={activeProject} stages={tabStages} onSelectStage={(stageId) => setSelectedStage({ stageId, clickedAt: Date.now() })} />
          </Panel>
        </>
      )}
    </div>
  );
}
