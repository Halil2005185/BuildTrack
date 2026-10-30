import type { AlertRules } from "../../types/alert";
import type { ApplicationSnapshot } from "../../types/application";
import type {
  Estimate,
  EstimateItemInput,
  EstimateItemUpdate,
} from "../../types/estimate";
import type {
  LegacyCreateProjectInput as CreateProjectInput,
  LegacyProject as Project,
  LegacyUpdateProjectInput as UpdateProjectInput,
} from "../../types/legacy";
import type { LegacyCreateReportInput as CreateReportInput } from "../../types/legacy";
import type { StageUpdate } from "../../types/legacy";
import type { Material } from "../../types/material";
import { mockApplicationData } from "../../data/mock";
import { createStagesForProject } from "../../data/mock/stages";
import type { ConstructionRepository } from "../contracts/ConstructionRepository";

export class InMemoryConstructionRepository implements ConstructionRepository {
  private snapshot: ApplicationSnapshot = structuredClone(mockApplicationData);
  private readonly listeners = new Set<() => void>();

  getSnapshot = (): ApplicationSnapshot => this.snapshot;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  async listProjects(): Promise<Project[]> {
    return this.snapshot.projects;
  }
  async listMaterials(): Promise<Material[]> {
    return this.snapshot.materials;
  }
  async createProject(input: CreateProjectInput): Promise<Project> {
    const id = makeId("project");
    const project: Project = {
      ...input,
      id,
      status: "active",
      forecastFinishDate: input.plannedFinishDate,
    };
    const estimate: Estimate = {
      id: makeId("estimate"),
      projectId: id,
      items: [],
      contingencyRate: 10,
      updatedAt: new Date().toISOString(),
    };
    this.commit((current) => ({
      ...current,
      projects: [...current.projects, project],
      estimates: [...current.estimates, estimate],
      stages: [
        ...current.stages,
        ...createStagesForProject(id, input.startDate, id),
      ],
    }));
    return project;
  }

  async updateProject(
    projectId: string,
    input: UpdateProjectInput,
  ): Promise<void> {
    this.commit((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === projectId ? { ...project, ...input } : project,
      ),
    }));
  }
  async deleteProject(projectId: string): Promise<void> {
    this.commit((current) => ({
      ...current,
      projects: current.projects.filter((project) => project.id !== projectId),
      estimates: current.estimates.filter(
        (estimate) => estimate.projectId !== projectId,
      ),
      stages: current.stages.filter((stage) => stage.projectId !== projectId),
      reports: current.reports.filter(
        (report) => report.projectId !== projectId,
      ),
    }));
  }
  async clearAllData(): Promise<void> {
    this.commit((current) => ({
      ...current,
      projects: [],
      estimates: [],
      stages: [],
      reports: [],
    }));
  }
  async addEstimateItem(
    projectId: string,
    input: EstimateItemInput,
  ): Promise<void> {
    this.commit((current) => {
      const estimate = current.estimates.find(
        (item) => item.projectId === projectId,
      );
      if (!estimate) return current;
      const item = { ...input, id: makeId("item"), estimateId: estimate.id };
      return {
        ...current,
        estimates: current.estimates.map((entry) =>
          entry.id === estimate.id
            ? {
                ...entry,
                items: [...entry.items, item],
                updatedAt: new Date().toISOString(),
              }
            : entry,
        ),
      };
    });
  }
  async updateEstimateItem(
    projectId: string,
    itemId: string,
    input: EstimateItemUpdate,
  ): Promise<void> {
    this.commit((current) => ({
      ...current,
      estimates: current.estimates.map((estimate) =>
        estimate.projectId === projectId
          ? {
              ...estimate,
              updatedAt: new Date().toISOString(),
              items: estimate.items.map((item) =>
                item.id === itemId ? { ...item, ...input } : item,
              ),
            }
          : estimate,
      ),
    }));
  }
  async deleteEstimateItem(projectId: string, itemId: string): Promise<void> {
    this.commit((current) => ({
      ...current,
      estimates: current.estimates.map((estimate) =>
        estimate.projectId === projectId
          ? {
              ...estimate,
              updatedAt: new Date().toISOString(),
              items: estimate.items.filter((item) => item.id !== itemId),
            }
          : estimate,
      ),
    }));
  }
  async updateContingencyRate(projectId: string, rate: number): Promise<void> {
    this.commit((current) => ({
      ...current,
      estimates: current.estimates.map((estimate) =>
        estimate.projectId === projectId
          ? {
              ...estimate,
              contingencyRate: rate,
              updatedAt: new Date().toISOString(),
            }
          : estimate,
      ),
    }));
  }
  async updateStage(stageId: string, input: StageUpdate): Promise<void> {
    this.commit((current) => ({
      ...current,
      stages: current.stages.map((stage) =>
        stage.id === stageId ? { ...stage, ...input } : stage,
      ),
    }));
  }
  async setFloorCompletion(
    stageId: string,
    floorNumber: number,
    completed: boolean,
  ): Promise<void> {
    this.commit((current) => ({
      ...current,
      stages: current.stages.map((stage) => {
        if (stage.id !== stageId) return stage;
        const floors = new Set(stage.completedFloors);
        if (completed) floors.add(floorNumber);
        else floors.delete(floorNumber);
        return { ...stage, completedFloors: [...floors].sort((a, b) => a - b) };
      }),
    }));
  }
  async addStageCost(stageId: string, amount: number): Promise<void> {
    this.commit((current) => ({
      ...current,
      stages: current.stages.map((stage) =>
        stage.id === stageId
          ? { ...stage, spent: stage.spent + amount }
          : stage,
      ),
    }));
  }
  async createReport(input: CreateReportInput): Promise<void> {
    this.commit((current) => ({
      ...current,
      reports: [
        {
          ...input,
          id: makeId("report"),
          publishedAt: new Date().toISOString(),
        },
        ...current.reports,
      ],
    }));
  }
  async updateAlertRules(input: AlertRules): Promise<void> {
    this.commit((current) => ({ ...current, alertRules: input }));
  }
  private commit(
    update: (current: ApplicationSnapshot) => ApplicationSnapshot,
  ): void {
    this.snapshot = update(this.snapshot);
    this.listeners.forEach((listener) => listener());
  }
}
function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
