export type PayType = 'HOUR' | 'DAY';

/** What one person worked and earns in a month. */
export interface PayrollRow {
  user_id: string | null;   // null = the account was deleted
  name: string;
  days: number;             // paid days, 1.5 = one and a half
  half_days: number;
  short_days: number;       // too short to be paid as a day
  minutes: number;
  no_check_out: number;     // forgotten: not paid until the time is written
  pay_type: PayType | null;
  rate: number | null;
  amount: number | null;    // null = no pay was set
}

/** In minutes. */
export interface PayrollRules {
  halfDayBelow: number;
  noPayBelow: number;
}

export interface Payroll {
  /** One page. */
  people: PayrollRow[];
  total: number;            // who match the search and the filter
  choosable: number;        // of them, who still have an account
  /** The numbers of the whole month. */
  summary: { people: number; amount: number; notSet: number; noCheckOut: number; shortDays: number };
  rules: PayrollRules;
  /** Set when the month is closed: the numbers are the saved ones. changed = the attendance is different now. */
  closed: { by: string; at: string; changed: boolean } | null;
}

export interface PayRateInput {
  month: string;            // counts from this month on
  userIds: string[];
  payType: PayType;
  rate: number;
}
