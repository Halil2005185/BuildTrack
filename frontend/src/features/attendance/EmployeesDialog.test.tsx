import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import * as employeesApi from '../../api/projectEmployees';
import { logInAs, show } from '../../test/render';
import { EmployeesDialog } from './EmployeesDialog';

vi.mock('../../api/projectEmployees');

const names = ['Ali', 'Sami', 'Omar', 'Zaid', 'Hasan', 'Yusuf', 'Samer'];

it('saves who is on the project; a search doesn’t lose the others', async () => {
  logInAs('ENGINEER');
  vi.mocked(employeesApi.getProjectEmployees).mockImplementation(async (_project, { search }) => {
    const found = names.filter((name) => name.toLowerCase().includes(search ?? ''));
    return { employees: found.slice(0, 1).map((name) => ({ id: name, name, on_project: false })), total: found.length };   // pages of one person
  });
  vi.mocked(employeesApi.getProjectEmployeeIds).mockImplementation(async (_project, { chosen, search }) => (chosen ? ['Ali', 'Zaid'] : names.filter((name) => name.toLowerCase().includes(search ?? ''))));
  const close = vi.fn();
  show(<EmployeesDialog projectId="p" onClose={close} />);
  await userEvent.click(await screen.findByLabelText('Ali'));   // off
  await userEvent.type(screen.getByLabelText('Search by name'), 'sam');
  await userEvent.click(await screen.findByRole('checkbox', { name: /All who match \(2\)/ }));   // also Samer, on the next page
  await screen.findByText('Selected: 3');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(vi.mocked(employeesApi.setProjectEmployees).mock.lastCall).toEqual(['p', ['Zaid', 'Sami', 'Samer']]);
});
