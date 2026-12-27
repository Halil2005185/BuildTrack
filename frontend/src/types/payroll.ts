export type PayType = 'HOUR' | 'DAY';

/** What one person worked and earns in a month. */
export interface PayrollRow {
  user_id: string | null;   // null = the account was deleted
  name: string;
  days: number;
  minutes: number;
  no_check_out: number;
  pay_type: PayType | null;
  rate: number | null;
  amount: number | null;    // null = no pay was set
}

export interface PayRateInput {
  month: string;            // counts from this month on
  userIds: string[];
  payType: PayType;
  rate: number;
}
