import { Panel } from '../../components/ui/Panel';
import { useAiBalance } from '../../hooks/useAi';
import { useIsCompanyAdmin } from '../../hooks/useCanEdit';
import { useAuthStore } from '../../store/authStore';
import { PageIntro } from '../../components/ui/PageIntro';
import { AiMeter } from '../ai/AiMeter';
import { AiNotice } from '../ai/AiNotice';
import { AccountsPanel } from './AccountsPanel';
import { CurrencyPanel } from './CurrencyPanel';

// Company admin: manage the accounts of their own company.
export function TeamPage() {
  const isCompanyAdmin = useIsCompanyAdmin();
  const ai = useAiBalance(isCompanyAdmin);
  const companyName = useAuthStore((state) => state.user?.company_name);

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="COMPANY"
        title={companyName ? `${companyName} · Team` : 'Team'}
        subtitle="Add the engineers, site workers and clients of your company, and manage their logins. If someone forgets their password, reset it here."
      />
      <AiNotice balance={ai.data} />
      {ai.data && ai.data.bought > 0 && (
        <Panel title="AI messages" description="Shared by everyone in the company. Below you set how many each person may use per month.">
          <div className="max-w-md"><AiMeter balance={ai.data} /></div>
        </Panel>
      )}
      {isCompanyAdmin
        ? <><AccountsPanel /><CurrencyPanel /></>
        : <Panel><p className="m-0 text-sm text-muted">Only the company admin can manage accounts.</p></Panel>}
    </div>
  );
}
