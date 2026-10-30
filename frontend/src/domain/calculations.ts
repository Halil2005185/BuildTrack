import type { AlertRules, ProjectAlert } from '../types/alert';
import type { ApplicationSnapshot } from '../types/application';
import type { Estimate, EstimateItem } from '../types/estimate';
import type { LegacyProject as Project } from '../types/legacy';
import type { LegacyStage as Stage } from '../types/legacy';

export function lineTotal(item: Pick<EstimateItem, 'quantity' | 'unitCost'>): number {
  return item.quantity * item.unitCost;
}

export function estimateSubtotal(estimate?: Estimate): number {
  return estimate?.items.reduce((total, item) => total + lineTotal(item), 0) ?? 0;
}

export function estimateContingency(estimate?: Estimate): number {
  return estimateSubtotal(estimate) * ((estimate?.contingencyRate ?? 0) / 100);
}

export function projectBudget(estimate?: Estimate): number {
  return estimateSubtotal(estimate) + estimateContingency(estimate);
}

export function projectStages(projectId: string, stages: Stage[]): Stage[] {
  return stages.filter((stage) => stage.projectId === projectId).sort((a, b) => a.order - b.order);
}

export function stageProgress(stage: Stage, floorCount: number): number {
  if (floorCount <= 0) return 0;
  return Math.round((stage.completedFloors.length / floorCount) * 100);
}

export function projectProgress(project: Project, stages: Stage[]): number {
  const matchingStages = projectStages(project.id, stages);
  if (!matchingStages.length) return 0;
  return Math.round(
    matchingStages.reduce((total, stage) => total + stageProgress(stage, project.floorCount), 0) /
      matchingStages.length,
  );
}

export function projectSpent(projectId: string, stages: Stage[]): number {
  return projectStages(projectId, stages).reduce((total, stage) => total + stage.spent, 0);
}

export function plannedProgress(project: Project, stages: Stage[], now = new Date()): number {
  const matchingStages = projectStages(project.id, stages);
  if (!matchingStages.length) return 0;
  const planned = matchingStages.reduce((sum, stage) => sum + stageDateProgress(stage, now), 0);
  return Math.round(planned / matchingStages.length);
}

function stageDateProgress(stage: Stage, now: Date): number {
  const start = new Date(`${stage.startDate}T00:00:00`).getTime();
  const finish = new Date(`${stage.finishDate}T23:59:59`).getTime();
  if (now.getTime() <= start) return 0;
  if (now.getTime() >= finish) return 100;
  return ((now.getTime() - start) / Math.max(finish - start, 1)) * 100;
}

export function stagePlannedProgress(stage: Stage, now = new Date()): number {
  return Math.round(stageDateProgress(stage, now));
}

export function projectAlerts(
  project: Project,
  snapshot: ApplicationSnapshot,
  rules: AlertRules = snapshot.alertRules,
  now = new Date(),
): ProjectAlert[] {
  const estimate = snapshot.estimates.find((item) => item.projectId === project.id);
  const budget = projectBudget(estimate);
  const spent = projectSpent(project.id, snapshot.stages);
  const progress = projectProgress(project, snapshot.stages);
  const planned = plannedProgress(project, snapshot.stages, now);
  const alerts: ProjectAlert[] = [];
  if (budget > 0 && spent / budget * 100 >= rules.budgetWarningPercent && spent <= budget) {
    alerts.push({
      id: `${project.id}-budget-threshold`,
      projectId: project.id,
      severity: 'warning',
      category: 'budget-threshold',
      message: `Project spending has reached ${Math.round((spent / budget) * 100)}% of budget.`,
    });
  }

  if (budget > 0 && spent > budget) {
    alerts.push({
      id: `${project.id}-over-budget`,
      projectId: project.id,
      severity: 'critical',
      category: 'over-budget',
      message: 'Project spending is over the project budget.',
    });
  }

  const forecastFinish = new Date(`${(project.forecastFinishDate ?? project.plannedFinishDate).slice(0, 10)}T00:00:00`);
  const plannedFinish = new Date(`${project.plannedFinishDate.slice(0, 10)}T00:00:00`);
  if (forecastFinish.getTime() - plannedFinish.getTime() > 7 * 24 * 60 * 60 * 1000) {
    alerts.push({
      id: `${project.id}-finish-slipping`,
      projectId: project.id,
      severity: 'warning',
      category: 'finish-slipping',
      message: 'Forecast finish is slipping more than 7 days beyond the planned date.',
    });
  }
  const forecastCost = projectBudgetMetrics(project, snapshot).forecastCost;
  if (budget > 0 && forecastCost > budget) {
    alerts.push({
      id: `${project.id}-forecast-over-budget`,
      projectId: project.id,
      severity: 'warning',
      category: 'forecast-over-budget',
      message: 'Forecast cost is higher than the project budget.',
    });
  }
  for (const stage of projectStages(project.id, snapshot.stages)) {
    const completion = stageProgress(stage, project.floorCount);
    if (completion < 100 && new Date(`${stage.finishDate}T23:59:59`) < now) {
      alerts.push({
        id: `${stage.id}-late`,
        projectId: project.id,
        stageId: stage.id,
        severity: 'critical',
        category: 'stage-late',
        message: `${stage.name} is past its planned finish date.`,
      });
    }
    if (stage.spent > 0 && budget === 0) {
      alerts.push({
        id: `${stage.id}-missing-estimate`,
        projectId: project.id,
        stageId: stage.id,
        severity: 'warning',
        category: 'missing-estimate',
        message: `Money has been spent on ${stage.name}, but no cost estimate is recorded.`,
      });
    }
  }
  if (planned - progress >= rules.scheduleWarningPoints) {
    alerts.push({
      id: `${project.id}-schedule-variance`,
      projectId: project.id,
      severity: 'warning',
      category: 'schedule-variance',
      message: `Project progress is ${planned - progress} points behind schedule.`,
    });
  }
  return alerts;
}

export function projectHealth(project: Project, snapshot: ApplicationSnapshot): 'Healthy' | 'At risk' | 'Delayed' {
  const alerts = projectAlerts(project, snapshot);
  if (alerts.some((alert) => alert.severity === 'critical')) return 'Delayed';
  if (alerts.length) return 'At risk';
  return 'Healthy';
}

export function projectBudgetMetrics(project: Project, snapshot: ApplicationSnapshot) {
  const estimate = snapshot.estimates.find((item) => item.projectId === project.id);
  const bac = estimateSubtotal(estimate);
  const budget = projectBudget(estimate);
  const actualCost = projectSpent(project.id, snapshot.stages);
  const progress = projectProgress(project, snapshot.stages);
  const plan = plannedProgress(project, snapshot.stages);
  const earnedValue = bac * (progress / 100);
  const plannedValue = bac * (plan / 100);
  const cpi = actualCost > 0 ? earnedValue / actualCost : 1;
  const spi = plannedValue > 0 ? earnedValue / plannedValue : 1;
  const forecastCost = cpi > 0 ? bac / cpi : bac;
  return { bac, budget, actualCost, progress, plan, earnedValue, plannedValue, cpi, spi, forecastCost };
}

export function reportStageName(stageId: string | null, stages: Stage[]): string {
  if (!stageId) return 'General';
  return stages.find((stage) => stage.id === stageId)?.name ?? 'General';
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(date: string, options?: Intl.DateTimeFormatOptions): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', options ?? { day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(`${date.slice(0, 10)}T00:00:00`),
  );
}
