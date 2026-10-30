import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { MetricCard } from '../../components/ui/MetricCard';
import { Panel } from '../../components/ui/Panel';
import { formatCurrency, formatDate, projectBudgetMetrics, projectProgress, projectSpent, projectStages } from '../../domain/calculations';
import { useConstructionApp } from '../../hooks/useConstructionApp';
import type { Project } from '../../types/project';
import { NoProjectState } from '../projects/NoProjectState';
import { PageIntro } from '../overview/OverviewPage';
import { ProgressChart } from './ProgressChart';
import { ReportTables } from './ReportTables';
import { SpendingByStage } from './SpendingByStage';

interface ReportsPageProps {
  project?: Project;
  onCreateProject: () => void;
}

function todayInput() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

export function ReportsPage({ project, onCreateProject }: ReportsPageProps) {
  const { snapshot, service } = useConstructionApp();
  const [date, setDate] = useState(todayInput());
  const [writtenBy, setWrittenBy] = useState('');
  const [stageId, setStageId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  if (!project) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="REPORTS" title="No project selected" /><NoProjectState onCreate={onCreateProject} /></div>;
  }

  const activeProject = project;

  const stages = projectStages(activeProject.id, snapshot.stages);
  const reports = snapshot.reports.filter((report) => report.projectId === activeProject.id);
  const metrics = projectBudgetMetrics(activeProject, snapshot);

  async function publishReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      await service.createReport({ projectId: activeProject.id, date, writtenBy, stageId: stageId || null, title, body });
      setTitle('');
      setBody('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not publish report.');
    }
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow="REPORTS" title={activeProject.name} subtitle={`${activeProject.location || '—'} · Client: ${activeProject.client || '—'} · ${activeProject.floorCount} floors · ${formatDate(activeProject.startDate)} → ${formatDate(activeProject.plannedFinishDate)}`} />

      <Panel title="Engineer site reports" description="The engineer writes the report here; the owner reads it below." contentClassName="">
        <form onSubmit={publishReport} className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-3.5 max-[980px]:grid-cols-1">
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Date</span><input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Written by</span><input required value={writtenBy} onChange={(event) => setWrittenBy(event.target.value)} placeholder="Engineer's name" /></label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_select]:h-10 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-line [&_select]:bg-surface [&_select]:px-3 [&_select]:text-sm [&_select]:font-normal [&_select]:text-primary"><span>Stage</span><select value={stageId} onChange={(event) => setStageId(event.target.value)}><option value="">General</option>{stages.map((stage) => <option value={stage.id} key={stage.id}>{stage.name}</option>)}</select></label>
          </div>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Title</span><input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Floor 3 slab poured" /></label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_textarea]:min-h-24 [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-surface [&_textarea]:px-3 [&_textarea]:py-2.5 [&_textarea]:text-sm [&_textarea]:leading-normal [&_textarea]:font-normal [&_textarea]:text-primary [&_textarea::placeholder]:text-muted"><span>Report</span><textarea required rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Work done today, problems, materials delivered, next steps..." /></label>
          <div className="flex items-center justify-end gap-3">{error && <span className="text-xs text-danger">{error}</span>}<Button variant="primary" type="submit">Publish report</Button></div>
        </form>
      </Panel>

      <Panel title="Reports for the owner" action={<span className="text-xs text-muted">{reports.length} {reports.length === 1 ? 'report' : 'reports'}</span>}>
        {reports.length === 0 ? <p className="mt-7 mb-6 text-sm text-muted">No reports yet. The first report the engineer publishes will appear here.</p> : (
          <div className="flex flex-col">
            {reports.map((report) => (
              <article className="border-b border-line py-3.5 first:pt-0 last:border-0 last:pb-0" key={report.id}>
                <div className="flex flex-wrap gap-3 text-xs text-muted"><span>{formatDate(report.date)}</span><span>{report.writtenBy}</span><span>{report.stageId ? stages.find((stage) => stage.id === report.stageId)?.name : 'General'}</span></div>
                <h3 className="mt-2 mb-1 text-sm">{report.title}</h3><p className="m-0 whitespace-pre-wrap leading-normal text-muted">{report.body}</p>
              </article>
            ))}
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label="OVERALL PROGRESS" value={`${projectProgress(activeProject, snapshot.stages)}%`} helper={`Planned by today: ${metrics.plan}%`} progress={metrics.progress} />
        <MetricCard label="SPENT OF BUDGET" value={formatCurrency(projectSpent(activeProject.id, snapshot.stages))} helper={`${metrics.budget ? Math.round((metrics.actualCost / metrics.budget) * 100) : 0}% of ${formatCurrency(metrics.budget)}`} progress={metrics.budget ? (metrics.actualCost / metrics.budget) * 100 : 0} />
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3"><div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">COST &amp; SCHEDULE INDEX</div><div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{metrics.cpi.toFixed(2)} / {metrics.spi.toFixed(2)}</div><p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug"><span className="inline-flex items-center rounded-full bg-success-light px-2 py-1 text-[10px] leading-none font-bold text-success">CPI</span> <span className="inline-flex items-center rounded-full bg-success-light px-2 py-1 text-[10px] leading-none font-bold text-success">SPI</span> 1.00 = on plan</p></article>
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3"><div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">FORECAST FINISH</div><div className="mt-2 whitespace-nowrap text-2xl leading-none font-bold tracking-[-.04em] text-primary max-[1250px]:text-2xl max-sm:text-xl">{formatDate(activeProject.forecastFinishDate ?? activeProject.plannedFinishDate, { day: '2-digit', month: 'short', year: '2-digit' })}</div><p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug"><span className="inline-flex items-center rounded-full bg-success-light px-2 py-1 text-[10px] leading-none font-bold text-success">On time</span> Forecast cost {formatCurrency(metrics.forecastCost)}</p></article>
      </div>

      <Panel title="Planned vs actual progress">
        <ProgressChart project={activeProject} stages={stages} />
      </Panel>
      <ReportTables project={activeProject} snapshot={snapshot} />
      <SpendingByStage project={activeProject} snapshot={snapshot} />
    </div>
  );
}
