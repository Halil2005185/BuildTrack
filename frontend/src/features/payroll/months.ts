import { locale, t } from '../../i18n';
import { formatCurrency } from '../../utils/format';

/** The month of today, "2026-12". */
export function thisMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

/** The month before (-1) or after (1). */
export function moveMonth(month: string, by: number): string {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** "December 2026" */
export function monthName(month: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T00:00:00`));
}

export const money = (amount: number) => formatCurrency(amount, 2);

/** 750 → "12 h 30 min" */
export function hours(minutes: number): string {
  return t('{0} h {1} min', Math.floor(minutes / 60), String(minutes % 60).padStart(2, '0'));
}

export const totalOf = (rows: { amount: number | null }[]) => Math.round(rows.reduce((sum, row) => sum + (row.amount ?? 0), 0) * 100) / 100;
