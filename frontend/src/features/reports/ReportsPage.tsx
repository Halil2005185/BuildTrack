import { siteSize } from '../../utils/floors';
import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { MetricCard } from '../../components/ui/MetricCard';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { getErrorMessage } from '../../api/client';
import { useLayout } from '../../app/layoutContext';
import { useCanRecordWork } from '../../hooks/useCanEdit';
import { useProject, useProjectHealth } from '../../hooks/useProjects';
import { useStages } from '../../hooks/useStages';
import { useCreateReport, useDeleteReport, useReports } from '../../hooks/useReports';
import { useAuthStore } from '../../store/authStore';
import { formatCurrency, formatDate, todayInput } from '../../utils/format';
import type { Report } from '../../types/report';
import { NoProjectState } from '../projects/NoProjectState';
import { PageIntro } from '../../components/ui/PageIntro';
import { ProgressChart } from './ProgressChart';
import { ReportTables } from './ReportTables';
import { SpendingByStage } from './SpendingByStage';

export function ReportsPage() {
  const { projectId } = useParams();
  const { openCreateProject } = useLayout();
  if (!projectId) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="REPORTS" title="No project selected" /><NoProjectState onCreate={openCreateProject} /></div>;
  }
  return <ReportsContent key={projectId} projectId={projectId} />;
}

const badge = 'inline-flex items-center rounded-full px-2 py-1 text-[10px] leading-none font-bold';
const goodOrWarn = (ok: boolean) => (ok ? 'bg-success-light text-success' : 'bg-warning-light text-warning');

function ReportsContent({ projectId }: { projectId: string }) {
  const user = useAuthStore((state) => state.user);
  const canWrite = useCanRecordWork();
  const project = useProject(projectId);
  const stages = useStages(projectId);
  const reports = useReports(projectId);
  const health = useProjectHealth(projectId);
  const createReport = useCreateReport(projectId);
  const deleteReport = useDeleteReport(projectId);
  const [date, setDate] = useState(todayInput());
  const [stageId, setStageId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');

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
      await createReport.mutateAsync({ title: title.trim(), content: body.trim(), reportDate: date, stageId: stageId || null });
      setTitle('');
      setBody('');
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  function removeReport(report: Report) {
    if (!window.confirm(`Delete the report “${report.title}”?`)) return;
    setListError('');
    deleteReport.mutate(report.id, { onError: (caught) => setListError(getErrorMessage(caught)) });
  }

  const canDelete = (report: Report) => canWrite && (user?.role === 'ADMIN' || report.author_id === user?.id);

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow="REPORTS" title={activeProject.name} subtitle={`${activeProject.location || '—'} · Client: ${activeProject.client || '—'} · ${siteSize(activeProject)} · ${formatDate(activeProject.start_date)} → ${formatDate(activeProject.end_date)}`} />

      {canWrite && (
        <Panel title="Engineer site reports" description="The engineer writes the report here; the owner reads it below." contentClassName="">
          <form onSubmit={publishReport} className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-3.5 max-[980px]:grid-cols-1">
              <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Date</span><input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
              <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface-subtle [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Written by</span><input readOnly value={user?.name ?? ''} title="Reports are signed with your account name" /></label>
              <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_select]:h-10 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-line [&_select]:bg-surface [&_select]:px-3 [&_select]:text-sm [&_select]:font-normal [&_select]:text-primary"><span>Stage</span><select value={stageId} onChange={(event) => setStageId(event.target.value)}><option value="">General</option>{stageList.map((stage) => <option value={stage.id} key={stage.id}>{stage.fullName}</option>)}</select></label>
            </div>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Title</span><input required minLength={2} maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Floor 3 slab poured" /></label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_textarea]:min-h-24 [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-surface [&_textarea]:px-3 [&_textarea]:py-2.5 [&_textarea]:text-sm [&_textarea]:leading-normal [&_textarea]:font-normal [&_textarea]:text-primary [&_textarea::placeholder]:text-muted"><span>Report</span><textarea required maxLength={10000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Work done today, problems, materials delivered, next steps..." /></label>
            <div className="flex items-center justify-end gap-3">{error && <span className="text-xs text-danger" role="alert">{error}</span>}<Button variant="primary" type="submit" disabled={createReport.isPending}>{createReport.isPending ? 'Publishing…' : 'Publish report'}</Button></div>
          </form>
        </Panel>
      )}

      <Panel title="Reports for the owner" action={<span className="text-xs text-muted">{reports.data?.length ?? 0} {reports.data?.length === 1 ? 'report' : 'reports'}</span>}>
        {listError && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{listError}</p>}
        {reports.isPending ? (
          <p className="mt-7 mb-6 text-sm text-muted" role="status">Loading reports…</p>
        ) : reports.isError ? (
          <p className="mt-7 mb-6 text-sm text-danger" role="alert">{getErrorMessage(reports.error)}</p>
        ) : reports.data.length === 0 ? (
          <p className="mt-7 mb-6 text-sm text-muted">No reports yet. The first report the engineer publishes will appear here.</p>
        ) : (
          <div className="flex flex-col">
            {reports.data.map((report) => (
              <article className="border-b border-line py-3.5 first:pt-0 last:border-0 last:pb-0" key={report.id}>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted"><span>{formatDate(report.report_date)}</span><span>{report.author_name ?? 'Unknown author'}</span><span>{report.stageNameEn}</span>{canDelete(report) && <button className="ml-auto cursor-pointer border-0 bg-transparent px-0.5 py-1 text-xs text-muted hover:text-danger hover:underline disabled:cursor-not-allowed disabled:opacity-50" disabled={deleteReport.isPending} onClick={() => removeReport(report)}>Delete</button>}</div>
                <h3 className="mt-2 mb-1 text-sm">{report.title}</h3><p className="m-0 whitespace-pre-wrap leading-normal text-muted">{report.content}</p>
              </article>
            ))}
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label="OVERALL PROGRESS" value={`${progress}%`} helper={`Planned by today: ${Math.round(summary.plannedProgress)}%`} progress={progress} />
        <MetricCard label="SPENT OF BUDGET" value={formatCurrency(summary.spent)} helper={`${Math.round(spentPercent)}% of ${formatCurrency(summary.budget)}`} progress={spentPercent} />
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3"><div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">COST &amp; SCHEDULE INDEX</div><div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast ? `${forecast.cpi.toFixed(2)} / ${forecast.spi.toFixed(2)}` : '—'}</div><p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug"><span className={`${badge} ${goodOrWarn(!forecast || forecast.cpi >= 1)}`}>CPI</span> <span className={`${badge} ${goodOrWarn(!forecast || forecast.spi >= 1)}`}>SPI</span> {health.isError ? 'Could not load forecast' : '1.00 = on plan'}</p></article>
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3"><div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">FORECAST FINISH</div><div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{forecast ? formatDate(forecast.forecastFinish, { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}</div><p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug">{forecast && <><span className={`${badge} ${goodOrWarn(forecast.slipDays <= 7)}`}>{forecast.slipDays > 0 ? `${forecast.slipDays} days late` : 'On time'}</span> Forecast cost {formatCurrency(forecast.forecastCost)}</>}</p></article>
      </div>

      <Panel title="Planned vs actual progress">
        <ProgressChart stages={stageList} />
      </Panel>
      <ReportTables project={activeProject} forecast={forecast} stages={stageList} />
      <SpendingByStage stages={stageList} budget={summary.budget} />
    </div>
  );
}
