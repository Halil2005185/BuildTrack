import { projectLine } from '../../utils/project';
import { plural, t } from '../../i18n';
import { getAtWork } from '../../api/attendance';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, Pencil } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/format';
import { getErrorMessage } from '../../api/client';
import { useLayout } from '../../app/layoutContext';
import { useCanEdit } from '../../hooks/useCanEdit';
import { useArchiveProject, useProject, useProjectHealth } from '../../hooks/useProjects';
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
import { buildingProgress, floorRange } from '../../utils/floors';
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
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow={t('PROJECT MANAGEMENT')} title={t('No project selected')} /><NoProjectState onCreate={openCreateProject} /></div>;
  }
  return <ManagementContent key={`${projectId}/${buildingId ?? ''}`} projectId={projectId} buildingId={buildingId} />;
}

const badge = 'inline-flex items-center rounded-full px-2 py-1 text-[10px] leading-none font-bold';
const goodOrWarn = (ok: boolean) => (ok ? 'bg-success-light text-success' : 'bg-warning-light text-warning');

function ManagementContent({ projectId, buildingId }: { projectId: string; buildingId?: string }) {
  const project = useProject(projectId);
  const stages = useStages(projectId);

  if (project.isPending || stages.isPending) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow={t('PROJECT MANAGEMENT')} title={t('Project management')} /><LoadingState label={t('Loading stages…')} /></div>;
  }
  if (project.isError || stages.isError) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow={t('PROJECT MANAGEMENT')} title={t('Project management')} />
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
  const archiveProject = useArchiveProject();
  const [deleteError, setDeleteError] = useState('');

  const forecast = health.data?.forecast;
  const progress = Math.round(summary.overallProgress);
  const spentPercent = summary.budget > 0 ? (summary.spent / summary.budget) * 100 : 0;

  async function removeProject() {
    setDeleteError('');
    const atWork = await getAtWork(project.id).catch(() => 0);
    const question = t('Archive the project “{0}”? Nothing is deleted. You can bring it back from “All projects”.', project.name);
    const warning = atWork === 0 ? '' : `\n\n${plural(atWork, '1 employee is still at work here. They can still check out with the QR code, but nobody can check in.', '{0} employees are still at work here. They can still check out with the QR code, but nobody can check in.')}`;
    if (!window.confirm(question + warning)) return;
    archiveProject.mutate(project.id, {
      onSuccess: () => navigate('/', { replace: true }),
      onError: (caught) => setDeleteError(getErrorMessage(caught)),
    });
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow={t('PROJECT MANAGEMENT')}
        title={project.name}
        subtitle={projectLine(project)}
        action={canEdit ? <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1"> <Button onClick={() => openEditProject(project)}>{t('Edit project')}</Button><Button variant="danger" icon={<Archive size={16} aria-hidden />} onClick={() => void removeProject()} disabled={archiveProject.isPending}>{archiveProject.isPending ? t('Archiving…') : t('Archive project')}</Button></div> : undefined}
      />
      {deleteError && <p className="m-0 text-xs text-danger" role="alert">{deleteError}</p>}
      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label={t('OVERALL PROGRESS')} value={`${progress}%`} helper={t('Planned by today: {0}%', Math.round(summary.plannedProgress))} progress={progress} />
        <MetricCard label={t('SPENT OF BUDGET')} value={formatCurrency(summary.spent)} helper={t('{0}% of {1}', Math.round(spentPercent), formatCurrency(summary.budget))} progress={spentPercent} />
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('COST & SCHEDULE INDEX')}</div>
          <div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast ? `${forecast.cpi?.toFixed(2) ?? '—'} / ${forecast.spi.toFixed(2)}` : '—'}</div>
          <div className="mt-2 flex items-center gap-1 text-xs text-muted max-sm:flex-wrap"><span className={`${badge} ${goodOrWarn(!forecast || forecast.cpi === null || forecast.cpi >= 1)}`}>CPI</span><span className={`${badge} ${goodOrWarn(!forecast || forecast.spi >= 1)}`}>SPI</span><span>{health.isError ? t('Could not load forecast') : t('1.00 = on plan')}</span></div>
        </article>
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('FORECAST FINISH')}</div>
          <div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast?.forecastFinish ? formatDate(forecast.forecastFinish, { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}</div>
          <p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug">{forecast && (forecast.slipDays === null
            ? t('Shown when 10% is done. One floor says little about the whole project.')
            : <><span className={`${badge} ${goodOrWarn(forecast.slipDays <= 7)}`}>{forecast.slipDays > 0 ? t('{0} days late', forecast.slipDays) : t('On time')}</span>{' '}{forecast.forecastCost === null ? t('No cost estimate yet') : <>{t('Forecast cost')}{' '}{formatCurrency(forecast.forecastCost)}</>}</>)}</p>
        </article>
      </div>
      <Panel title={t('Buildings')} description={t('Each building has its own management: its own stages, dates, floors and schedule. Click a building to open it.')}>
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
  const [editing, setEditing] = useState(false);
  // The stage clicked in the Schedule. `clickedAt` makes clicking the same stage again work too.
  const [selectedStage, setSelectedStage] = useState<{ stageId: string; clickedAt: number } | null>(null);

  const backButton = (
    <Button icon={<ArrowLeft size={16} className="rtl:-scale-x-100" aria-hidden />} onClick={() => navigate(`/projects/${project.id}/management`)}>{t('All buildings')}</Button>
  );

  const isSite = buildingId === 'site';
  const building = buildings.find((b) => b.id === buildingId) ?? null;
  if (!isSite && !building) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow={t('BUILDING MANAGEMENT')} title={t('Building not found')} subtitle={t('This building was deleted or does not belong to this project.')} action={backButton} />
      </div>
    );
  }

  // Only this building's stages (or only the site stages).
  const myStages = isSite ? stages.filter((s) => s.is_site) : stages.filter((s) => s.building_id === buildingId);
  const finishedStages = myStages.filter((s) => s.progress === 100).length;
  const doneFloors = myStages.reduce((sum, s) => sum + s.doneFloors, 0);
  const totalFloors = myStages.reduce((sum, s) => sum + s.totalFloors, 0);
  const progress = buildingProgress(building?.id ?? null, myStages);
  const spent = myStages.reduce((sum, s) => sum + Number(s.spent), 0);
  const starts = myStages.map((s) => s.start_date).sort();
  const ends = myStages.map((s) => s.end_date).sort();

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow={building ? t('BUILDING MANAGEMENT · {0}', project.name) : t('SITE WORKS · {0}', project.name)}
        title={building ? building.name : t('Site works')}
        subtitle={building ? floorRange(building) : t('Work for the whole site, like roads, fences or landscaping.')}
        action={
          <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
            {backButton}
            {canEdit && building && <Button icon={<Pencil size={14} aria-hidden />} onClick={() => setEditing(true)}>{t('Rename / floors')}</Button>}
          </div>
        }
      />
      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label={t('PROGRESS')} value={`${progress}%`} helper={t('{0} of {1} floor ticks done', doneFloors, totalFloors)} progress={progress} />
        <MetricCard label={t('STAGES FINISHED')} value={t('{0} of {1}', finishedStages, myStages.length)} helper={t('Stages with every floor done')} />
        <MetricCard label={t('SPENT')} value={formatCurrency(spent)} helper={t('Costs recorded on these stages')} />
        <MetricCard
          label={t('DATES')}
          value={starts.length ? formatDate(starts[0], { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}
          helper={ends.length ? t('Until {0}', formatDate(ends[ends.length - 1])) : t('No stages yet')}
        />
      </div>
      <Panel
        title={t('Stages')}
        description={building
          ? t('These stages belong only to this building. Open a stage’s floors and tick each finished floor; use “Add cost” to record money spent and “Add stage” for extra work.')
          : t('Each site work has a single “finished” checkbox.')}
      >
        <StageTable projectId={project.id} stages={myStages} building={building} canEdit={canEdit} projectStart={project.start_date} projectEnd={project.end_date} selectedStage={selectedStage} />
      </Panel>
      <Panel title={t('Schedule')} action={<div className="flex items-center gap-3.5 whitespace-nowrap text-xs text-muted max-sm:gap-2 max-sm:text-[10px]"><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-blue bg-blue-light" />{t('Planned span')}</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-brand bg-brand" />{t('Completed share')}</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 border-0 border-s-2 border-solid border-s-[var(--color-danger-strong)] bg-transparent" />{t('Today')}</span></div>}>
        <ScheduleChart project={project} stages={myStages} onSelectStage={(stageId) => setSelectedStage({ stageId, clickedAt: Date.now() })} />
      </Panel>
      {editing && building && <EditBuildingDialog projectId={project.id} building={building} onClose={() => setEditing(false)} />}
    </div>
  );
}
