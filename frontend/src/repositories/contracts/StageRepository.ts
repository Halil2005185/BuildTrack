import type { StageUpdate } from '../../types/legacy';

export interface StageRepository {
  updateStage(stageId: string, input: StageUpdate): Promise<void>;
  setFloorCompletion(stageId: string, floorNumber: number, completed: boolean): Promise<void>;
  addStageCost(stageId: string, amount: number): Promise<void>;
}
