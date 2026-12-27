import { describe, expect, it } from 'vitest';
import type { AppView } from '../components/layout/Sidebar';
import { canOpenView, viewFromPath, viewPath, viewSegments, type ProjectView } from './paths';

const projectViews = Object.keys(viewSegments) as ProjectView[];

describe('canOpenView', () => {
  const openFor = (role: Parameters<typeof canOpenView>[1]) => projectViews.filter((view) => canOpenView(view, role));

  it('gives employees only the reports, the plans and their attendance', () => {
    expect(openFor('EMPLOYEE')).toEqual(['reports', 'plans', 'attendance']);
  });
  it('hides the attendance from the project owner', () => {
    expect(openFor('OWNER')).toEqual(projectViews.filter((view) => view !== 'attendance'));
  });
  it('opens everything for engineers and company admins', () => {
    expect(openFor('ENGINEER')).toEqual(projectViews);
    expect(openFor('COMPANY_ADMIN')).toEqual(projectViews);
  });
});

describe('addresses', () => {
  it('finds the page of every address it makes', () => {
    for (const view of ['overview', 'team', 'payroll', 'companies', ...projectViews] as AppView[]) {
      expect(viewFromPath(viewPath(view, 'some-id'))).toBe(view);
    }
  });
  it('knows the page of one building', () => {
    expect(viewFromPath('/projects/some-id/management/site')).toBe('management');
  });
});
