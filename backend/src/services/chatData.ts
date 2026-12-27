import { TokenPayload } from "../utils/jwt";
import { money as moneyIn } from "../utils/money";
import { clockIn, dateIn, daysBefore } from "../utils/time";
import { Project } from "../types/project.types";
import { findUserById } from "../repositories/user.repository";
import { MANAGERS } from "../constants/roles";
import * as attendanceService from "./attendance.service";
import { getProjectHealth } from "./alert.service";
import { listItems } from "./costItem.service";
import { getDashboard } from "./dashboard.service";
import { getProject, listProjects } from "./project.service";
import { listReports } from "./report.service";
import { listStages } from "./stage.service";

// What the AI may know. Everything is read through the same services as the pages, as this user:
// another company's data, or what this role can't open, never gets into the text.

const MAX_STAGES = 250;
const MAX_ITEMS = 60;
const MAX_REPORTS = 10;
const ATTENDANCE_DAYS = 7;

const list = (title: string, lines: string[], max = lines.length) =>
    `${title}:\n${lines.length === 0 ? "(none)" : lines.slice(0, max).join("\n")}${lines.length > max ? `\n(${lines.length - max} more are not in this list)` : ""}`;

type Records = Awaited<ReturnType<typeof attendanceService.listMyRecords>>["records"];

const attendanceLine = (label: string, r: Records[number]) =>
    [
        `- ${label}: ${r.periods.map((p) => `in ${clockIn(r.time_zone, p.check_in)}, out ${p.check_out ? clockIn(r.time_zone, p.check_out) : "not recorded"}`).join("; ")}`,
        r.late_minutes > 0 && `${r.late_minutes} min late`,
        r.early_minutes > 0 && `left ${r.early_minutes} min early`,
        r.by_hand && "written by hand",
    ].filter(Boolean).join(", ");

async function reportLines(user: TokenPayload, projectId: string) {
    const { reports, total } = await listReports(user, projectId, { page: 1, size: MAX_REPORTS, search: "" });
    return list("Newest reports", reports.map((r) => `- ${r.report_date}, ${r.author_name ?? "unknown author"}: ${r.title}. ${r.content.slice(0, 600)}`))
        + (total > MAX_REPORTS ? `\n(${total - MAX_REPORTS} more are not in this list)` : "");
}

/** "Who is the owner?": the client written on the project, and the account that follows it. */
async function peopleLine(project: Project): Promise<string> {
    const [owner, creator] = await Promise.all([project.owner_id, project.created_by].map((id) => (id ? findUserById(id) : null)));
    return `Project owner (client): ${project.client}. Owner account in SITEBOARD: ${owner?.name ?? "none yet"}. Added to SITEBOARD by: ${creator?.name ?? "unknown"}.`;
}

/** All projects of the user, when no project is open. */
async function allProjects(user: TokenPayload): Promise<string> {
    if (user.role === "EMPLOYEE") {
        return list("Projects", (await listProjects(user)).map((p) => `- ${p.name}, ${p.location}, owner (client) ${p.client}`), 100);
    }
    const [{ projects, criticalAlerts }, details] = await Promise.all([getDashboard(user), listProjects(user)]);
    const money = (n: number) => moneyIn(n, details[0]?.currency ?? "USD");
    const client = new Map(details.map((p) => [p.id, p.client]));
    return [
        list("Projects", projects.map((p) =>
            `- ${p.name} (${p.location}), owner (client) ${client.get(p.id)}: ${p.buildings} buildings, progress ${p.progress}% (planned ${p.plannedProgress}%), spent ${money(p.spent)} of ${money(p.budget)}, forecast finish ${p.forecastFinish ? `${p.forecastFinish} (${p.slipDays} days late)` : "too early to say"}, ${p.alertCount} alerts`), 100),
        list("Critical alerts", criticalAlerts.map((a) => `- ${a.projectName}: ${a.title}. ${a.detail}`)),
    ].join("\n\n");
}

