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
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T00:00:00`));
}

/** 1250.5 → "1,250.50". Without a currency sign: each company pays in its own. */
export function money(amount: number): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
}

/** 750 → "12 h 30 min" */
export function hours(minutes: number): string {
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

export const totalOf = (rows: { amount: number | null }[]) => Math.round(rows.reduce((sum, row) => sum + (row.amount ?? 0), 0) * 100) / 100;
