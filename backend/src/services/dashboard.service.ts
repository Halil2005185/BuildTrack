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

    const stageMatrix = STAGES.map((s) => ({
        type: s.type,
        nameEn: s.en,
        nameAr: s.ar,
        projects: details.map((d) => {
            const stage = d.stages.find((st) => st.type === s.type);
            return {
                projectId: d.project.id,
                progress: stage?.progress ?? 0,
                status: stage?.status ?? "NOT_STARTED",
            };
        }),
    }));

    return {
        summary,
        projects: projectCards,
        criticalAlerts: allAlerts.filter((a) => a.severity === "CRITICAL").slice(0, 10),
        stageMatrix,
    };
}