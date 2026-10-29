export interface CostItem {
    id: string;
    project_id: string;
    name: string;
    quantity: number;
    unit: string;
    unit_price: number;
    total: number;
    created_at: Date;
    updated_at: Date;
}