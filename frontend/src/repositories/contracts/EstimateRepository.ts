import type { EstimateItemInput, EstimateItemUpdate } from '../../types/estimate';

export interface EstimateRepository {
  addEstimateItem(projectId: string, input: EstimateItemInput): Promise<void>;
  updateEstimateItem(projectId: string, itemId: string, input: EstimateItemUpdate): Promise<void>;
  deleteEstimateItem(projectId: string, itemId: string): Promise<void>;
  updateContingencyRate(projectId: string, rate: number): Promise<void>;
}
