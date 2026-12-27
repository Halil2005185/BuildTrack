import { t } from '../../i18n';
import { LanguagePicker } from '../../i18n/LanguagePicker';
import { useState } from 'react';
import { Icon, type IconName } from '../ui/Icon';
import { Button } from '../ui/Button';

export interface SidebarProject {
  id: string;
  name: string;
}

export interface SidebarUser {
  name: string;
  role: string;
  company_name?: string | null;
}

const roleNames: Record<string, string> = {
  ADMIN: t('PLATFORM ADMIN'),
  COMPANY_ADMIN: t('COMPANY ADMIN'),
  ENGINEER: t('ENGINEER'),
  EMPLOYEE: t('EMPLOYEE'),
  OWNER: t('OWNER'),
};

export type AppView = 'overview' | 'team' | 'payroll' | 'companies' | 'buildings' | 'model' | 'estimation' | 'management' | 'reports' | 'plans' | 'attendance' | 'alerts';

interface SidebarProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  projects: SidebarProject[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  user: SidebarUser | null;
  onLogout: () => void;
  /** Show the links to Team and Payroll (company admins only). */
  showTeam?: boolean;
  /** Project pages this user can open. */
  canOpen: (view: AppView) => boolean;
  /** Platform admin: only the Companies page, no projects. */
  platformAdmin?: boolean;
}

type NavItem = { id: AppView; label: string; icon: IconName };

const overviewItem: NavItem = { id: 'overview', label: t('All projects'), icon: 'grid' };
const teamItem: NavItem = { id: 'team', label: t('Team'), icon: 'users' };
const payrollItem: NavItem = { id: 'payroll', label: t('Payroll'), icon: 'money' };
const companiesItem: NavItem = { id: 'companies', label: t('Companies'), icon: 'grid' };
const projectItems: NavItem[] = [
  { id: 'buildings', label: t('Buildings'), icon: 'building' },
  { id: 'model', label: t('3D model'), icon: 'cube' },
  { id: 'estimation', label: t('Cost & quantity estimation'), icon: 'estimate' },
  { id: 'management', label: t('Project management'), icon: 'management' },
  { id: 'reports', label: t('Reports'), icon: 'reports' },
  { id: 'plans', label: t('Plans'), icon: 'plan' },
  { id: 'attendance', label: t('Attendance'), icon: 'qr' },
  { id: 'alerts', label: t('Alerts'), icon: 'alerts' },
];

function NavigationItem({
  item,
  active,
  mobile = false,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  mobile?: boolean;
  onNavigate: (view: AppView) => void;
}) {
  const activeStyle = active
    ? "bg-brand-light before:absolute before:inset-y-1 before:start-0 before:w-1 before:rounded-e-sm before:bg-brand before:content-['']"
    : 'bg-transparent hover:bg-surface-subtle';

  return (
    <button
      className={`relative flex cursor-pointer items-center rounded-md border-0 text-start font-semibold text-primary transition-colors duration-150 ${mobile ? 'min-h-11 w-full gap-2.5 px-2.5 text-sm' : 'min-h-10 w-full gap-3 px-3 text-sm'} ${activeStyle}`}
      type="button"
      onClick={() => onNavigate(item.id)}
      aria-current={active ? 'page' : undefined}
    >
      <Icon name={item.icon} size={18} className="shrink-0" />
      <span className={mobile ? 'leading-tight' : 'whitespace-nowrap'}>{item.label}</span>
    </button>
  );
}

