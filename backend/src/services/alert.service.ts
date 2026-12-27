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

    const cpi = ac > 0 ? ev / ac : 1;              
    const spi = pv > 0 ? ev / pv : 1;            
    // Money is spent but nothing is finished: the speed is not known yet, so all of the work is still to be paid.
    const eac = cpi > 0 ? bac / cpi : ac + bac;

    const start = toDays(project.start_date);
    const duration = toDays(project.end_date) - start;
    const forecastFinish = fromDays(Math.round(start + duration / Math.max(spi, 0.2)));
    const slipDays = toDays(forecastFinish) - toDays(project.end_date);

    const r2 = (n: number) => +n.toFixed(2);
    return {
        estimatedCost: r2(bac),
        budget: project.budget,
        actualCost: r2(ac),
        earnedValue: r2(ev),
        plannedValue: r2(pv),
        cpi: r2(cpi),
        spi: r2(spi),
        forecastCost: r2(eac),
        forecastFinish,
        slipDays,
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

    if (project.spent > 0 && forecast.forecastCost > project.budget) {
        alerts.push({
            severity: "CRITICAL", type: "FORECAST_OVER_BUDGET",
            title: `Forecast cost ${money(forecast.forecastCost)} exceeds the budget`,
            detail: `At the current cost rate (CPI ${forecast.cpi}) the project ends ${money(forecast.forecastCost - project.budget)} over budget.`,
        });
    } else if (project.spent > 0 && forecast.forecastCost > forecast.estimatedCost * 1.01) {
        alerts.push({
            severity: "WARNING", type: "CONTINGENCY_IN_USE",
            title: `Contingency in use: forecast ${money(forecast.forecastCost)}`,
            detail: `Above the estimate (${money(forecast.estimatedCost)}) but still inside the ${project.contingency}% contingency.`,
        });
    }

    if (forecast.slipDays > R.slipWarnDays) {
        alerts.push({
            severity: forecast.slipDays > R.slipCriticalDays ? "CRITICAL" : "WARNING",
            type: "FINISH_SLIPPING",
            title: `Forecast finish slips ${forecast.slipDays} days`,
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