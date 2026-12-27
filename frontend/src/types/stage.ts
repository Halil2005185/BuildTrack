export type StageStatus = "COMPLETE" | "BEHIND" | "ON_TRACK" | "NOT_STARTED";

export interface StageFloor {
  /** The building this floor belongs to, or null for the one row of a site stage. */
  buildingId: string | null;
  /** Floor level: -1 = B1, 0 = Ground, 1, 2, ... */
  floor: number;
  isDone: boolean;
  doneAt: string | null;
  /** Why this floor's checkbox can't be changed right now (floor-order rules), or null. */
  lockedReason: string | null;
}

export interface Stage {
  id: string;
  /** The building this stage belongs to; null for a site stage. */
  building_id: string | null;
  building_name: string | null;
  type: string | null;   // one of the 11 default stages, or null for a custom stage
  name_en: string;
  name_ar: string;
  /** Main (structure) stage: finished in order, floor by floor. */
  is_main: boolean;
  /** Site stage: work for the whole site (roads, fences, ...), one checkbox, no floors. */
  is_site: boolean;
  stage_order: number;
  /** How much it counts in the progress: 20 counts twice as much as 10. */
  weight: number;
  start_date: string;
  end_date: string;
  spent: number;
  floors: StageFloor[];
  nameEn: string;
  nameAr: string;
  /** "Tower A · Concrete" or "Site · Fence": for lists that mix all buildings. */
  fullName: string;
  doneFloors: number;
  totalFloors: number;
  progress: number;   
  planned: number;   
  status: StageStatus;
}

export interface Building {
  id: string;
  name: string;
  floors: number;      // above ground, ground included
  basements: number;   // under ground
}

export interface BuildingInput {
  name: string;
  floors: number;
  basements: number;
}

export interface StagesSummary {
  floors: number;
  buildings: number;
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
  weight?: number;
  /** The building to add the stage to; leave it out for a site stage. */
  buildingId?: string;
  startDate: string;
  endDate: string;
}

export interface UpdateStageInput {
  nameEn?: string;
  nameAr?: string;
  isMain?: boolean;
  weight?: number;
  startDate?: string;
  endDate?: string;
}

export interface CreateCostInput {
  amount: number;
  note?: string;
  costDate?: string;
}