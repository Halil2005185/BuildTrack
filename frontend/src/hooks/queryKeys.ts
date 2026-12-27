export const queryKeys = {
    projects: ["projects"] as const,
    project: (id: string) => ["projects", id] as const,
    projectHealth: (id: string) => ["projects", id, "health"] as const,
    items: (projectId: string) => ["projects", projectId, "items"] as const,
    stages: (projectId: string) => ["projects", projectId, "stages"] as const,
    stageCosts: (projectId: string, stageId: string) =>
        ["projects", projectId, "stages", stageId, "costs"] as const,
    reports: (projectId: string) => ["projects", projectId, "reports"] as const,
    models: (projectId: string) => ["projects", projectId, "models"] as const,
    modelFile: (projectId: string, buildingId: string, uploadedAt: string) =>
        ["projects", projectId, "models", buildingId, uploadedAt] as const,
    designs: (projectId: string) => ["projects", projectId, "designs"] as const,
    designFile: (projectId: string, buildingId: string, uploadedAt: string) =>
        ["projects", projectId, "designs", buildingId, uploadedAt] as const,
    reportPhoto: (projectId: string, photoId: string) => ["projects", projectId, "photos", photoId] as const,
    plans: (projectId: string) => ["projects", projectId, "plans"] as const,
    projectEmployees: (projectId: string) => ["projects", projectId, "employees"] as const,
    payroll: ["payroll"] as const,
    attendance: (projectId: string) => ["projects", projectId, "attendance"] as const,
    chatStatus: ["chat"] as const,
    attendanceCode: (code: string) => ["attendance", code] as const,
    dashboard: ["dashboard"] as const,
    accounts: (companyId?: string) => ["accounts", companyId ?? "my-company"] as const,
    aiBalance: ["ai-balance"] as const,
    companies: ["companies"] as const,
    aiPackages: (companyId: string) => ["companies", companyId, "ai-packages"] as const,
    company: (id: string) => ["companies", id] as const,
};