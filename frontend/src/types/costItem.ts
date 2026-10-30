export interface CostItem {
    id: string;
    project_id: string;
    name: string;
    quantity: number;
    unit: string;
    unit_price: number;
    total: number;
    created_at: string;
    updated_at: string;
}

export interface BudgetSummary {
    itemCount: number;
    estimatedCost: number;
    contingencyRate: number;
    contingencyAmount: number;
    budget: number;
}

export interface CreateItemInput {
    name: string;
    quantity?: number;  
    unit?: string;       
    unitPrice: number;
}

export type UpdateItemInput = Partial<CreateItemInput>;