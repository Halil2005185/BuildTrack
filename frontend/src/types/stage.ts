export type StageStatus = "COMPLETE" | "BEHIND" | "ON_TRACK" | "NOT_STARTED";

export interface StageFloor {
  floor: number;
  isDone: boolean;
  doneAt: string | null;
  /** Why this floor's checkbox can't be changed right now (floor-order rules), or null. */
  lockedReason: string | null;
}

export interface Stage {
  id: string;
  type: string | null;   // one of the 11 default stages, or null for a custom stage
  name_en: string;
  name_ar: string;
  /** Main (structure) stage: finished in order, floor by floor. */
  is_main: boolean;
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

export interface CreateStageInput {
  nameEn: string;
  nameAr?: string;
  isMain?: boolean;
  startDate: string;
  endDate: string;
}

export interface UpdateStageInput {
  nameEn?: string;
  nameAr?: string;
  isMain?: boolean;
  startDate?: string;
  endDate?: string;
}

export interface CreateCostInput {
  amount: number;
  note?: string;
  costDate?: string;
}