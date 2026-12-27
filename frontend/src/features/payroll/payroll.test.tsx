import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import * as payrollApi from '../../api/payroll';
import { logInAs, show } from '../../test/render';
import type { PayrollRow } from '../../types/payroll';
import { money, moveMonth, thisMonth } from './months';
import { payrollCells } from './payrollExcel';
import { PayrollPage } from './PayrollPage';

vi.mock('../../api/payroll');

const rows: PayrollRow[] = [
  { user_id: 'a', name: 'Ali', days: 20, minutes: 9600, no_check_out: 0, pay_type: 'DAY', rate: 50.5, amount: 1010 },
  { user_id: 'b', name: 'Sami', days: 3, minutes: 750, no_check_out: 1, pay_type: 'HOUR', rate: 10, amount: 125 },
  { user_id: 'c', name: 'Omar', days: 2, minutes: 960, no_check_out: 0, pay_type: null, rate: null, amount: null },
  { user_id: null, name: 'Gone', days: 1, minutes: 480, no_check_out: 0, pay_type: null, rate: null, amount: null },
];

it('shows the total, and what is missing', async () => {
  logInAs('COMPANY_ADMIN');
  vi.mocked(payrollApi.getPayroll).mockResolvedValue(rows);
  show(<PayrollPage />);
  expect(await screen.findByText('1,135.00')).toBeTruthy();
  expect(screen.getByText(/2 people worked but have no pay set/)).toBeTruthy();
  expect(screen.getByText(/1 day has no check-out/)).toBeTruthy();
  expect(screen.queryByLabelText('Select Gone')).toBeNull();
});

it('sets the pay of several employees together', async () => {
  logInAs('COMPANY_ADMIN');
  vi.mocked(payrollApi.getPayroll).mockResolvedValue(rows);
  show(<PayrollPage />);
  await userEvent.click(await screen.findByLabelText('Select Sami'));
  await userEvent.click(screen.getByLabelText('Select Omar'));
  await userEvent.click(screen.getByRole('button', { name: 'Set the pay' }));
  const dialog = within(screen.getByRole('dialog'));
  await userEvent.click(dialog.getByLabelText('Per day'));
  await userEvent.type(dialog.getByLabelText('Pay for one day'), '75.5');
  await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(vi.mocked(payrollApi.setPayRates).mock.lastCall?.[0]).toEqual({ month: thisMonth(), userIds: ['b', 'c'], payType: 'DAY', rate: 75.5 }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('is only for the company admin', () => {
  logInAs('ENGINEER');
  show(<PayrollPage />);
  expect(screen.getByText(/Only the company admin/)).toBeTruthy();
  expect(payrollApi.getPayroll).not.toHaveBeenCalled();
});

it('puts real numbers and the total in the Excel file', () => {
  const cells = payrollCells('Noor', '2026-12', rows);
  expect(cells[3].map((cell) => cell?.value)).toEqual(['Ali', 'day', 50.5, 20, 160, 0, 1010]);
  expect(cells.at(-1)?.at(-1)?.value).toBe(1135);
});

it('moves over the new year', () => {
  expect([moveMonth('2026-12', 1), moveMonth('2027-01', -1), moveMonth('2026-05', -1)]).toEqual(['2027-01', '2026-12', '2026-04']);
  expect(money(1250.5)).toBe('1,250.50');
});
