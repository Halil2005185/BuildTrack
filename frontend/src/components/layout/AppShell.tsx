import type { ReactNode } from 'react';
import { Sidebar, type AppView, type SidebarProject, type SidebarUser } from './Sidebar';

interface AppShellProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  projects: SidebarProject[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  user: SidebarUser | null;
  onLogout: () => void;
  showTeam?: boolean;
  canOpen: (view: AppView) => boolean;
  platformAdmin?: boolean;
  children: ReactNode;
}

export function AppShell(props: AppShellProps) {
  const { children, ...shellProps } = props;

  return (
    <div className="min-h-screen">
      <div className="fixed top-0 bottom-0 left-0 z-40 w-60 max-[900px]:sticky max-[900px]:bottom-auto max-[900px]:right-0 max-[900px]:z-20 max-[900px]:w-full">
        <Sidebar {...shellProps} />
      </div>
      <div className="ml-60 min-h-screen max-[900px]:ml-0">
        <main className="mx-auto w-full max-w-[1800px] px-6 pt-6 pb-24 max-[900px]:px-5 max-[900px]:pt-5 max-sm:px-3 max-sm:pt-4">{children}</main>
      </div>
    </div>
  );
}

