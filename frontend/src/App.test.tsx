import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import * as authApi from './api/auth';
import { api } from './api/client';
import type { UserRole } from './store/authStore';
import { logInAs, person } from './test/render';

vi.mock('./api/auth');

// The whole app with a small fake server.
const project = { id: 'p1', name: 'Garden Tower', location: 'Istanbul', client: 'Client', floors: 3, buildings: 1, start_date: '2026-01-01', end_date: '2027-01-01' };
const answers: Record<string, unknown> = {
  '/projects': { projects: [project] },
  '/projects/p1': { project },
  '/projects/p1/reports': { reports: [{ id: 'r1', title: 'Slab poured', content: 'Done', report_date: '2026-03-01', author_id: 'x', author_name: 'Lina', stage_name_en: null, photo_ids: [] }], total: 1, authors: [], stages: [] },
  '/projects/p1/attendance/me': { records: [] },
};
const asked: string[] = [];

function open(role: UserRole | null, path: string) {
  if (role) {
    logInAs(role);
    vi.mocked(authApi.fetchMe).mockResolvedValue(person(role));
  }
  window.history.pushState({}, '', path);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><App /></QueryClientProvider>);
}

const menu = async () => within(await screen.findByRole('navigation', { name: 'Main navigation' })).getAllByRole('button').map((b) => b.textContent);

describe('App', () => {
  beforeEach(() => {
    asked.length = 0;
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      asked.push(url);
      if (!(url in answers)) throw new Error(`Not allowed: ${url}`);
      return { data: answers[url] };
    });
  });

  it('asks to log in first', async () => {
    open(null, '/projects/p1/reports');
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
    expect(asked).toEqual([]);
  });

  it('shows employees only the reports, the plans and their attendance', async () => {
    open('EMPLOYEE', '/projects/p1/reports');
    expect(await screen.findByText('Slab poured')).toBeTruthy();
    expect((await menu()).filter((label) => label !== 'All projects')).toEqual(['Reports', 'Plans', 'Attendance']);
    expect(screen.queryByRole('button', { name: 'Publish report' })).toBeNull();
    // Nothing about money or progress is even asked for.
    expect(asked.filter((url) => !(url in answers))).toEqual([]);
  });

  it.each(['management', 'estimate', 'buildings', '3d', 'alerts'])('sends employees from /%s to the reports', async (page) => {
    open('EMPLOYEE', `/projects/p1/${page}`);
    expect(await screen.findByText('Slab poured')).toBeTruthy();
    expect(window.location.pathname).toBe('/projects/p1/reports');
  });

  it('starts employees on their projects, with the scan button', async () => {
    open('EMPLOYEE', '/');
    expect(await screen.findByText('Garden Tower')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Scan QR code' })).toBeTruthy();
  });

  it('shows the engineer all pages of a project', async () => {
    open('ENGINEER', '/projects/p1/reports');
    expect(await menu()).toEqual(expect.arrayContaining(['Buildings', '3D model', 'Project management', 'Reports', 'Attendance', 'Alerts']));
  });

  it('hides the attendance from the project owner', async () => {
    open('OWNER', '/projects/p1/reports');
    expect(await menu()).not.toContain('Attendance');
  });
});
