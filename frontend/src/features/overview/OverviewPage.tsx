import type { ReactNode } from "react";
import { useDashboard } from "../../hooks/useDashboard";
import { useLayout } from "../../app/layoutContext";
import { formatCurrency } from "../../utils/format";
import { Button } from "../../components/ui/Button";
import { MetricCard } from "../../components/ui/MetricCard";
import { Panel } from "../../components/ui/Panel";
import { ErrorState, LoadingState } from "../../components/ui/QueryState";
import { ProjectCard } from "./ProjectCard";
import { NoProjectState } from "../projects/NoProjectState";

export function OverviewPage() {
  const { openCreateProject, goTo } = useLayout();
  const dashboard = useDashboard();
  const today = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());
  const newProjectButton = openCreateProject && (
    <Button variant="primary" onClick={openCreateProject}>
      New project
    </Button>
  );

  if (dashboard.isPending) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow="COMPANY OVERVIEW" title="All projects" action={newProjectButton} />
        <LoadingState label="Loading projects…" />
      </div>
    );
  }

  if (dashboard.isError) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow="COMPANY OVERVIEW" title="All projects" action={newProjectButton} />
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      </div>
    );
  }

  const { summary, projects, criticalAlerts, stageMatrix } = dashboard.data;

  if (projects.length === 0) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro eyebrow="COMPANY OVERVIEW" title="All projects" action={newProjectButton} />
        <NoProjectState onCreate={openCreateProject} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="COMPANY OVERVIEW"
        title="All projects"
        subtitle={`Statistics across ${summary.activeProjects} active ${summary.activeProjects === 1 ? "project" : "projects"} · As of ${today}`}
        action={newProjectButton}
      />
      <div className="grid grid-cols-5 gap-4 max-[1250px]:grid-cols-3 max-sm:grid-cols-2 max-sm:gap-2.5">
        <MetricCard
          label="ACTIVE PROJECTS"
          value={String(summary.activeProjects)}
          helper={`${summary.lateProjects} forecast to finish late`}
        />
        <MetricCard
          label="TOTAL BUDGET"
          value={formatCurrency(summary.totalBudget)}
          helper="From cost estimations"
        />
        <MetricCard
          label="TOTAL SPENT"
          value={formatCurrency(summary.totalSpent)}
          helper={`${Math.round(summary.spentPercent)}% of all budgets`}
          progress={summary.spentPercent}
        />
        <MetricCard
          label="AVERAGE PROGRESS"
          value={`${Math.round(summary.averageProgress)}%`}
          helper="Weighted by budget"
        />
        <MetricCard
          label="OPEN ALERTS"
          value={String(summary.openAlerts)}
          helper={`${summary.criticalAlerts} critical · ${summary.warningAlerts} warning`}
        />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,344px))] gap-4 max-sm:grid-cols-1">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            onManage={() => goTo("management", project.id)}
            onEstimate={() => goTo("estimation", project.id)}
          />
        ))}
      </div>
      <div className="grid grid-cols-[1.35fr_1fr] gap-4 max-[1250px]:grid-cols-2 max-[980px]:grid-cols-1">
        <Panel
          title="Budget vs spent by project"
          action={
            <div className="flex items-center gap-3.5 whitespace-nowrap text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2 w-3 rounded-sm border border-blue bg-blue-light" />
                Budget
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2 w-3 rounded-sm border border-brand bg-brand" />
                Spent
              </span>
            </div>
          }
        >
          <div className="flex min-h-18 flex-col gap-4 py-2">
            {projects.map((project) => {
              const max = Math.max(project.budget, project.spent, 1);
              return (
                <div
                  className="grid grid-cols-[70px_minmax(70px,1fr)_80px] items-center gap-3 max-sm:grid-cols-[45px_minmax(60px,1fr)_60px] max-sm:gap-2"
                  key={project.id}
                >
                  <span className="text-xs">{project.name}</span>
                  <div className="flex flex-col gap-1.5">
                    <div className="h-2 overflow-hidden rounded border border-blue-border bg-blue-light">
                      <span
                        className="block h-full bg-blue-fill"
                        style={{ width: `${(project.budget / max) * 100}%` }}
                      />
                    </div>
                    <div className="h-1.5 overflow-hidden rounded bg-transparent">
                      <span
                        className="block h-full rounded bg-brand"
                        style={{ width: `${(project.spent / max) * 100}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-center text-[10px] text-muted max-sm:text-[9px]">
                    <strong className="font-medium text-primary">
                      {formatCurrency(project.budget)}
                    </strong>
                    <small>budget</small>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel
          title="Critical alerts"
          action={
            <Button size="sm" onClick={() => goTo("alerts")}>
              Current project alerts
            </Button>
          }
        >
          {criticalAlerts.length ? (
            <div className="flex flex-col">
              {criticalAlerts.map((alert, index) => (
                <button
                  type="button"
                  className="flex cursor-pointer items-start gap-2.5 border-0 border-b border-line bg-transparent py-3 text-left text-sm text-muted last:border-0 hover:bg-surface-subtle"
                  key={`${alert.projectId}-${alert.type}-${alert.stageId ?? index}`}
                  onClick={() => goTo("alerts", alert.projectId)}
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-danger-strong" />
                  <span>
                    <strong className="text-primary">{alert.projectName}:</strong> {alert.title}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-7 mb-6 text-sm text-muted">
              No critical alerts. Budget and schedule are within limits.
            </p>
          )}
        </Panel>
      </div>
      <Panel
        title="Stage progress across projects"
        action={
          <span className="text-xs text-muted">
            Percent complete for each stage
          </span>
        }
      >
        <div className="w-full overflow-x-auto max-sm:-mr-px">
          <table className="w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2 [&_td]:px-2 [&_td]:py-2 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-left [&_td:first-child]:min-w-52 [&_th]:py-2.5 [&_th]:text-right [&_th:first-child]:text-left max-sm:min-w-[520px]">
            <thead>
              <tr>
                <th>STAGE</th>
                {projects.map((project) => (
                  <th className="text-right" key={project.id}>
                    {project.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stageMatrix.map((row) => (
                <tr key={row.type}>
                  <td>
                    <span>{row.nameEn}</span>
                    <small className="mt-1 block text-xs text-muted [direction:rtl] text-left">
                      {row.nameAr}
                    </small>
                  </td>
                  {projects.map((project) => {
                    const cell = row.projects.find((entry) => entry.projectId === project.id);
                    return (
                      <td
                        className="text-right font-mono text-xs tabular-nums"
                        key={project.id}
                      >
                        {cell ? `${Math.round(cell.progress)}%` : <span className="text-muted">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export function PageIntro({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-24 items-end justify-between gap-5 max-sm:min-h-0 max-sm:flex-col max-sm:items-start max-sm:gap-3">
      <div>
        <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">
          {eyebrow}
        </div>
        <h1 className="mt-3 mb-0 text-2xl leading-tight font-bold tracking-[-.035em] text-primary max-sm:mt-2 max-sm:text-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-3 mb-0 text-sm tracking-[.005em] text-muted max-sm:mt-2 max-sm:leading-normal">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div className="shrink-0 pb-px max-sm:w-full max-sm:[&>button]:w-full">
          {action}
        </div>
      )}
    </div>
  );
}
