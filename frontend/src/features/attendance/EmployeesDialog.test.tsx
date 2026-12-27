import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import * as employeesApi from '../../api/projectEmployees';
import { logInAs, show } from '../../test/render';
import { EmployeesDialog } from './EmployeesDialog';

vi.mock('../../api/projectEmployees');

it('saves who is on the project; a search doesn’t lose the others', async () => {
  logInAs('ENGINEER');
  vi.mocked(employeesApi.getProjectEmployees).mockResolvedValue(['Ali', 'Sami', 'Omar', 'Zaid', 'Hasan', 'Yusuf', 'Karim'].map((name) => ({ id: name, name, on_project: name === 'Ali' || name === 'Zaid' })));
  const close = vi.fn();
  show(<EmployeesDialog projectId="p" onClose={close} />);
  await userEvent.click(await screen.findByLabelText('Zaid'));   // off
  await userEvent.type(screen.getByLabelText('Search by name'), 'sam');
  await userEvent.click(screen.getByRole('checkbox', { name: /^All/ }));   // only Sami is shown
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(vi.mocked(employeesApi.setProjectEmployees).mock.lastCall).toEqual(['p', ['Ali', 'Sami']]);
});
