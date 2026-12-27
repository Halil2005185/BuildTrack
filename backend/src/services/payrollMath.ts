import { WorkRecord } from "../repositories/payroll.repository";
import { PayrollRow, PayrollRules } from "../types/payroll.types";

type Counted = Pick<PayrollRow, "days" | "half_days" | "short_days" | "minutes" | "no_check_out">;

/** What one person worked, from their records sorted by check-in. Time on two sites at once counts once. */
export function countWork(records: WorkRecord[], rules: PayrollRules): Counted {
    const minutesOf = new Map<string, number>();
    const forgotten = new Set<string>();
    let paidUntil = 0;
    for (const { day, check_in, check_out, forgotten: noCheckOut } of records) {
        if (noCheckOut) forgotten.add(day);
        if (!check_out) continue;
        const minutes = Math.max(0, Math.floor((check_out.getTime() - Math.max(check_in.getTime(), paidUntil)) / 60_000));
        paidUntil = Math.max(paidUntil, check_out.getTime());
        minutesOf.set(day, (minutesOf.get(day) ?? 0) + minutes);
    }

    const counted: Counted = { days: 0, half_days: 0, short_days: 0, minutes: 0, no_check_out: forgotten.size };
    for (const minutes of minutesOf.values()) {
        counted.minutes += minutes;
        if (minutes < rules.noPayBelow) counted.short_days++;
        else if (minutes < rules.halfDayBelow) { counted.half_days++; counted.days += 0.5; }
        else counted.days++;
    }
    return counted;
}

export function payOf({ pay_type, rate, days, minutes }: Pick<PayrollRow, "pay_type" | "rate" | "days" | "minutes">): number | null {
    if (pay_type === null || rate === null) return null;
    const amount = pay_type === "DAY" ? days * rate : (minutes / 60) * rate;
    return Math.round((amount + Number.EPSILON) * 100) / 100;
}
