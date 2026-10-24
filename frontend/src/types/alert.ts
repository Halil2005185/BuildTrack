export type AlertSeverity = 'critical' | 'warning';
export type AlertCategory =
  | 'budget-threshold'
  | 'over-budget'
  | 'stage-late'
  | 'missing-estimate'
  | 'forecast-over-budget'
  | 'finish-slipping'
  | 'schedule-variance';

export interface ProjectAlert {
  id: string;
  projectId: string;
  stageId?: string;
  severity: AlertSeverity;
  category: AlertCategory;
  message: string;
}

export interface AlertRules {
  budgetWarningPercent: number;
  scheduleWarningPoints: number;
}
