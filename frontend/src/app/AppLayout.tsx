import { useState } from 'react';
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import type { AppView } from '../components/layout/Sidebar';
import { ProjectDialog } from '../features/projects/ProjectDialog';
import { useProjects } from '../hooks/useProjects';
import { useCanEdit, useIsCompanyAdmin, useIsPlatformAdmin } from '../hooks/useCanEdit';
import { logout } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import type { Project } from '../types/project';
import { canOpenView, viewFromPath, viewPath } from './paths';
import type { LayoutContext } from './layoutContext';

type DialogState = { mode: 'new' } | { mode: 'edit'; project: Project } | null;

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const canEdit = useCanEdit();
  const isCompanyAdmin = useIsCompanyAdmin();
  const isPlatformAdmin = useIsPlatformAdmin();
  const projects = useProjects();
  const [dialog, setDialog] = useState<DialogState>(null);

  const view = viewFromPath(location.pathname);
  const urlProjectId = matchPath('/projects/:projectId/*', location.pathname)?.params.projectId;

  // Remember the last project opened, so the selector keeps it while on "All projects".
  const [lastProjectId, setLastProjectId] = useState<string | null>(urlProjectId ?? null);
  if (urlProjectId && urlProjectId !== lastProjectId) setLastProjectId(urlProjectId);

  const list = projects.data ?? [];
  const activeProjectId =
    urlProjectId ?? (list.some((project) => project.id === lastProjectId) ? lastProjectId : list[0]?.id ?? null);

  function goTo(nextView: AppView, projectId?: string) {
    navigate(viewPath(nextView, projectId ?? activeProjectId));
  }

  function selectProject(projectId: string) {
    setLastProjectId(projectId);
    if (view !== 'overview') navigate(viewPath(view, projectId));
  }

  const context: LayoutContext = {
    openCreateProject: canEdit ? () => setDialog({ mode: 'new' }) : undefined,
    openEditProject: (project) => setDialog({ mode: 'edit', project }),
    goTo,
  };

  return (
    <>
      <AppShell
        view={view}
        onNavigate={(nextView) => goTo(nextView)}
        projects={list}
        activeProjectId={activeProjectId}
        onSelectProject={selectProject}
        user={user}
        onLogout={logout}
        showTeam={isCompanyAdmin}
        canOpen={(page) => canOpenView(page, user?.role)}
        platformAdmin={isPlatformAdmin}
      >
        <Outlet context={context} />
      </AppShell>
      {dialog && (
        <ProjectDialog
          project={dialog.mode === 'edit' ? dialog.project : undefined}
          onClose={() => setDialog(null)}
          onSaved={(saved) => {
            if (dialog.mode === 'new') navigate(viewPath('buildings', saved.id));   // next step: add the buildings
          }}
        />
      )}
    </>
  );
}
