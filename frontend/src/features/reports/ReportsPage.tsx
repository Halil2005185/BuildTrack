import { siteSize } from '../../utils/floors';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FileDown } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { MetricCard } from '../../components/ui/MetricCard';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { getErrorMessage } from '../../api/client';
import { useLayout } from '../../app/layoutContext';
import { useCanWriteReports, useIsEmployee } from '../../hooks/useCanEdit';
import { useProject, useProjectHealth } from '../../hooks/useProjects';
import { useStages } from '../../hooks/useStages';
import { useAddPhotos, useCreateReport } from '../../hooks/useReports';
import { useAuthStore } from '../../store/authStore';
import { formatCurrency, formatDate, todayInput } from '../../utils/format';
import { NoProjectState } from '../projects/NoProjectState';
import { PageIntro } from '../../components/ui/PageIntro';
import { ProgressChart } from './ProgressChart';
import type { NewPhoto } from '../../types/report';
import { PhotoPicker } from './PhotoPicker';
import { ReportList } from './ReportList';
import { ReportTables } from './ReportTables';
import { SpendingByStage } from './SpendingByStage';

export function ReportsPage() {
  const { projectId } = useParams();
  const { openCreateProject } = useLayout();
  const isEmployee = useIsEmployee();
  if (!projectId) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="REPORTS" title="No project selected" /><NoProjectState onCreate={openCreateProject} /></div>;
  }
  return isEmployee ? <ReportsOnly key={projectId} projectId={projectId} /> : <ReportsContent key={projectId} projectId={projectId} />;
}

// For employees: the reports, without the project's costs and progress.
function ReportsOnly({ projectId }: { projectId: string }) {
  const project = useProject(projectId);
  if (project.isError) return <ErrorState error={project.error} onRetry={() => void project.refetch()} />;
  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow="REPORTS" title={project.data?.name ?? 'Reports'} subtitle={project.data?.location || undefined} />
      <ReportList projectId={projectId} />
    </div>
  );
}

const badge = 'inline-flex items-center rounded-full px-2 py-1 text-[10px] leading-none font-bold';
const goodOrWarn = (ok: boolean) => (ok ? 'bg-success-light text-success' : 'bg-warning-light text-warning');

