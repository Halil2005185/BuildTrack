import { TokenPayload } from "../utils/jwt";
import { money as moneyIn } from "../utils/money";
import { dateIn } from "../utils/time";
import { ALERT_RULES } from "../constants/alerts";
import { Project } from "../types/project.types";
import { getProject } from "./project.service";
import { listStages } from "./stage.service";

type StagesResult = Awaited<ReturnType<typeof listStages>>;
type Stage = StagesResult["stages"][number];

export interface Alert {
    severity: "CRITICAL" | "WARNING";
    type: string;
    title: string;
    detail: string;
    stageId?: string;
}


const DAY = 86400000;
const toDays = (date: string) => {
    const [y, m, d] = date.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / DAY;
};
const fromDays = (days: number) => new Date(days * DAY).toISOString().slice(0, 10);


export function calcForecast(project: Project, summary: StagesResult["summary"]) {
    const bac = project.estimated_cost;            
    const ac = project.spent;                    
    const ev = (bac * summary.overallProgress) / 100;   
    const pv = (bac * summary.plannedProgress) / 100;  

    // Without an estimate the value of the work is not known.
    const cpi = bac === 0 ? null : ac > 0 ? ev / ac : 1;
    // The same as EV / PV, and it also works without an estimate.
    const spi = summary.plannedProgress > 0 ? summary.overallProgress / summary.plannedProgress : 1;
    // The speed of the first few floors says nothing about the whole project: no forecast yet.
    const isKnown = summary.overallProgress >= ALERT_RULES.forecastFromPercent;

    const start = toDays(project.start_date);
    const duration = toDays(project.end_date) - start;
    const finish = fromDays(Math.round(start + duration / Math.max(spi, 0.2)));

    const r2 = (n: number) => +n.toFixed(2);
    return {
        estimatedCost: r2(bac),
        budget: project.budget,
        actualCost: r2(ac),
        earnedValue: r2(ev),
        plannedValue: r2(pv),
        cpi: cpi === null ? null : r2(cpi),   // null = no estimate
        spi: r2(spi),
        // null = too early to say (the cost: also without an estimate)
        forecastCost: isKnown && cpi ? r2(bac / cpi) : null,
        forecastFinish: isKnown ? finish : null,
        slipDays: isKnown ? toDays(finish) - toDays(project.end_date) : null,
        overallProgress: summary.overallProgress,
        plannedProgress: summary.plannedProgress,
    };
}


export function buildAlerts(
    project: Project,
    stages: Stage[],
    forecast: ReturnType<typeof calcForecast>
): Alert[] {
    const R = ALERT_RULES;
    const money = (n: number) => moneyIn(n, project.currency);
    const alerts: Alert[] = [];
    const today = dateIn(project.time_zone);
    const usedPercent = project.budget > 0 ? (project.spent / project.budget) * 100 : 0;

    if (project.budget === 0 && project.spent > 0) {
        alerts.push({
            severity: "WARNING", type: "NO_ESTIMATE",
            title: "No cost estimate yet",
            detail: `${money(project.spent)} has been spent but no items are in the estimation.`,
        });
    }

    if (project.budget > 0 && project.spent > project.budget) {
        alerts.push({
            severity: "CRITICAL", type: "OVER_BUDGET",
            title: `Over budget by ${money(project.spent - project.budget)}`,
            detail: `Spent ${money(project.spent)} of ${money(project.budget)} (${usedPercent.toFixed(1)}%).`,
        });
    } else if (project.budget > 0 && usedPercent >= R.budgetWarnPercent && forecast.overallProgress < 100) {
        alerts.push({
            severity: "WARNING", type: "BUDGET_NEARLY_USED",
            title: `${usedPercent.toFixed(1)}% of the budget used`,
            detail: `The project is only ${forecast.overallProgress}% complete.`,
        });
    }

    for (const s of stages) {
        if (s.progress >= 100) continue;

        if (today > s.end_date) {
            alerts.push({
                severity: "CRITICAL", type: "STAGE_OVERDUE", stageId: s.id,
                title: `${s.fullName}: past its finish date`,
                detail: `Planned finish ${s.end_date}, now ${s.progress}% complete.`,
            });
        } else if (s.planned - s.progress >= R.behindPoints) {
            const lag = s.planned - s.progress;
            alerts.push({
                severity: lag >= R.behindPoints * 2 ? "CRITICAL" : "WARNING",
                type: "STAGE_BEHIND", stageId: s.id,
                title: `${s.fullName}: ${lag} points behind schedule`,
                detail: `Planned ${s.planned}% by today, actual ${s.progress}% (${s.doneFloors} of ${s.totalFloors} floors).`,
            });
        }
    }

    const outside = stages.filter((s) => s.progress < 100 && s.end_date > project.end_date);
    if (outside.length > 0) {
        const last = outside.map((s) => s.end_date).sort().at(-1);
        alerts.push({
            severity: "WARNING", type: "STAGES_AFTER_END",
            title: outside.length === 1 ? `${outside[0].fullName}: planned to finish after the project` : `${outside.length} stages are planned to finish after the project`,
            detail: `The project ends ${project.end_date}, the last of these stages ${last}. Change the dates of the stages or of the project.`,
        });
    }

    const { forecastCost, slipDays } = forecast;
    if (project.spent > 0 && forecastCost !== null && forecastCost > project.budget) {
        alerts.push({
            severity: "CRITICAL", type: "FORECAST_OVER_BUDGET",
            title: `Forecast cost ${money(forecastCost)} exceeds the budget`,
            detail: `At the current cost rate (CPI ${forecast.cpi}) the project ends ${money(forecastCost - project.budget)} over budget.`,
        });
    } else if (project.spent > 0 && forecastCost !== null && forecastCost > forecast.estimatedCost * 1.01) {
        alerts.push({
            severity: "WARNING", type: "CONTINGENCY_IN_USE",
            title: `Contingency in use: forecast ${money(forecastCost)}`,
            detail: `Above the estimate (${money(forecast.estimatedCost)}) but still inside the ${project.contingency}% contingency.`,
        });
    }

    if (slipDays !== null && slipDays > R.slipWarnDays) {
        alerts.push({
            severity: slipDays > R.slipCriticalDays ? "CRITICAL" : "WARNING",
            type: "FINISH_SLIPPING",
            title: `Forecast finish slips ${slipDays} days`,
            detail: `Projected handover ${forecast.forecastFinish} vs planned ${project.end_date}.`,
        });
    }

    return alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "CRITICAL" ? -1 : 1));
}


export async function getProjectHealth(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    const { stages, summary } = await listStages(user, projectId);
    const forecast = calcForecast(project, summary);
    const alerts = buildAlerts(project, stages, forecast);
    return { project, forecast, alerts };
}