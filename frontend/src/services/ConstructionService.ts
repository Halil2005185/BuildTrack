import type { AlertRules } from "../types/alert";
import type { ApplicationSnapshot } from "../types/application";
import type { EstimateItemInput, EstimateItemUpdate } from "../types/estimate";
import type { LegacyCreateProjectInput as CreateProjectInput, LegacyUpdateProjectInput as UpdateProjectInput } from "../types/legacy";
import type { LegacyCreateReportInput as CreateReportInput } from "../types/legacy";
import type { StageUpdate } from "../types/legacy";
import type { ConstructionRepository } from "../repositories/contracts/ConstructionRepository";

export class ConstructionService {
  private readonly repository: ConstructionRepository;
  constructor(repository: ConstructionRepository) {
    this.repository = repository;
  }

  getSnapshot = (): ApplicationSnapshot => this.repository.getSnapshot();
  subscribe = (listener: () => void): (() => void) =>
    this.repository.subscribe(listener);
  createProject(input: CreateProjectInput) {
    return this.repository.createProject({
      ...input,
      floorCount: Math.max(1, Math.round(input.floorCount)),
    });
  }
  updateProject(projectId: string, input: UpdateProjectInput) {
    if (input.floorCount !== undefined) {
      const highestCompletedFloor = this.repository
        .getSnapshot()
        .stages.filter((stage) => stage.projectId === projectId)
        .flatMap((stage) => stage.completedFloors)
        .reduce((highest, floor) => Math.max(highest, floor), 0);
      if (highestCompletedFloor > input.floorCount) {
        throw new Error(
          `Floor ${highestCompletedFloor} has completion recorded. Uncheck floors above ${input.floorCount} in Project Management before lowering the floor count.`,
        );
      }
    }
    return this.repository.updateProject(projectId, input);
  }
  deleteProject(projectId: string) {
    return this.repository.deleteProject(projectId);
  }
  clearAllData() {
    return this.repository.clearAllData();
  }

  addEstimateItem(projectId: string, input: EstimateItemInput) {
    const normalized = {
      ...input,
      name: input.name.trim(),
      unit: input.unit.trim() || "pcs",
      quantity: Math.max(0, input.quantity),
      unitCost: Math.max(0, input.unitCost),
    };
    if (!normalized.name) throw new Error("Enter an item name.");
    return this.repository.addEstimateItem(projectId, normalized);
  }

  updateEstimateItem(
    projectId: string,
    itemId: string,
    input: EstimateItemUpdate,
  ) {
    return this.repository.updateEstimateItem(projectId, itemId, input);
  }
  deleteEstimateItem(projectId: string, itemId: string) {
    return this.repository.deleteEstimateItem(projectId, itemId);
  }
  updateContingencyRate(projectId: string, rate: number) {
    return this.repository.updateContingencyRate(projectId, Math.max(0, rate));
  }
  updateStage(stageId: string, input: StageUpdate) {
    return this.repository.updateStage(stageId, input);
  }
  setFloorCompletion(stageId: string, floorNumber: number, completed: boolean) {
    return this.repository.setFloorCompletion(stageId, floorNumber, completed);
  }
  addStageCost(stageId: string, amount: number) {
    if (amount <= 0 || !Number.isFinite(amount))
      throw new Error("Enter a cost greater than zero.");
    return this.repository.addStageCost(stageId, amount);
  }
  createReport(input: CreateReportInput) {
    const report = {
      ...input,
      writtenBy: input.writtenBy.trim(),
      title: input.title.trim(),
      body: input.body.trim(),
    };
    if (!report.writtenBy || !report.title || !report.body) {
      throw new Error("Complete the author, title, and report fields.");
    }
    return this.repository.createReport(report);
  }
  updateAlertRules(input: AlertRules) {
    return this.repository.updateAlertRules({
      budgetWarningPercent: Math.min(
        100,
        Math.max(0, input.budgetWarningPercent),
      ),
      scheduleWarningPoints: Math.max(0, input.scheduleWarningPoints),
    });
  }
}
