import { useMemo, type ReactNode } from "react";
import { useConstructionApp } from "../../hooks/useConstructionApp";
import {
  formatCurrency,
  projectAlerts,
  projectBudget,
  projectProgress,
  projectSpent,
  projectStages,
} from "../../domain/calculations";
import type { AppView } from "../../components/layout/Sidebar";
import { Button } from "../../components/ui/Button";
import { MetricCard } from "../../components/ui/MetricCard";
import { Panel } from "../../components/ui/Panel";
import { ProjectCard } from "./ProjectCard";
import { NoProjectState } from "../projects/NoProjectState";

interface OverviewPageProps {
  onCreateProject: () => void;
  onNavigate: (view: AppView, projectId?: string) => void;
}

export function OverviewPage({
  onCreateProject,
  onNavigate,
}: OverviewPageProps) {
  const { snapshot } = useConstructionApp();
  const alerts = useMemo(
    () =>
      snapshot.projects.flatMap((project) => projectAlerts(project, snapshot)),
    [snapshot],
  );
  const totalBudget = snapshot.projects.reduce(
    (sum, project) =>
      sum +
      projectBudget(
        snapshot.estimates.find(
          (estimate) => estimate.projectId === project.id,
        ),
      ),
    0,
  );
  const totalSpent = snapshot.projects.reduce(
    (sum, project) => sum + projectSpent(project.id, snapshot.stages),
    0,
  );
  const avgProgress = snapshot.projects.length
    ? totalBudget > 0
      ? Math.round(
          snapshot.projects.reduce((sum, project) => {
            const budget = projectBudget(
              snapshot.estimates.find(
                (estimate) => estimate.projectId === project.id,
              ),
            );
            return sum + projectProgress(project, snapshot.stages) * budget;
          }, 0) / totalBudget,
        )
      : Math.round(
          snapshot.projects.reduce(
            (sum, project) => sum + projectProgress(project, snapshot.stages),
            0,
          ) / snapshot.projects.length,
        )
    : 0;
  const activeCount = snapshot.projects.filter(
    (project) => project.status === "active",
  ).length;
  const criticalCount = alerts.filter(
    (alert) => alert.severity === "critical",
  ).length;
  const warningCount = alerts.filter(
    (alert) => alert.severity === "warning",
  ).length;
  const today = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());

  if (snapshot.projects.length === 0) {
    return (
      <div className="flex flex-col gap-5 max-sm:gap-3.5">
        <PageIntro
          eyebrow="COMPANY OVERVIEW"
          title="All projects"
          action={
            <Button variant="primary" onClick={onCreateProject}>
              New project
            </Button>
          }
        />
        <NoProjectState onCreate={onCreateProject} />
      </div>
    );
  }

  const aggregateStages = snapshot.stages;

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="COMPANY OVERVIEW"
        title="All projects"
        subtitle={`Statistics across ${activeCount} active ${activeCount === 1 ? "project" : "projects"} · As of ${today}`}
        action={
          <Button variant="primary" onClick={onCreateProject}>
            New project
          </Button>
        }
      />
      <div className="grid grid-cols-5 gap-4 max-[1250px]:grid-cols-3 max-sm:grid-cols-2 max-sm:gap-2.5">
        <MetricCard
          label="ACTIVE PROJECTS"
          value={String(activeCount)}
          helper={`${alerts.filter((alert) => alert.category === "finish-slipping").length} forecast to finish late`}
        />
        <MetricCard
          label="TOTAL BUDGET"
          value={formatCurrency(totalBudget)}
          helper="From cost estimations"
        />
        <MetricCard
          label="TOTAL SPENT"
          value={formatCurrency(totalSpent)}
          helper={`${totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0}% of all budgets`}
          progress={totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0}
        />
        <MetricCard
          label="AVERAGE PROGRESS"
          value={`${avgProgress}%`}
          helper="Weighted by budget"
        />
        <MetricCard
          label="OPEN ALERTS"
          value={String(alerts.length)}
          helper={`${criticalCount} critical · ${warningCount} warning`}
        />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,344px))] gap-4 max-sm:grid-cols-1">
        {snapshot.projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            snapshot={snapshot}
            onManage={() => onNavigate("management", project.id)}
            onEstimate={() => onNavigate("estimation", project.id)}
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
            {snapshot.projects.map((project) => {
              const budget = projectBudget(
                snapshot.estimates.find(
                  (estimate) => estimate.projectId === project.id,
                ),
              );
              const spent = projectSpent(project.id, snapshot.stages);
              const max = Math.max(budget, spent, 1);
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
                        style={{ width: `${(budget / max) * 100}%` }}
                      />
                    </div>
                    <div className="h-1.5 overflow-hidden rounded bg-transparent">
                      <span
                        className="block h-full rounded bg-brand"
                        style={{ width: `${(spent / max) * 100}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-center text-[10px] text-muted max-sm:text-[9px]">
                    <strong className="font-medium text-primary">
                      {formatCurrency(budget)}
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
            <Button size="sm" onClick={() => onNavigate("alerts")}>
              Current project alerts
            </Button>
          }
        >
          <p className="mt-7 mb-6 text-sm text-muted">
            {alerts.length
              ? alerts[0].message
              : "No alerts. Budget and schedule are within limits."}
          </p>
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
                {snapshot.projects.map((project) => (
                  <th className="text-right" key={project.id}>
                    {project.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {aggregateStages
                .filter((stage) => stage.projectId === snapshot.projects[0]?.id)
                .map((stage) => (
                  <tr key={stage.id}>
                    <td>
                      <span>{stage.name}</span>
                      <small className="mt-1 block text-xs text-muted [direction:rtl] text-left">
                        {stage.nameAr}
                      </small>
                    </td>
                    {snapshot.projects.map((project) => {
                      const projectStage = projectStages(
                        project.id,
                        snapshot.stages,
                      ).find((item) => item.order === stage.order);
                      const progress = projectStage
                        ? projectProgressForStage(
                            projectStage.completedFloors.length,
                            project.floorCount,
                          )
                        : 0;
                      return (
                        <td
                          className="text-right font-mono text-xs tabular-nums"
                          key={project.id}
                        >
                          {progress}%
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

function projectProgressForStage(completedFloors: number, floorCount: number) {
  return floorCount ? Math.round((completedFloors / floorCount) * 100) : 0;
}
