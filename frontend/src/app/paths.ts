import type { AppView } from '../components/layout/Sidebar';
import type { UserRole } from '../store/authStore';

export type ProjectView = Exclude<AppView, 'overview' | 'team' | 'payroll' | 'companies'>;

// URL segment for each project page: /projects/:projectId/<segment>
export const viewSegments: Record<ProjectView, string> = {
  buildings: 'buildings',
  model: '3d',
  estimation: 'estimate',
  management: 'management',
  reports: 'reports',
  plans: 'plans',
  attendance: 'attendance',
  alerts: 'alerts',
};

/** Employees are site workers: inside a project they only have the reports, the plans and their attendance. The client doesn't see the attendance. */
export function canOpenView(view: AppView, role?: UserRole): boolean {
  if (role === 'EMPLOYEE') return view === 'overview' || view === 'reports' || view === 'plans' || view === 'attendance';
  return role !== 'OWNER' || view !== 'attendance';
}

export function viewPath(view: AppView, projectId?: string | null): string {
  if (view === 'overview') return '/';
  if (view === 'team') return '/team';
  if (view === 'payroll') return '/payroll';
  if (view === 'companies') return '/admin';
  const segment = viewSegments[view];
  return projectId ? `/projects/${projectId}/${segment}` : `/${segment}`;
}

export function viewFromPath(pathname: string): AppView {
  if (pathname === '/team') return 'team';
  if (pathname === '/payroll') return 'payroll';
  if (pathname.startsWith('/admin')) return 'companies';
  // /projects/:projectId/<segment>/... or /<segment>
  const parts = pathname.split('/').filter(Boolean);
  const segment = parts[0] === 'projects' ? parts[2] : parts[0];
  const match = (Object.entries(viewSegments) as [ProjectView, string][]).find(([, s]) => s === segment);
  return match ? match[0] : 'overview';
}
