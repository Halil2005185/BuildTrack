export interface StageFloor {
    floor: number;
    isDone: boolean;
    doneAt: string | null;
}

export interface StageRow {
    id: string;
    type: string;
    stage_order: number;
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