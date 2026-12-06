import type { Alert } from "./project";
import type { StageStatus } from "./stage";

export interface DashboardSummary {
    activeProjects: number;
    lateProjects: number;
    totalBudget: number;
    totalSpent: number;
    spentPercent: number;
    averageProgress: number;
    openAlerts: number;
    criticalAlerts: number;
    warningAlerts: number;
}

export interface ProjectCard {
    id: string;
    name: string;
    location: string;
    client: string;
    floors: number;
    buildings: number;
    budget: number;
    spent: number;
    progress: number;
    plannedProgress: number;
    forecastCost: number;
    forecastFinish: string;
    slipDays: number;
    alertCount: number;
    status: "HEALTHY" | "WATCH" | "NEEDS_ATTENTION";
}

export interface DashboardAlert extends Alert {
    projectId: string;
    projectName: string;
}

export interface StageMatrixRow {
    type: string;
    nameEn: string;
    nameAr: string;
    projects: { projectId: string; progress: number; status: StageStatus }[];
}

export interface Dashboard {
    summary: DashboardSummary;
    projects: ProjectCard[];
    criticalAlerts: DashboardAlert[];
    stageMatrix: StageMatrixRow[];
}