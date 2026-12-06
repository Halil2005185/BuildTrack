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
  owner_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  estimated_cost: number;
  budget: number;
  spent: number;
  progress: number;
}

export interface CreateProjectInput {
  name: string;
  location: string;
  client: string;
  floors: number;       // the first building: floors above ground, ground included
  basements?: number;   // the first building: floors under ground
  startDate: string;
  endDate: string;
  contingency?: number;
  ownerEmail?: string;
}

// Floors are changed per building, on the Management page.
export type UpdateProjectInput = Partial<Omit<CreateProjectInput, 'floors' | 'basements'>>;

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
  cpi: number;
  spi: number;
  forecastCost: number;
  forecastFinish: string;
  slipDays: number;
  overallProgress: number;
  plannedProgress: number;
}