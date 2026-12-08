import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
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
import { EditBuildingDialog } from '../buildings/BuildingsPage';
import { ScheduleChart } from './ScheduleChart';
import { StageTable } from './StageTable';
import { BuildingCards } from './BuildingCards';
import { buildingProgress, floorRange, siteSize } from '../../utils/floors';
import type { Project } from '../../types/project';
import type { Building, Stage } from '../../types/stage';

// Project management has two pages:
//   /projects/:projectId/management              -> the whole site: totals and one card per building
//   /projects/:projectId/management/:buildingId  -> one building alone: its own stages, floors and schedule
//                                                   ('site' = the site works)
export function ManagementPage() {
  const { projectId, buildingId } = useParams();
  const { openCreateProject } = useLayout();
  if (!projectId) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="PROJECT MANAGEMENT" title="No project selected" /><NoProjectState onCreate={openCreateProject} /></div>;
  }
  return <ManagementContent key={`${projectId}/${buildingId ?? ''}`} projectId={projectId} buildingId={buildingId} />;
}

const badge = 'inline-flex items-center rounded-full px-2 py-1 text-[10px] leading-none font-bold';
const goodOrWarn = (ok: boolean) => (ok ? 'bg-success-light text-success' : 'bg-warning-light text-warning');

function ManagementContent({ projectId, buildingId }: { projectId: string; buildingId?: string }) {
  const project = useProject(projectId);
  const stages = useStages(projectId);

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

  if (!buildingId) {
    return <SiteOverview project={project.data} buildings={stages.data.buildings} stages={stages.data.stages} summary={stages.data.summary} />;
  }
  return <BuildingManagement project={project.data} buildingId={buildingId} buildings={stages.data.buildings} stages={stages.data.stages} />;
}

// ---------- The whole site: totals and a card for each building ----------

interface SiteOverviewProps {
  project: Project;
  buildings: Building[];
  stages: Stage[];
  summary: { overallProgress: number; plannedProgress: number; spent: number; budget: number };
}

