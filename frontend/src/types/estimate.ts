export interface EstimateItem {
  id: string;
  estimateId: string;
  materialId?: string;
  name: string;
  quantity: number;
  unit: string;
  unitCost: number;
}

export interface Estimate {
  id: string;
  projectId: string;
  items: EstimateItem[];
  contingencyRate: number;
  updatedAt: string;
}

export type EstimateItemInput = Omit<EstimateItem, 'id' | 'estimateId'>;
export type EstimateItemUpdate = Partial<EstimateItemInput>;
