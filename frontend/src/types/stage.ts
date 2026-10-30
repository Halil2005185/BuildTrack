export type StageStatus = "COMPLETE" | "BEHIND" | "ON_TRACK" | "NOT_STARTED";

export interface StageFloor {
  floor: number;
  isDone: boolean;
  doneAt: string | null;
}

export interface Stage {
  id: string;
  type: string;
  stage_order: number;
  start_date: string;
  end_date: string;
  spent: number;
  floors: StageFloor[];
  nameEn: string;
  nameAr: string;
  doneFloors: number;
  totalFloors: number;
  progress: number;   
  planned: number;   
  status: StageStatus;
}

export interface StagesSummary {
  floors: number;
  overallProgress: number;
  plannedProgress: number;
  spent: number;
  budget: number;
}

export interface StageCost {
  id: string;
  stage_id: string;
  amount: number;
  note: string | null;
  cost_date: string;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
}

export interface UpdateStageInput {
  startDate?: string;
  endDate?: string;
}

export interface CreateCostInput {
  amount: number;
  note?: string;
  costDate?: string;
}