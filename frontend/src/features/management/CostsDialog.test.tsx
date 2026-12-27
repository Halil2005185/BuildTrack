import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import * as stagesApi from '../../api/stages';
import { logInAs, show } from '../../test/render';
import type { Stage, StageCost } from '../../types/stage';
import { CostsDialog } from './CostsDialog';

vi.mock('../../api/stages');

const cost = (id: string, amount: number, created_by: string): StageCost =>
  ({ id, stage_id: 's', amount, note: null, cost_date: '2026-12-01', created_by, created_by_name: created_by, created_at: '' });

it('engineers delete only their own costs, after asking', async () => {
  logInAs('ENGINEER');
  vi.mocked(stagesApi.getStageCosts).mockResolvedValue({ costs: [cost('mine', 100, 'ENGINEER'), cost('other', 250, 'Lina')], total: 350 });
  show(<CostsDialog projectId="p" stage={{ id: 's', nameEn: 'Concrete' } as Stage} canEdit onAdd={vi.fn()} onClose={vi.fn()} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Delete the cost of $100.00' }));
  expect(screen.queryByRole('button', { name: 'Delete the cost of $250.00' })).toBeNull();
  expect(stagesApi.deleteCost).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(stagesApi.deleteCost).toHaveBeenCalledWith('p', 's', 'mine'));
});
