export interface Project {
  id: string;
  name: string;
  location: string;
  client: string;
  floors: number;      // all floor levels of all buildings, basements included
  buildings: number;   // how many buildings the site has
  start_date: string;
  end_date: string;
  contingency: number;
  time_zone: string;   // "Europe/Istanbul": the clock of the site
  owner_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  // The money (and contingency) is not sent to employees.
  estimated_cost: number;
  budget: number;
  spent: number;
}

export interface CreateProjectInput {
  name: string;
  location: string;
  client: string;
  startDate: string;
  endDate: string;
  contingency?: number;
  timeZone?: string;
  ownerEmail?: string;
}

export interface ArchivedProject {
  id: string;
  name: string;
  location: string;
  archived_at: string;
}

// Buildings and their floors are managed on the Buildings page.
export type UpdateProjectInput = Partial<CreateProjectInput> & {
  /** With new dates: also move the stages that have not started. */
  fitStages?: boolean;
};

export interface Alert {
  severity: "CRITICAL" | "WARNING";
  type: string;
  title: string;
  detail: string;
  stageId?: string;
}

export interface Forecast {
  estimatedCost: number;
  budget: number;
  actualCost: number;
  earnedValue: number;
  plannedValue: number;
  cpi: number | null;   // null = there is no cost estimate
  spi: number;
  /** null = less than 10% is done, too early to say; or there is no cost estimate. */
  forecastCost: number | null;
  forecastFinish: string | null;
  slipDays: number | null;
  overallProgress: number;
  plannedProgress: number;
}