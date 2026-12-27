export interface PayrollRow {
    user_id: string | null;
    name: string;
    days: number;                // paid days: 1.5 = one and a half
    half_days: number;
    short_days: number;          // too short to be paid as a day
    minutes: number;             // only of the days with a check-out
    no_check_out: number;        // days where the check-out was forgotten: not paid until it is written
    pay_type: "HOUR" | "DAY" | null;
    rate: number | null;
    amount: number | null;       // null = no pay was set
}

/** In minutes. For who is paid per day. */
export interface PayrollRules {
    halfDayBelow: number;
    noPayBelow: number;
}

export interface Payroll {
    people: PayrollRow[];
    rules: PayrollRules;
}