async function attendanceOfTheWeek(user: TokenPayload, projectId: string): Promise<string> {
    const first = await attendanceService.getWholeDay(user, projectId);
    const days = [first, ...await Promise.all(Array.from({ length: ATTENDANCE_DAYS - 1 }, (_, i) => attendanceService.getWholeDay(user, projectId, daysBefore(first.today, i + 1))))];
    const { workStart, workEnd, workers } = days[0];
    return [
        `Work hours: ${workStart ? `${workStart} to ${workEnd}` : "not set, so nobody is marked as late"}. ${workers.length} employees are on this project.`,
        ...days.map((d) => {
            const came = new Set(d.records.map((r) => r.user_id));
            const missing = d.records.length === 0 ? [] : d.workers.filter((w) => !came.has(w.id)).map((w) => w.name);
            return list(`Attendance on ${d.day}${d.day === d.today ? " (today)" : ""}`, d.records.map((r) => attendanceLine(r.worker_name, r)))
                + (missing.length > 0 ? `\nDid not come: ${missing.join(", ")}` : "");
        }),
    ].join("\n\n");
}

async function oneProject(user: TokenPayload, projectId: string): Promise<string> {
    if (user.role === "EMPLOYEE") {
        const project = await getProject(user, projectId);
        const { records: mine } = await attendanceService.listMyRecords(user, projectId, { page: 1, size: 31 });
        return [
            `THIS PROJECT: ${project.name}, ${project.location}. Project owner (client): ${project.client}.`,
            await reportLines(user, projectId),
            list("This employee's own attendance", mine.map((r) => attendanceLine(r.day, r))),
        ].join("\n\n");
    }

    const [{ project, forecast, alerts }, { stages, buildings }, { items }] = await Promise.all([
        getProjectHealth(user, projectId), listStages(user, projectId), listItems(user, projectId),
    ]);
    const money = (n: number) => moneyIn(n, project.currency);
    const parts = [
        `THIS PROJECT: ${project.name}, ${project.location}.`,
        await peopleLine(project),
        `Today at the site: ${dateIn(project.time_zone)}. Planned from ${project.start_date} to ${project.end_date}.`,
        `Progress ${forecast.overallProgress}% (planned by today ${forecast.plannedProgress}%). Estimated cost ${money(forecast.estimatedCost)}, budget with ${project.contingency}% contingency ${money(forecast.budget)}, spent ${money(forecast.actualCost)}. CPI ${forecast.cpi ?? "unknown (no cost estimate)"}, SPI ${forecast.spi}. ${forecast.forecastFinish === null ? "It is too early for a forecast of the cost and the finish." : `Forecast cost ${forecast.forecastCost === null ? "unknown (no cost estimate)" : money(forecast.forecastCost)}, forecast finish ${forecast.forecastFinish} (${forecast.slipDays} days after the planned finish).`}`,
        list("Buildings", buildings.map((b) => `- ${b.name}: ${b.floors} floors and ${b.basements} basements`)),
        list("Stages (building · stage)", stages.map((s) =>
            `- ${s.fullName}: ${s.status}, ${s.doneFloors} of ${s.totalFloors} floors, planned ${s.planned}%, ${s.start_date} to ${s.end_date}, spent ${money(s.spent)}`), MAX_STAGES),
        list("Alerts", alerts.map((a) => `- ${a.severity}: ${a.title}. ${a.detail}`)),
        list("Estimation items", items.map((i) => `- ${i.name}: ${i.quantity} ${i.unit} at ${i.unit_price}`), MAX_ITEMS),
        await reportLines(user, projectId),
    ];
    if (MANAGERS.includes(user.role)) parts.push(await attendanceOfTheWeek(user, projectId));
    return parts.join("\n\n");
}

/** No project is open: the only project there is, or the one whose name is in the question. */
async function projectInQuestion(user: TokenPayload, question: string): Promise<string | undefined> {
    const projects = await listProjects(user);
    if (projects.length === 1) return projects[0].id;
    const text = question.toLowerCase();
    const named = projects.filter((p) => text.includes(p.name.trim().toLowerCase()));
    // "Noor Tower 2" also contains "Noor Tower": the longest name is meant.
    return named.sort((a, b) => b.name.length - a.name.length)[0]?.id;
}

export async function readChatData(user: TokenPayload, projectId: string | undefined, question: string): Promise<string> {
    if (user.role === "ADMIN") return "The platform admin has no access to the projects of the companies.";
    if (projectId) return oneProject(user, projectId);
    const named = await projectInQuestion(user, question);
    return [await allProjects(user), named && await oneProject(user, named)].filter(Boolean).join("\n\n");
}