function ReportsContent({ projectId }: { projectId: string }) {
  const user = useAuthStore((state) => state.user);
  const canWrite = useCanWriteReports();
  const project = useProject(projectId);
  const stages = useStages(projectId);
  const health = useProjectHealth(projectId);
  const createReport = useCreateReport(projectId);
  const addPhotos = useAddPhotos(projectId);
  const navigate = useNavigate();
  const [photos, setPhotos] = useState<NewPhoto[]>([]);
  const publishing = createReport.isPending || addPhotos.isPending;
  const today = todayInput(project.data?.time_zone);
  const [chosenDate, setDate] = useState('');
  const date = chosenDate || today;
  const [stageId, setStageId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');

  if (project.isPending || stages.isPending) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="REPORTS" title="Reports" /><LoadingState label="Loading reports…" /></div>;
  }
  if (project.isError || stages.isError) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow="REPORTS" title="Reports" />
        <ErrorState error={project.error ?? stages.error} onRetry={() => { void project.refetch(); void stages.refetch(); }} />
      </div>
    );
  }

  const activeProject = project.data;
  const stageList = stages.data.stages;
  const { summary } = stages.data;
  const forecast = health.data?.forecast;
  const progress = Math.round(summary.overallProgress);
  const spentPercent = summary.budget ? (summary.spent / summary.budget) * 100 : 0;

  async function publishReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      const report = await createReport.mutateAsync({ title: title.trim(), content: body.trim(), reportDate: date, stageId: stageId || null });
      setTitle('');
      setBody('');
      setPhotos([]);
      const failed = photos.length ? await addPhotos.mutateAsync({ reportId: report.id, photos }) : [];
      if (failed.length) setError(`The report is published, but ${failed.length === 1 ? '1 photo was' : `${failed.length} photos were`} not sent. Press “Add photos” on the report to send ${failed.length === 1 ? 'it' : 'them'} again.`);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow="REPORTS" title={activeProject.name} subtitle={`${activeProject.location || '—'} · Client: ${activeProject.client || '—'} · ${siteSize(activeProject)} · ${formatDate(activeProject.start_date)} → ${formatDate(activeProject.end_date)}`}
        action={<Button icon={<FileDown size={16} aria-hidden />} onClick={() => navigate(`/projects/${projectId}/reports/print`)}>PDF report</Button>} />

      {canWrite && (
        <Panel title="Write a report" description="Everyone who can open this project can read it." contentClassName="">
          <form onSubmit={publishReport} className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-3.5 max-[980px]:grid-cols-1">
              <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Date</span><input type="date" required max={today} value={date} onChange={(event) => setDate(event.target.value)} /></label>
              <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface-subtle [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Written by</span><input readOnly value={user?.name ?? ''} title="Reports are signed with your account name" /></label>
              <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_select]:h-10 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-line [&_select]:bg-surface [&_select]:px-3 [&_select]:text-sm [&_select]:font-normal [&_select]:text-primary"><span>Stage</span><select value={stageId} onChange={(event) => setStageId(event.target.value)}><option value="">General</option>{stageList.map((stage) => <option value={stage.id} key={stage.id}>{stage.fullName}</option>)}</select></label>
            </div>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Title</span><input required minLength={2} maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Floor 3 slab poured" /></label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_textarea]:min-h-24 [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-surface [&_textarea]:px-3 [&_textarea]:py-2.5 [&_textarea]:text-sm [&_textarea]:leading-normal [&_textarea]:font-normal [&_textarea]:text-primary [&_textarea::placeholder]:text-muted"><span>Report</span><textarea required maxLength={10000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Work done today, problems, materials delivered, next steps..." /></label>
            <PhotoPicker photos={photos} onChange={setPhotos} disabled={publishing} />
            <div className="flex items-center justify-end gap-3">{error && <span className="text-xs text-danger" role="alert">{error}</span>}<Button variant="primary" type="submit" disabled={publishing}>{addPhotos.isPending ? 'Sending the photos…' : createReport.isPending ? 'Publishing…' : 'Publish report'}</Button></div>
          </form>
        </Panel>
      )}

      <ReportList projectId={projectId} />

      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label="OVERALL PROGRESS" value={`${progress}%`} helper={`Planned by today: ${Math.round(summary.plannedProgress)}%`} progress={progress} />
        <MetricCard label="SPENT OF BUDGET" value={formatCurrency(summary.spent)} helper={`${Math.round(spentPercent)}% of ${formatCurrency(summary.budget)}`} progress={spentPercent} />
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3"><div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">COST &amp; SCHEDULE INDEX</div><div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast ? `${forecast.cpi.toFixed(2)} / ${forecast.spi.toFixed(2)}` : '—'}</div><p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug"><span className={`${badge} ${goodOrWarn(!forecast || forecast.cpi >= 1)}`}>CPI</span> <span className={`${badge} ${goodOrWarn(!forecast || forecast.spi >= 1)}`}>SPI</span> {health.isError ? 'Could not load forecast' : '1.00 = on plan'}</p></article>
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3"><div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">FORECAST FINISH</div><div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast ? formatDate(forecast.forecastFinish, { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}</div><p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug">{forecast && <><span className={`${badge} ${goodOrWarn(forecast.slipDays <= 7)}`}>{forecast.slipDays > 0 ? `${forecast.slipDays} days late` : 'On time'}</span> Forecast cost {formatCurrency(forecast.forecastCost)}</>}</p></article>
      </div>

      <Panel title="Planned vs actual progress">
        <ProgressChart stages={stageList} siteFloors={activeProject.floors} startDate={activeProject.start_date} endDate={activeProject.end_date} today={today} />
      </Panel>
      <ReportTables project={activeProject} forecast={forecast} stages={stageList} />
      <SpendingByStage stages={stageList} budget={summary.budget} />
    </div>
  );
}
