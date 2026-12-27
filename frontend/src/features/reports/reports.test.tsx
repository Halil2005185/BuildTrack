import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as projectsApi from '../../api/projects';
import * as reportsApi from '../../api/reports';
import * as stagesApi from '../../api/stages';
import { logInAs, person, show } from '../../test/render';
import type { Project } from '../../types/project';
import type { Report } from '../../types/report';
import { todayInput } from '../../utils/format';
import type { Stage } from '../../types/stage';
import { PrintReport } from './PrintReport';
import { progressLines } from './progressLines';
import { ReportList } from './ReportList';
import * as shrink from './shrinkPhoto';

vi.mock('../../api/projects');
vi.mock('../../api/reports');
vi.mock('../../api/stages');

const report = (changes: Partial<Report> = {}) => ({
  id: 'r1', project_id: 'p', stage_id: null, stage_type: null, author_id: person('ENGINEER').id, author_name: 'Lina', title: 'Slab poured', content: 'Done',
  report_date: todayInput(), created_at: '', updated_at: '', stageNameEn: 'General', stageNameAr: '', photo_ids: ['one', 'two'], ...changes,
}) satisfies Report;

const page = (...reports: Report[]) => ({ reports, total: reports.length, authors: [], stages: [] });

beforeEach(() => {
  logInAs('ENGINEER');
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(shrink, 'shrinkPhoto').mockImplementation(async (file) => file);
  vi.mocked(reportsApi.getPhoto).mockResolvedValue(new Blob());
  vi.mocked(reportsApi.getReports).mockResolvedValue(page(report()));
});

describe('photos of a report', () => {
  it('opens a photo big and goes to the next one', async () => {
    show(<ReportList projectId="p" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Open Slab poured, photo 1 of 2' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByAltText('Slab poured, photo 1 of 2')).toBeTruthy();
    await userEvent.click(dialog.getByRole('button', { name: 'Next photo' }));
    expect(await dialog.findByAltText('Slab poured, photo 2 of 2')).toBeTruthy();
  });

  it('keeps only the photos that were not sent, to try again', async () => {
    vi.mocked(reportsApi.addPhoto).mockRejectedValueOnce(new Error('no internet')).mockResolvedValue();
    show(<ReportList projectId="p" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add photos' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.upload(dialog.getByLabelText('Photos'), [new File(['1'], '1.jpg', { type: 'image/jpeg' }), new File(['2'], '2.jpg', { type: 'image/jpeg' })]);
    expect(await dialog.findByAltText('New photo 2')).toBeTruthy();
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByText('1 photo was not sent. Try again.')).toBeTruthy();
    expect(dialog.queryByAltText('New photo 2')).toBeNull();
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(reportsApi.addPhoto).toHaveBeenCalledTimes(3);
  });

  it('only the author can add photos', async () => {
    vi.mocked(reportsApi.getReports).mockResolvedValue(page(report({ author_id: 'someone-else' })));
    show(<ReportList projectId="p" />);
    await screen.findByText('Slab poured');
    expect(screen.queryByRole('button', { name: 'Add photos' })).toBeNull();
  });
});

describe('PDF report', () => {
  beforeEach(() => {
    vi.mocked(projectsApi.getProject).mockResolvedValue({ id: 'p', name: 'Garden Tower', location: 'Istanbul', client: 'Omar', floors: 3, buildings: 1, start_date: '2026-01-01', end_date: '2027-01-01' } as Project);
    vi.mocked(projectsApi.getProjectHealth).mockRejectedValue(new Error('none'));
    vi.mocked(stagesApi.getStages).mockResolvedValue({
      stages: [{ id: 's', building_name: 'Tower A', nameEn: 'Concrete', progress: 40, planned: 50, spent: 777 }],
      summary: { overallProgress: 40, plannedProgress: 50, budget: 1000, spent: 777 },
    } as unknown as Awaited<ReturnType<typeof stagesApi.getStages>>);
    vi.mocked(reportsApi.getReportsBetween).mockResolvedValue([report()]);
  });
  const open = () => show(<Routes><Route path="/projects/:projectId/reports/print" element={<PrintReport />} /><Route path="*" element={<p>The reports page</p>} /></Routes>, '/projects/p/reports/print');

  it('has the reports of the dates, and the costs only when they are asked for', async () => {
    open();
    expect(await screen.findByText('Slab poured')).toBeTruthy();
    const [, from, to] = vi.mocked(reportsApi.getReportsBetween).mock.lastCall!;
    expect(to).toBe(todayInput());
    expect(from < to).toBe(true);
    expect(screen.queryByText('$777')).toBeNull();
    expect(document.title).toMatch(/^Garden Tower - Progress report/);
    await userEvent.click(screen.getByLabelText('Costs'));
    expect(screen.getAllByText('$777').length).toBeGreaterThan(0);
  });

  it('is not for employees', async () => {
    logInAs('EMPLOYEE');
    open();
    expect(await screen.findByText('The reports page')).toBeTruthy();
    expect(stagesApi.getStages).not.toHaveBeenCalled();
  });
});

describe('progress over time', () => {
  it('plans from the dates of the stages, and counts floors from the day they were finished', () => {
    const stage = (changes: object) => ({ weight: 30, is_site: false, start_date: '2026-01-01', end_date: '2026-01-11', floors: [], ...changes }) as unknown as Stage;
    const floor = (doneAt: string | null) => ({ isDone: !!doneAt, doneAt });
    const lines = progressLines([
      stage({ floors: [floor('2026-01-03T10:00:00Z'), floor(null)] }),
      stage({ weight: 10, start_date: '2026-01-11', end_date: '2026-01-21', floors: [floor(null), floor(null)] }),
    ], 2, '2026-01-01', '2026-01-21', '2026-01-11');
    expect(lines.today).toBe(0.5);
    expect(lines.planned[30].y).toBeCloseTo(75);
    expect(lines.planned.at(-1)?.y).toBe(100);
    expect(lines.actual[0].y).toBe(0);
    expect(lines.actual.at(-1)?.y).toBeCloseTo(37.5);
  });
});
