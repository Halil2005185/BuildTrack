import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import * as accountsApi from '../../api/accounts';
import { logInAs, show } from '../../test/render';
import type { Account } from '../../types/account';
import { AccountsPanel } from './AccountsPanel';

vi.mock('../../api/accounts');

const person = (id: string, name: string, ai_used: number, ai_monthly_messages: number) =>
  ({ id, name, email: `${id}@example.com`, role: 'EMPLOYEE', company_id: 'c', company_name: 'Noor', is_active: true, created_at: '2026-12-25T10:00:00Z', ai_used, ai_monthly_messages, project_ids: [] }) satisfies Account;

beforeEach(() => {
  logInAs('COMPANY_ADMIN');
  vi.mocked(accountsApi.getAccounts).mockResolvedValue([person('a', 'Ali', 60, 60), person('b', 'Sami', 5, 60), person('c', 'Omar', 12, 5)]);
});

async function openFor(name: string) {
  show(<AccountsPanel />);
  await userEvent.click(await screen.findByRole('button', { name: `AI messages of ${name}` }));
  return within(screen.getByRole('dialog'));
}

it('shows who has used everything up, and gives more', async () => {
  const dialog = await openFor('Ali');
  expect(screen.getAllByText('Give more', { selector: 'td *' })).toHaveLength(2);   // Ali and Omar
  await userEvent.click(dialog.getByRole('button', { name: '+30' }));
  expect(dialog.getByRole('status').textContent).toMatch(/^30 left/);
  await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(accountsApi.updateAccount).toHaveBeenCalledWith('a', { aiMonthlyMessages: 90 }, undefined));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('starts the count again from 0, and keeps the limit', async () => {
  const dialog = await openFor('Ali');
  await userEvent.click(dialog.getByRole('button', { name: 'Reset to 0' }));
  await waitFor(() => expect(accountsApi.resetAiUsage).toHaveBeenCalledWith('a', undefined));
  expect(accountsApi.updateAccount).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('gives 10 more also when the limit is below what was used', async () => {
  const dialog = await openFor('Omar');
  await userEvent.click(dialog.getByRole('button', { name: '+10' }));
  expect(dialog.getByLabelText<HTMLInputElement>(/AI messages per month/).value).toBe('22');
});

it('sets any number', async () => {
  const dialog = await openFor('Sami');
  const field = dialog.getByLabelText(/AI messages per month/);
  await userEvent.clear(field);
  await userEvent.type(field, '0');
  expect(dialog.getByRole('status').textContent).toMatch(/off/);
  await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(accountsApi.updateAccount).toHaveBeenCalledWith('b', { aiMonthlyMessages: 0 }, undefined));
});
