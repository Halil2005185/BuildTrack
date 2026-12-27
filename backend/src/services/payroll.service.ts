import { isDeepStrictEqual } from "util";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { dateIn } from "../utils/time";
import { PayRateInput } from "../validators/payroll.validator";
import { Payroll, PayrollRules } from "../types/payroll.types";
import * as payrollRepo from "../repositories/payroll.repository";
import { LONGEST_SHIFT_HOURS } from "./attendance.service";
import { countWork, payOf } from "./payrollMath";

/** From the attendance as it is now: all employees, and everyone else who worked in this month. */
async function calculate(companyId: string, month: string): Promise<Payroll> {
    const [work, everyone, rules] = await Promise.all([
        payrollRepo.findWork(companyId, month, LONGEST_SHIFT_HOURS),
        payrollRepo.findPeople(companyId, month),
        payrollRepo.findRules(companyId),
    ]);
    const workOf = new Map<string, typeof work>();
    for (const record of work) {
        const key = record.user_id ?? `deleted ${record.name}`;
        workOf.set(key, [...(workOf.get(key) ?? []), record]);
    }
    const people = everyone.filter((person) => person.is_worker || workOf.has(person.id));
    const deleted = [...workOf.keys()].filter((key) => key.startsWith("deleted ")).map((key) => ({ id: null, key, name: key.slice(8), pay_type: null, rate: null }));
    return {
        rules,
        people: [...people.map((person) => ({ ...person, key: person.id })), ...deleted]
            .map(({ id, key, name, pay_type, rate }) => {
                const counted = countWork(workOf.get(key) ?? [], rules);
                return { user_id: id, name, ...counted, pay_type, rate, amount: payOf({ pay_type, rate, ...counted }) };
            })
            .sort((a, b) => a.name.localeCompare(b.name)),
    };
}

/** Did someone change what was paid? People who only got an account later don't count. */
function isChanged(closed: Payroll, now: Payroll): boolean {
    const worked = ({ people }: Payroll) => people
        .filter((person) => person.minutes > 0 || person.no_check_out > 0)
        .map(({ user_id, name, minutes, no_check_out }) => [user_id ?? name, minutes, no_check_out])
        .sort();
    return !isDeepStrictEqual(worked(closed), worked(now));
}

export async function getPayroll(companyId: string, month: string) {
    const [now, closing] = await Promise.all([calculate(companyId, month), payrollRepo.findClosing(companyId, month)]);
    if (!closing) return { ...now, closed: null };
    return { ...closing.payroll, closed: { by: closing.closed_by_name, at: closing.closed_at, changed: isChanged(closing.payroll, now) } };
}

async function checkOpen(companyId: string, month: string) {
    if (await payrollRepo.findClosing(companyId, month)) throw new AppError("This month is closed. Open it again to change it.", 409);
}

export async function setRates(companyId: string, data: PayRateInput) {
    await checkOpen(companyId, data.month);
    if (!(await payrollRepo.saveRates(companyId, data))) throw new AppError("Employees not found", 404);
}

export async function setRules(companyId: string, rules: PayrollRules) {
    await payrollRepo.saveRules(companyId, rules);
}

export async function closeMonth(user: TokenPayload, month: string) {
    const companyId = user.companyId!;
    // The month has begun somewhere in the world: a company can work in more than one time zone.
    if (month > dateIn("Pacific/Kiritimati").slice(0, 7)) throw new AppError("This month has not started yet", 400);
    const payroll = await calculate(companyId, month);
    if (!(await payrollRepo.insertClosing(companyId, month, payroll, user.userId))) throw new AppError("This month is already closed", 409);
}

export async function openMonth(companyId: string, month: string) {
    if (!(await payrollRepo.deleteClosing(companyId, month))) throw new AppError("This month is not closed", 404);
}
