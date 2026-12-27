import { language, t } from '../../i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { setCurrency } from '../../api/companies';
import { getErrorMessage } from '../../api/client';
import { Panel } from '../../components/ui/Panel';
import { fieldClass } from '../../components/ui/fieldClass';
import { useAuthStore } from '../../store/authStore';

const common = ['USD', 'EUR', 'TRY', 'SYP', 'SAR', 'AED', 'QAR', 'KWD', 'JOD', 'IQD', 'EGP', 'GBP'];
const names = new Intl.DisplayNames(language, { type: 'currency' });
const others = Intl.supportedValuesOf('currency').filter((code) => !common.includes(code));
const option = (code: string) => <option key={code} value={code}>{code} · {names.of(code)}</option>;

/** The currency of all amounts of the company. */
export function CurrencyPanel() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: setCurrency,
    onSuccess: (_, currency) => {
      if (user) setUser({ ...user, company_currency: currency });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });   // the alerts have amounts in their text
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  return (
    <Panel title={t('Currency')} description={t('For all costs, budgets and pay of your company. Changing it only changes the sign: the amounts are not converted.')}>
      <label className={`max-w-md ${fieldClass}`}>
        <span className="sr-only">{t('Currency')}</span>
        <select value={user?.company_currency ?? 'USD'} disabled={save.isPending} onChange={(event) => save.mutate(event.target.value)}>
          <optgroup label={t('Common')}>{common.map(option)}</optgroup>
          <optgroup label={t('All')}>{others.map(option)}</optgroup>
        </select>
      </label>
      {save.isSuccess && <p className="mt-2 mb-0 text-xs text-success" role="status">{t('Saved')}</p>}
      {save.isError && <p className="mt-2 mb-0 text-xs text-danger" role="alert">{getErrorMessage(save.error)}</p>}
    </Panel>
  );
}
