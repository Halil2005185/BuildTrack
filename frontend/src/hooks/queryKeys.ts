export const queryKeys = {
    projects: ["projects"] as const,
    project: (id: string) => ["projects", id] as const,
    projectHealth: (id: string) => ["projects", id, "health"] as const,
    items: (projectId: string) => ["projects", projectId, "items"] as const,
    stages: (projectId: string) => ["projects", projectId, "stages"] as const,
    stageCosts: (projectId: string, stageId: string) =>
        ["projects", projectId, "stages", stageId, "costs"] as const,
    reports: (projectId: string) => ["projects", projectId, "reports"] as const,
    dashboard: ["dashboard"] as const,
    employees: ["employees"] as const,
};