import { AppError } from "../utils/AppError";
import { PayRateInput } from "../validators/payroll.validator";
import * as payrollRepo from "../repositories/payroll.repository";

/** Per day: every day the person came. Per hour: only the time between check-in and check-out. */
function payOf({ pay_type, rate, days, minutes }: payrollRepo.WorkedRow): number | null {
    if (pay_type === null || rate === null) return null;
    const amount = pay_type === "DAY" ? days * rate : (minutes / 60) * rate;
    return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export async function getPayroll(companyId: string, month: string) {
    const rows = await payrollRepo.findWorked(companyId, month);
    return rows.map((row) => ({ ...row, amount: payOf(row) }));
}

export async function setRates(companyId: string, data: PayRateInput) {
    if (!(await payrollRepo.saveRates(companyId, data))) throw new AppError("Employees not found", 404);
}
