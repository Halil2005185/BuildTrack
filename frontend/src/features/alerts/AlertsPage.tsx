import { useState } from 'react';
import { Panel } from '../../components/ui/Panel';
import { formatDate, projectAlerts } from '../../domain/calculations';
import { useConstructionApp } from '../../hooks/useConstructionApp';
import type { Project } from '../../types/project';
import { NoProjectState } from '../projects/NoProjectState';
import { PageIntro } from '../overview/OverviewPage';

interface AlertsPageProps {
  project?: Project;
  onCreateProject: () => void;
}

export function AlertsPage({ project, onCreateProject }: AlertsPageProps) {
  const { snapshot, service } = useConstructionApp();
  const [budgetThreshold, setBudgetThreshold] = useState(String(snapshot.alertRules.budgetWarningPercent));
  const [scheduleThreshold, setScheduleThreshold] = useState(String(snapshot.alertRules.scheduleWarningPoints));
  const alerts = snapshot.projects.flatMap((entry) => projectAlerts(entry, snapshot));
  const projectAlertsForView = project ? alerts.filter((alert) => alert.projectId === project.id) : alerts;

  if (!project) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="ALERTS" title="No project selected" /><NoProjectState onCreate={onCreateProject} /></div>;
  }

  const criticalCount = projectAlertsForView.filter((alert) => alert.severity === 'critical').length;
  const warningCount = projectAlertsForView.filter((alert) => alert.severity === 'warning').length;

  function saveRules() {
    const budgetInput = Number(budgetThreshold);
    const scheduleInput = Number(scheduleThreshold);
    const parsedBudgetThreshold = Number.isFinite(budgetInput) ? budgetInput : 0;
    const parsedScheduleThreshold = Number.isFinite(scheduleInput) ? scheduleInput : 0;
    const nextBudgetThreshold = Math.min(100, Math.max(0, parsedBudgetThreshold));
    const nextScheduleThreshold = Math.max(0, parsedScheduleThreshold);
    setBudgetThreshold(String(nextBudgetThreshold));
    setScheduleThreshold(String(nextScheduleThreshold));
    void service.updateAlertRules({
      budgetWarningPercent: nextBudgetThreshold,
      scheduleWarningPoints: nextScheduleThreshold,
    });
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow="ALERTS" title={project.name} subtitle={`${project.location || '—'} · Client: ${project.client || '—'} · ${project.floorCount} floors · ${formatDate(project.startDate)} → ${formatDate(project.plannedFinishDate)}`} />

      <Panel title="Open alerts" action={<div className="flex gap-2 max-sm:flex-wrap"><span className="inline-flex items-center rounded-full bg-danger-light px-2 py-1 text-[10px] font-bold text-danger">{criticalCount} critical</span><span className="inline-flex items-center rounded-full bg-warning-light px-2 py-1 text-[10px] font-bold text-warning">{warningCount} warning</span></div>}>
        {projectAlertsForView.length ? (
          <div className="flex flex-col">
            {projectAlertsForView.map((alert) => <div className={`flex items-center gap-2.5 border-b border-line py-3 text-sm text-muted last:border-0 max-sm:items-start`} key={alert.id}><span className={`h-2 w-2 shrink-0 rounded-full ${alert.severity === 'critical' ? 'bg-danger-strong' : 'bg-warning-strong'}`} /><span>{alert.message}</span><span className={`ml-auto text-[10px] capitalize ${alert.severity === 'critical' ? 'text-danger' : 'text-warning'}`}>{alert.severity}</span></div>)}
          </div>
        ) : <p className="mt-7 mb-6 text-sm text-muted">No alerts. Budget and schedule are within limits.</p>}
      </Panel>

      <Panel title="Alert rules" description="Alerts are recalculated whenever data changes. These rules apply to all projects.">
        <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
            <span>Budget warning at (% of project budget used)</span>
            <input type="number" min="0" max="100" value={budgetThreshold} onChange={(event) => setBudgetThreshold(event.target.value)} onBlur={saveRules} onKeyDown={(event) => event.key === 'Enter' && saveRules()} />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
            <span>Schedule warning when behind by (points)</span>
            <input type="number" min="0" value={scheduleThreshold} onChange={(event) => setScheduleThreshold(event.target.value)} onBlur={saveRules} onKeyDown={(event) => event.key === 'Enter' && saveRules()} />
          </label>
        </div>
        <p className="mt-3 mb-0 text-xs leading-normal text-muted">Also checked: spending over the project budget, a stage past its finish date, money spent with no cost estimate, forecast cost over the budget, and forecast finish slipping more than 7 days.</p>
      </Panel>
    </div>
  );
}
