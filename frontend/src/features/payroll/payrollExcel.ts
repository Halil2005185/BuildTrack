import { t } from '../../i18n';
import type { PayrollRow } from '../../types/payroll';
import { monthName, totalOf } from './months';

type Style = { fontWeight?: 'bold' };
type Cell = ({ value: string; type: StringConstructor } & Style) | ({ value: number; type: NumberConstructor; format: string } & Style) | null;

const text = (value: string, bold = false): Cell => ({ value, type: String, ...(bold && { fontWeight: 'bold' as const }) });
const number = (value: number | null, format: string, bold = false): Cell => value === null ? null : { value, type: Number, format, ...(bold && { fontWeight: 'bold' as const }) };

/** The lines of the Excel file: real numbers, so they can be summed and changed there. */
export function payrollCells(company: string, month: string, currency: string, rows: PayrollRow[]): Cell[][] {
  return [
    [text(`${company} · ${t('Payroll')} ${monthName(month)}`, true)],
    [],
    [t('Employee'), t('Paid per'), t('Pay ({0})', currency), t('Days'), t('Half days in it'), t('Hours'), t('Days without check-out'), t('Total ({0})', currency)].map((title) => text(title, true)),
    ...rows.map((row) => [
      text(row.name),
      text(row.pay_type === null ? t('not set') : row.pay_type === 'DAY' ? t('day') : t('hour')),
      number(row.rate, '#,##0.00'),
      number(row.days, '0.0'),
      number(row.half_days, '0'),
      number(Math.round((row.minutes / 60) * 100) / 100, '0.00'),
      number(row.no_check_out, '0'),
      number(row.amount, '#,##0.00'),
    ]),
    [text(t('Total'), true), null, null, null, null, null, null, number(totalOf(rows), '#,##0.00', true)],
  ];
}

export async function downloadPayroll(company: string, month: string, currency: string, rows: PayrollRow[]) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');   // only loaded when it is needed
  await writeExcelFile(payrollCells(company, month, currency, rows), {
    sheet: month,
    columns: [28, 10, 12, 8, 14, 10, 22, 14].map((width) => ({ width })),
  }).toFile(`payroll-${month}.xlsx`);
}
