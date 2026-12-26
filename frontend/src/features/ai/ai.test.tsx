import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as aiApi from '../../api/ai';
import * as chatApi from '../../api/chat';
import * as projectsApi from '../../api/projects';
import { Link } from 'react-router-dom';
import { logInAs, show } from '../../test/render';
import type { Company } from '../../types/company';
import type { Project } from '../../types/project';
import { HelpChat } from '../help/HelpChat';
import { AiNotice } from './AiNotice';
import { AiPackagePanel } from './AiPackagePanel';
import { dollars } from './numbers';

vi.mock('../../api/ai');
vi.mock('../../api/chat');
vi.mock('../../api/projects');

describe('help chat with AI', () => {
  beforeEach(() => logInAs('ENGINEER'));

  async function ask(question: string) {
    show(<HelpChat />);
    await userEvent.click(screen.getByRole('button', { name: 'Help' }));
    await waitFor(() => expect(chatApi.getChatStatus).toHaveBeenCalled());
    const chat = within(screen.getByRole('dialog', { name: 'Help' }));
    if ((await vi.mocked(chatApi.getChatStatus).mock.results[0].value).enabled) await chat.findByText(/Answers by Claude/);
    await userEvent.type(chat.getByLabelText('Your question'), `${question}{Enter}`);
    return chat;
  }

  it('shows the answer of the AI and the messages that are left', async () => {
    vi.mocked(chatApi.getChatStatus).mockResolvedValue({ enabled: true, name: 'Claude', left: 12, voice: false });
    vi.mocked(chatApi.askChat).mockResolvedValue('Four floors are done.');
    const chat = await ask('how many floors are done');
    expect(await chat.findByText('Four floors are done.')).toBeTruthy();
    expect(chat.getByText(/12 messages left/)).toBeTruthy();
  });

  it('gives a ready answer and the reason when the messages are used up', async () => {
    vi.mocked(chatApi.getChatStatus).mockResolvedValue({ enabled: true, name: 'Claude', left: 0, voice: false });
    vi.mocked(chatApi.askChat).mockRejectedValue(new Error('The AI messages of your company are used up.'));
    const chat = await ask('how do i upload an ifc file');
    expect(await chat.findByText('The AI messages of your company are used up.')).toBeTruthy();
    expect(chat.getByText(/Under “Model file”/)).toBeTruthy();
  });

  it('has its own chat for every project', async () => {
    vi.mocked(chatApi.getChatStatus).mockResolvedValue({ enabled: true, name: 'Claude', left: 12, voice: false });
    vi.mocked(chatApi.askChat).mockResolvedValue('The owner is Omar.');
    vi.mocked(projectsApi.getProject).mockImplementation(async (id) => ({ id, name: id === 'one' ? 'Garden Tower' : 'Sea Villa' }) as Project);
    show(<><Link to="/projects/two/reports">Other project</Link><HelpChat /></>, '/projects/one/reports');
    await userEvent.click(screen.getByRole('button', { name: 'Help' }));
    expect(await screen.findByText(/ask me about Garden Tower/)).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Your question'), 'who is the owner{Enter}');
    expect(await screen.findByText('The owner is Omar.')).toBeTruthy();
    expect(vi.mocked(chatApi.askChat).mock.lastCall?.[0].projectId).toBe('one');

    await userEvent.click(screen.getByText('Other project'));
    expect(await screen.findByText(/ask me about Sea Villa/)).toBeTruthy();
    expect(screen.queryByText('The owner is Omar.')).toBeNull();
    await userEvent.type(screen.getByLabelText('Your question'), 'and here{Enter}');
    await screen.findByText('The owner is Omar.');
    expect(vi.mocked(chatApi.askChat).mock.lastCall?.[0]).toMatchObject({ projectId: 'two', history: [] });
  });

  it('doesn’t ask the AI without a package', async () => {
    vi.mocked(chatApi.getChatStatus).mockResolvedValue({ enabled: false, name: null, left: null, voice: false });
    const chat = await ask('how do i upload an ifc file');
    expect(await chat.findByText(/Under “Model file”/)).toBeTruthy();
    expect(chatApi.askChat).not.toHaveBeenCalled();
  });
});

describe('AI packages', () => {
  const company = { id: 'c', name: 'Noor', ai: { bought: 1000, used: 400, left: 600, low: false, paid: 10, cost: 0.4 } } as Company;

  it('shows the profit and adds a package', async () => {
    vi.mocked(aiApi.getAiPackages).mockResolvedValue([{ id: '1', messages: 1000, price: 10, created_at: '2026-12-26T10:00:00Z' }]);
    show(<AiPackagePanel company={company} />);
    expect(screen.getByText('$9.60')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Add package' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.clear(dialog.getByLabelText('Messages'));
    await userEvent.type(dialog.getByLabelText('Messages'), '500');
    await userEvent.click(dialog.getByRole('button', { name: 'Add package' }));
    await waitFor(() => expect(aiApi.addAiPackage).toHaveBeenCalledWith('c', { messages: 500, price: 10 }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('warns the company admin only when it is needed', () => {
    const { rerender } = show(<AiNotice balance={{ bought: 1000, used: 400, left: 600, low: false }} />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<AiNotice balance={{ bought: 1000, used: 850, left: 150, low: true }} />);
    expect(screen.getByRole('status').textContent).toContain('150');
  });

  it('doesn’t show a tiny cost as nothing', () => {
    expect([0, 0.001, 9.6].map(dollars)).toEqual(['$0.00', '<$0.01', '$9.60']);
  });
});
