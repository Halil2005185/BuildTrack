import { Panel } from '../../components/ui/Panel';
import { useIsCompanyAdmin } from '../../hooks/useCanEdit';
import { useAuthStore } from '../../store/authStore';
import { PageIntro } from '../../components/ui/PageIntro';
import { AccountsPanel } from './AccountsPanel';

// Company admin: manage the accounts of their own company.
export function TeamPage() {
  const isCompanyAdmin = useIsCompanyAdmin();
  const companyName = useAuthStore((state) => state.user?.company_name);

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="COMPANY"
        title={companyName ? `${companyName} · Team` : 'Team'}
        subtitle="Add the engineers, site workers and clients of your company, and manage their logins. If someone forgets their password, reset it here."
      />
      {isCompanyAdmin
        ? <AccountsPanel />
        : <Panel><p className="m-0 text-sm text-muted">Only the company admin can manage accounts.</p></Panel>}
    </div>
  );
}