function ProjectSelector({
  projects,
  activeProjectId,
  onSelectProject,
  mobile = false,
}: {
  projects: SidebarProject[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  mobile?: boolean;
}) {
  return (
    <div className={mobile ? 'relative w-full' : 'relative mx-1'}>
      <select
        className={`w-full cursor-pointer appearance-none rounded-md border border-line bg-surface-subtle py-0 pe-8 ps-3 text-primary ${mobile ? 'h-11 text-base' : 'h-9'}`}
        aria-label={t('Active project')}
        value={activeProjectId ?? ''}
        onChange={(event) => onSelectProject(event.target.value)}
      >
        {projects.length === 0 && <option value="">{t('No projects yet')}</option>}
        {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
      </select>
      <Icon name="chevron" size={15} className={`pointer-events-none absolute end-2 ${mobile ? 'top-3.5' : 'top-2.5'}`} />
    </div>
  );
}

function UserBox({ user, onLogout, mobile = false }: { user: SidebarUser | null; onLogout: () => void; mobile?: boolean }) {
  if (!user) return null;
  return (
    <div className={mobile ? 'mt-2 flex items-center justify-between gap-2 border-t border-line pt-3 pb-1' : 'mt-auto border-t border-line px-4.5 py-4'}>
      <div className="min-w-0">
        <div className="overflow-hidden text-ellipsis whitespace-nowrap text-sm font-semibold text-primary">{user.name}</div>
        <div className="mt-1 text-[10px] leading-none font-bold tracking-[.08em] text-muted">{roleNames[user.role] ?? user.role}</div>
        {user.company_name && <div className="mt-1 overflow-hidden text-ellipsis whitespace-nowrap text-xs text-muted">{user.company_name}</div>}
      </div>
      <div className={mobile ? 'flex items-center gap-2' : 'mt-3 flex items-center gap-2'}><Button size="sm" className="min-h-9" onClick={onLogout}>{t('Log out')}</Button><LanguagePicker /></div>
    </div>
  );
}

export function Sidebar({ view, onNavigate, projects, activeProjectId, onSelectProject, user, onLogout, showTeam = false, canOpen, platformAdmin = false }: SidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pages = projectItems.filter((item) => canOpen(item.id));

  // The platform admin only manages companies.
  if (platformAdmin) {
    return (
      <aside className="relative flex h-screen w-60 flex-col border-e border-line bg-surface max-[900px]:block max-[900px]:h-auto max-[900px]:w-full max-[900px]:border-e-0 max-[900px]:border-b max-[900px]:border-line">
        <div className="h-2 flex-[0_0_8px] bg-[repeating-linear-gradient(130deg,var(--color-brand)_0_12px,var(--color-primary)_12px_24px)] max-[900px]:h-1.5" />
        <div className="px-4.5 pt-6 pb-4.5 max-[900px]:px-3 max-[900px]:pt-4 max-[900px]:pb-3">
          <div className="text-xl leading-none font-extrabold tracking-[-.035em] text-primary max-[900px]:text-base">SITEBOARD</div>
          <div className="mt-2.5 whitespace-nowrap text-[10px] tracking-[.08em] text-muted">{t('PLATFORM ADMIN')}</div>
        </div>
        <nav className="px-2 pb-3 max-[900px]:flex max-[900px]:items-center max-[900px]:justify-between max-[900px]:px-3" aria-label={t('Main navigation')}>
          <NavigationItem item={companiesItem} active={view === 'companies'} onNavigate={onNavigate} />
          <div className="hidden max-[900px]:block"><UserBox user={user} onLogout={onLogout} mobile /></div>
        </nav>
        <div className="contents max-[900px]:hidden"><UserBox user={user} onLogout={onLogout} /></div>
      </aside>
    );
  }

  return (
    <aside className="relative flex h-screen w-60 flex-col border-e border-line bg-surface max-[900px]:block max-[900px]:h-auto max-[900px]:w-full max-[900px]:border-e-0 max-[900px]:border-b max-[900px]:border-line">
      <div className="h-2 flex-[0_0_8px] bg-[repeating-linear-gradient(130deg,var(--color-brand)_0_12px,var(--color-primary)_12px_24px)] max-[900px]:h-1.5" />
      <div className="px-4.5 pt-6 pb-4.5 max-[900px]:hidden">
        <div className="text-xl leading-none font-extrabold tracking-[-.035em] text-primary">SITEBOARD</div>
        <div className="mt-2.5 whitespace-nowrap text-[10px] tracking-[.08em] text-muted">{t('SMART CONSTRUCTION MANAGER')}</div>
      </div>

      <nav className="px-2 pb-3 max-[900px]:hidden" aria-label={t('Main navigation')}>
        <div className="mt-2.5 mx-1 mb-2 text-[10px] leading-none font-bold tracking-[.08em] text-muted">{t('COMPANY')}</div>
        <NavigationItem item={overviewItem} active={view === overviewItem.id} onNavigate={onNavigate} />
        {showTeam && <NavigationItem item={teamItem} active={view === teamItem.id} onNavigate={onNavigate} />}
        {showTeam && <NavigationItem item={payrollItem} active={view === payrollItem.id} onNavigate={onNavigate} />}

        <div className="mt-4.5 mx-1 mb-2 text-[10px] leading-none font-bold tracking-[.08em] text-muted">{t('PROJECT')}</div>
        <ProjectSelector projects={projects} activeProjectId={activeProjectId} onSelectProject={onSelectProject} />

        <div className="mt-2">
          {pages.map((item) => (
            <NavigationItem key={item.id} item={item} active={view === item.id} onNavigate={onNavigate} />
          ))}
        </div>
      </nav>

      {/* Phone and tablet: one line, and the pages behind the menu button. */}
      <div className="hidden items-center gap-2 px-3 py-2 max-[900px]:flex">
        <div className="shrink-0 text-base leading-none font-extrabold tracking-[-.035em] text-primary">SITEBOARD</div>
        <div className="min-w-0 flex-1"><ProjectSelector projects={projects} activeProjectId={activeProjectId} onSelectProject={onSelectProject} mobile /></div>
        <button type="button" aria-label={menuOpen ? t('Close menu') : t('Open menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-line bg-surface text-primary"><Icon name={menuOpen ? 'close' : 'menu'} size={22} /></button>
      </div>
      {menuOpen && (
        <nav className="hidden max-h-[calc(100dvh-64px)] overflow-y-auto border-t border-line px-3 py-2 max-[900px]:block" aria-label={t('Mobile navigation')}>
          <div className="grid grid-cols-2 gap-1 max-[360px]:grid-cols-1">
            {[...pages, overviewItem, ...(showTeam ? [teamItem, payrollItem] : [])].map((item) => (
              <NavigationItem key={item.id} item={item} active={view === item.id} mobile onNavigate={(next) => { setMenuOpen(false); onNavigate(next); }} />
            ))}
          </div>
          <UserBox user={user} onLogout={onLogout} mobile />
        </nav>
      )}

      <div className="contents max-[900px]:hidden">
        <UserBox user={user} onLogout={onLogout} />
      </div>
    </aside>
  );
}

