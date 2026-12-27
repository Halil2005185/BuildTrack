import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import * as plansApi from '../../api/plans';
import * as projectsApi from '../../api/projects';
import type { UserRole } from '../../store/authStore';
import { logInAs, show } from '../../test/render';
import type { Project } from '../../types/project';
import { PlansPage } from './PlansPage';

vi.mock('../../api/plans');
vi.mock('../../api/projects');

beforeEach(() => {
  vi.mocked(projectsApi.getProject).mockResolvedValue({ id: 'p', name: 'Garden Tower' } as Project);
  vi.mocked(plansApi.getPlans).mockResolvedValue([{ id: 'one', name: 'Ground floor', size: 2_500_000, uploaded_by_name: 'Lina', created_at: '2026-12-27T10:00:00Z' }]);
});

function open(role: UserRole) {
  logInAs(role);
  show(<Routes><Route element={<Outlet context={{}} />}><Route path="/projects/:projectId/plans" element={<PlansPage />} /></Route></Routes>, '/projects/p/plans');
}

it('opens a plan in a tab that was made before asking the server', async () => {
  const tab = { location: { assign: vi.fn() }, close: vi.fn() };
  const openTab = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  vi.mocked(plansApi.getPlanLink).mockImplementation(async () => { expect(openTab).toHaveBeenCalled(); return 'http://site/plans/key'; });
  open('EMPLOYEE');
  await userEvent.click(await screen.findByRole('button', { name: /Ground floor/ }));
  await waitFor(() => expect(tab.location.assign).toHaveBeenCalledWith('http://site/plans/key'));
  expect(screen.queryByRole('button', { name: 'Add plan' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Delete Ground floor' })).toBeNull();
});

it('uploads a PDF under the name that was written', async () => {
  open('ENGINEER');
  const file = new File(['%PDF-'], 'A-101.pdf', { type: 'application/pdf' });
  await userEvent.upload(await screen.findByLabelText('PDF file'), file);
  const dialog = within(screen.getByRole('dialog'));
  const name = dialog.getByLabelText<HTMLInputElement>('Name');
  expect(name.value).toBe('A-101');
  await userEvent.clear(name);
  await userEvent.type(name, 'First floor');
  await userEvent.click(dialog.getByRole('button', { name: 'Add plan' }));
  await waitFor(() => expect(plansApi.uploadPlan).toHaveBeenCalledWith('p', 'First floor', file, expect.any(Function)));
});
