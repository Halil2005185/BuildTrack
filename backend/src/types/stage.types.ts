export interface StageFloor {
    buildingId: string | null;   // null for the one row of a site stage
    floor: number;
    isDone: boolean;
    doneAt: string | null;
}

export interface StageRow {
    id: string;
    building_id: string | null;     // null for a site stage
    building_name: string | null;
    type: string | null;     // one of the 11 defaults, or null for a custom stage
    name_en: string;
    name_ar: string;
    is_main: boolean;
    is_site: boolean;        // whole-site work: one checkbox, no floors
    stage_order: number;
    weight: number;          // how much it counts in the progress
    start_date: string;
    end_date: string;
    spent: number;
    floors: StageFloor[];
}

export interface StageCost {
    id: string;
    stage_id: string;
    amount: number;
    note: string | null;
    cost_date: string;
    created_by: string | null;
    created_by_name: string | null;
    created_at: Date;
}