function SiteOverview({ project, buildings, stages, summary }: SiteOverviewProps) {
  const navigate = useNavigate();
  const { openEditProject, goTo } = useLayout();
  const canEdit = useCanEdit();
  const health = useProjectHealth(project.id);
  const deleteProject = useDeleteProject();
  const [deleteError, setDeleteError] = useState('');

  const forecast = health.data?.forecast;
  const progress = Math.round(summary.overallProgress);
  const spentPercent = summary.budget > 0 ? (summary.spent / summary.budget) * 100 : 0;

  function removeProject() {
    if (!window.confirm(`Delete project “${project.name}” and all of its data? This cannot be undone.`)) return;
    setDeleteError('');
    deleteProject.mutate(project.id, {
      onSuccess: () => navigate('/', { replace: true }),
      onError: (caught) => setDeleteError(getErrorMessage(caught)),
    });
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="PROJECT MANAGEMENT"
        title={project.name}
        subtitle={`${project.location || '—'} Client: ${project.client || '—'} ${siteSize(project)} ${formatDate(project.start_date)} → ${formatDate(project.end_date)}`}
        action={canEdit ? <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1"> <Button onClick={() => openEditProject(project)}>Edit project</Button><Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={removeProject} disabled={deleteProject.isPending}>{deleteProject.isPending ? 'Deleting…' : 'Delete project'}</Button></div> : undefined}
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
      <Panel title="Buildings" description="Each building has its own management: its own stages, dates, floors and schedule. Click a building to open it.">
        <BuildingCards
          buildings={buildings}
          stages={stages}
          onOpen={(id) => navigate(`/projects/${project.id}/management/${id}`)}
          onManage={() => goTo('buildings', project.id)}
          canEdit={canEdit}
        />
      </Panel>
    </div>
  );
}

// ---------- One building alone (or the site works) ----------

interface BuildingManagementProps {
  project: Project;
  buildingId: string;
  buildings: Building[];
  stages: Stage[];
}

function BuildingManagement({ project, buildingId, buildings, stages }: BuildingManagementProps) {
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const canRecordWork = useCanRecordWork();
  const [editing, setEditing] = useState(false);
  // The stage clicked in the Schedule. `clickedAt` makes clicking the same stage again work too.
  const [selectedStage, setSelectedStage] = useState<{ stageId: string; clickedAt: number } | null>(null);

  const backButton = (
    <Button icon={<ArrowLeft size={16} aria-hidden />} onClick={() => navigate(`/projects/${project.id}/management`)}>All buildings</Button>
  );

  const isSite = buildingId === 'site';
  const building = buildings.find((b) => b.id === buildingId) ?? null;
  if (!isSite && !building) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow="BUILDING MANAGEMENT" title="Building not found" subtitle="This building was deleted or does not belong to this project." action={backButton} />
      </div>
    );
  }

  // Only this building's stages (or only the site stages).
  const myStages = isSite ? stages.filter((s) => s.is_site) : stages.filter((s) => s.building_id === buildingId);
  const finishedStages = myStages.filter((s) => s.progress === 100).length;
  const doneFloors = myStages.reduce((sum, s) => sum + s.doneFloors, 0);
  const totalFloors = myStages.reduce((sum, s) => sum + s.totalFloors, 0);
  const progress = building ? buildingProgress(building.id, myStages) : totalFloors ? Math.round((doneFloors / totalFloors) * 100) : 0;
  const spent = myStages.reduce((sum, s) => sum + Number(s.spent), 0);
  const starts = myStages.map((s) => s.start_date).sort();
  const ends = myStages.map((s) => s.end_date).sort();

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow={building ? `BUILDING MANAGEMENT · ${project.name}` : `SITE WORKS · ${project.name}`}
        title={building ? building.name : 'Site works'}
        subtitle={building ? floorRange(building) : 'Work for the whole site, like roads, fences or landscaping.'}
        action={
          <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
            {backButton}
            {canEdit && building && <Button icon={<Pencil size={14} aria-hidden />} onClick={() => setEditing(true)}>Rename / floors</Button>}
          </div>
        }
      />
      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label="PROGRESS" value={`${progress}%`} helper={`${doneFloors} of ${totalFloors} floor ticks done`} progress={progress} />
        <MetricCard label="STAGES FINISHED" value={`${finishedStages} / ${myStages.length}`} helper="Stages with every floor done" />
        <MetricCard label="SPENT" value={formatCurrency(spent)} helper="Costs recorded on these stages" />
        <MetricCard
          label="DATES"
          value={starts.length ? formatDate(starts[0], { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}
          helper={ends.length ? `Until ${formatDate(ends[ends.length - 1])}` : 'No stages yet'}
        />
      </div>
      <Panel
        title="Stages"
        description={building
          ? 'These stages belong only to this building. Open a stage’s floors and tick each finished floor; use “Add cost” to record money spent and “Add stage” for extra work.'
          : 'Each site work has a single “finished” checkbox.'}
      >
        <StageTable projectId={project.id} stages={myStages} building={building} canEdit={canEdit} canRecordWork={canRecordWork} projectStart={project.start_date} projectEnd={project.end_date} selectedStage={selectedStage} />
      </Panel>
      <Panel title="Schedule" action={<div className="flex items-center gap-3.5 whitespace-nowrap text-xs text-muted max-sm:gap-2 max-sm:text-[10px]"><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-blue bg-blue-light" />Planned span</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-brand bg-brand" />Completed share</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 border-0 border-l-2 border-solid border-l-[var(--color-danger-strong)] bg-transparent" />Today</span></div>}>
        <ScheduleChart project={project} stages={myStages} onSelectStage={(stageId) => setSelectedStage({ stageId, clickedAt: Date.now() })} />
      </Panel>
      {editing && building && <EditBuildingDialog projectId={project.id} building={building} onClose={() => setEditing(false)} />}
    </div>
  );
}
