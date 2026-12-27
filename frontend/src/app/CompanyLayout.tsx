import { locale, t } from '../i18n';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { logout } from '../api/auth';
import { LanguagePicker } from '../i18n/LanguagePicker';
import { Button } from '../components/ui/Button';
import { ProjectDialog } from '../features/projects/ProjectDialog';
import { useCanEdit, useIsCompanyAdmin } from '../hooks/useCanEdit';
import { useAuthStore } from '../store/authStore';
import type { Project } from '../types/project';
import type { LayoutContext } from './layoutContext';
import { viewPath } from './paths';

type DialogState = { mode: 'new' } | { mode: 'edit'; project: Project } | null;

const roleNames: Record<string, string> = {
  COMPANY_ADMIN: t('Company admin'),
  ENGINEER: t('Engineer'),
  EMPLOYEE: t('Employee'),
  OWNER: t('Owner'),
};

// Company pages without the sidebar: All projects (the page after login), Team and Payroll.
// The sidebar only appears inside a project.
export function CompanyLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const canEdit = useCanEdit();
  const isCompanyAdmin = useIsCompanyAdmin();
  const [dialog, setDialog] = useState<DialogState>(null);

  const context: LayoutContext = {
    openCreateProject: canEdit ? () => setDialog({ mode: 'new' }) : undefined,
    openEditProject: (project) => setDialog({ mode: 'edit', project }),
    goTo: (view, projectId) => navigate(viewPath(view, projectId)),
  };

  const tab = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-sm font-semibold no-underline ${isActive ? 'bg-brand-light text-primary' : 'text-muted hover:bg-surface-subtle hover:text-primary'}`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="h-1.5 bg-[repeating-linear-gradient(130deg,var(--color-brand)_0_12px,var(--color-primary)_12px_24px)]" />
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3 max-sm:gap-x-2 max-sm:gap-y-1.5 max-sm:px-3 max-sm:py-2">
          <div>
            <div className="text-lg leading-none font-extrabold tracking-[-.035em] text-primary">SITEBOARD</div>
            {user?.company_name && <div className="mt-1 text-xs text-muted">{user.company_name}</div>}
          </div>
          <nav className="flex gap-1 max-sm:order-last max-sm:w-full" aria-label={t('Company navigation')}>
            <NavLink to="/" end className={tab}>{t('All projects')}</NavLink>
            {isCompanyAdmin && <NavLink to="/team" className={tab}>{t('Team')}</NavLink>}
            {isCompanyAdmin && <NavLink to="/payroll" className={tab}>{t('Payroll')}</NavLink>}
          </nav>
          {user && (
            <div className="ms-auto flex items-center gap-3">
              <div className="text-end max-sm:hidden">
                <div className="text-sm font-semibold text-primary">{user.name}</div>
                <div className="text-[10px] font-bold tracking-[.08em] text-muted">{(roleNames[user.role] ?? user.role).toLocaleUpperCase(locale)}</div>
              </div>
              <LanguagePicker />
              <Button size="sm" className="min-h-9" onClick={logout}>{t('Log out')}</Button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1800px] px-6 pt-6 pb-24 max-sm:px-3 max-sm:pt-4">
        <Outlet context={context} />
      </main>

      {dialog && (
        <ProjectDialog
          project={dialog.mode === 'edit' ? dialog.project : undefined}
          onClose={() => setDialog(null)}
          onSaved={(saved) => {
            // A new project opens straight away.
            if (dialog.mode === 'new') navigate(viewPath('buildings', saved.id));   // next step: add the buildings
          }}
        />
      )}
    </div>
  );
}
