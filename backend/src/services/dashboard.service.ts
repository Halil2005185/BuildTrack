import { TokenPayload } from "../utils/jwt";
import { STAGES } from "../constants/stages";
import { listProjects } from "./project.service";
import { listStages } from "./stage.service";
import { calcForecast, buildAlerts } from "./alert.service";

export async function getDashboard(user: TokenPayload) {
    const projects = await listProjects(user);

    const details = await Promise.all(
        projects.map(async (project) => {
            const { stages, summary } = await listStages(user, project.id);
            const forecast = calcForecast(project, summary);
            const alerts = buildAlerts(project, stages, forecast);
            return { project, stages, forecast, alerts };
        })
    );

    const totalBudget = details.reduce((sum, d) => sum + d.project.budget, 0);
    const totalSpent = details.reduce((sum, d) => sum + d.project.spent, 0);
    const allAlerts = details.flatMap((d) =>
        d.alerts.map((a) => ({ ...a, projectId: d.project.id, projectName: d.project.name }))
    );
    const criticalCount = allAlerts.filter((a) => a.severity === "CRITICAL").length;

    const averageProgress =
        totalBudget > 0
            ? details.reduce((sum, d) => sum + d.forecast.overallProgress * d.project.budget, 0) / totalBudget
            : details.length
                ? details.reduce((sum, d) => sum + d.forecast.overallProgress, 0) / details.length
                : 0;

    const summary = {
        activeProjects: projects.length,
        lateProjects: details.filter((d) => d.forecast.slipDays > 7).length,
        totalBudget: +totalBudget.toFixed(2),
        totalSpent: +totalSpent.toFixed(2),
        spentPercent: totalBudget > 0 ? +((totalSpent / totalBudget) * 100).toFixed(1) : 0,
        averageProgress: +averageProgress.toFixed(1),
        openAlerts: allAlerts.length,
        criticalAlerts: criticalCount,
        warningAlerts: allAlerts.length - criticalCount,
    };

    const projectCards = details.map(({ project, forecast, alerts }) => {
        const critical = alerts.filter((a) => a.severity === "CRITICAL").length;
        return {
            id: project.id,
            name: project.name,
            location: project.location,
            client: project.client,
            floors: project.floors,
            buildings: project.buildings,
            budget: project.budget,
            spent: project.spent,
            progress: forecast.overallProgress,
            plannedProgress: forecast.plannedProgress,
            forecastCost: forecast.forecastCost,
            forecastFinish: forecast.forecastFinish,
            slipDays: forecast.slipDays,
            alertCount: alerts.length,
            status: critical > 0 ? "NEEDS_ATTENTION" : alerts.length > 0 ? "WATCH" : "HEALTHY",
        };
    });

    // One row per stage name across all projects (custom stages included).
    // Default stages keep their usual order; custom ones follow, in project order.
    const defaultIndex = new Map<string, number>(STAGES.map((s, i) => [s.type, i]));
    const rows = new Map<string, { type: string; nameEn: string; nameAr: string; rank: number }>();
    for (const d of details) {
        for (const st of d.stages) {
            const key = st.nameEn.trim().toLowerCase();
            const rank = st.type && defaultIndex.has(st.type) ? defaultIndex.get(st.type)! : 1000 + st.stage_order;
            const row = rows.get(key);
            if (!row) rows.set(key, { type: key, nameEn: st.nameEn, nameAr: st.nameAr, rank });
            else row.rank = Math.min(row.rank, rank);
        }
    }

    const stageMatrix = [...rows.values()]
        .sort((a, b) => a.rank - b.rank)
        .map(({ type, nameEn, nameAr }) => ({
            type,
            nameEn,
            nameAr,
            // Only projects that have this stage; the page shows "—" for the others.
            projects: details.flatMap((d) => {
                const stage = d.stages.find((st) => st.nameEn.trim().toLowerCase() === type);
                return stage ? [{ projectId: d.project.id, progress: stage.progress, status: stage.status }] : [];
            }),
        }));

    return {
        summary,
        projects: projectCards,
        criticalAlerts: allAlerts.filter((a) => a.severity === "CRITICAL").slice(0, 10),
        stageMatrix,
    };
}