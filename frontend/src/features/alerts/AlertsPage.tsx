import { siteSize } from '../../utils/floors';
import { useParams } from 'react-router-dom';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useLayout } from '../../app/layoutContext';
import { useProject, useProjectHealth } from '../../hooks/useProjects';
import { formatDate } from '../../utils/format';
import { NoProjectState } from '../projects/NoProjectState';
import { PageIntro } from '../../components/ui/PageIntro';

// Mirrors ALERT_RULES in backend/src/constants/alerts.ts. The API does not expose or update them yet.
const SERVER_ALERT_RULES = { budgetWarnPercent: 90, behindPoints: 8, slipWarnDays: 7, slipCriticalDays: 30 };

export function AlertsPage() {
  const { projectId } = useParams();
  const { openCreateProject } = useLayout();
  if (!projectId) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="ALERTS" title="No project selected" /><NoProjectState onCreate={openCreateProject} /></div>;
  }
  return <AlertsContent key={projectId} projectId={projectId} />;
}

function AlertsContent({ projectId }: { projectId: string }) {
  const project = useProject(projectId);
  const health = useProjectHealth(projectId);

  if (project.isPending || health.isPending) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="ALERTS" title="Alerts" /><LoadingState label="Checking budget and schedule…" /></div>;
  }
  if (project.isError || health.isError) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow="ALERTS" title="Alerts" />
        <ErrorState error={project.error ?? health.error} onRetry={() => { void project.refetch(); void health.refetch(); }} />
      </div>
    );
  }

  const activeProject = project.data;
  const alerts = health.data.alerts;
  const criticalCount = alerts.filter((alert) => alert.severity === 'CRITICAL').length;
  const warningCount = alerts.filter((alert) => alert.severity === 'WARNING').length;

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow="ALERTS" title={activeProject.name} subtitle={`${activeProject.location || '—'} · Client: ${activeProject.client || '—'} · ${siteSize(activeProject)} · ${formatDate(activeProject.start_date)} → ${formatDate(activeProject.end_date)}`} />

      <Panel title="Open alerts" action={<div className="flex gap-2 max-sm:flex-wrap"><span className="inline-flex items-center rounded-full bg-danger-light px-2 py-1 text-[10px] font-bold text-danger">{criticalCount} critical</span><span className="inline-flex items-center rounded-full bg-warning-light px-2 py-1 text-[10px] font-bold text-warning">{warningCount} warning</span></div>}>
        {alerts.length ? (
          <div className="flex flex-col">
            {alerts.map((alert, index) => {
              const critical = alert.severity === 'CRITICAL';
              return (
                <div className="flex items-center gap-2.5 border-b border-line py-3 text-sm text-muted last:border-0 max-sm:items-start" key={`${alert.type}-${alert.stageId ?? index}`}>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${critical ? 'bg-danger-strong' : 'bg-warning-strong'}`} />
                  <span><strong className="font-semibold text-primary">{alert.title}</strong><span className="mt-0.5 block text-xs">{alert.detail}</span></span>
                  <span className={`ml-auto text-[10px] ${critical ? 'text-danger' : 'text-warning'}`}>{critical ? 'Critical' : 'Warning'}</span>
                </div>
              );
            })}
          </div>
        ) : <p className="mt-7 mb-6 text-sm text-muted">No alerts. Budget and schedule are within limits.</p>}
      </Panel>

      <Panel title="Alert rules" description="Alerts are recalculated by the server whenever data changes. These rules apply to all projects.">
        <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface-subtle [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary">
            <span>Budget warning at (% of project budget used)</span>
            <input type="number" readOnly value={SERVER_ALERT_RULES.budgetWarnPercent} />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface-subtle [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary">
            <span>Schedule warning when behind by (points)</span>
            <input type="number" readOnly value={SERVER_ALERT_RULES.behindPoints} />
          </label>
        </div>
        <p className="mt-3 mb-0 text-xs leading-normal text-muted">Also checked: spending over the project budget, a stage past its finish date, money spent with no cost estimate, forecast cost over the budget, and forecast finish slipping more than {SERVER_ALERT_RULES.slipWarnDays} days (critical after {SERVER_ALERT_RULES.slipCriticalDays}). These rules are set on the server and cannot be changed here yet.</p>
      </Panel>
    </div>
  );
}
