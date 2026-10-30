import type { AppView } from '../components/layout/Sidebar';

export type ProjectView = Exclude<AppView, 'overview'>;

// URL segment for each project page: /projects/:projectId/<segment>
export const viewSegments: Record<ProjectView, string> = {
  estimation: 'estimate',
  management: 'management',
  reports: 'reports',
  alerts: 'alerts',
};

export function viewPath(view: AppView, projectId?: string | null): string {
  if (view === 'overview') return '/';
  const segment = viewSegments[view];
  return projectId ? `/projects/${projectId}/${segment}` : `/${segment}`;
}

export function viewFromPath(pathname: string): AppView {
  const last = pathname.split('/').filter(Boolean).pop();
  const match = (Object.entries(viewSegments) as [ProjectView, string][]).find(([, segment]) => segment === last);
  return match ? match[0] : 'overview';
}
