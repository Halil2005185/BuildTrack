import { useOutletContext } from 'react-router-dom';
import type { AppView } from '../components/layout/Sidebar';
import type { Project } from '../types/project';

export interface LayoutContext {
  /** undefined for OWNER accounts (read-only) */
  openCreateProject?: () => void;
  openEditProject: (project: Project) => void;
  goTo: (view: AppView, projectId?: string) => void;
}

export function useLayout() {
  return useOutletContext<LayoutContext>();
}
