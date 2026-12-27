import { t } from '../../i18n';
import { useState } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useCloseMonth, useOpenMonth } from '../../hooks/usePayroll';
import type { Payroll } from '../../types/payroll';
import { formatDate } from '../../utils/format';
import { monthName, thisMonth } from './months';

/** Closing keeps the numbers as they were paid. */
export function CloseMonth({ month, payroll, disabled }: { month: string; payroll: Payroll; disabled: boolean }) {
  const close = useCloseMonth();
  const open = useOpenMonth();
  const [asking, setAsking] = useState(false);
  const { closed } = payroll;
  const action = closed ? open : close;

  return (
    <>
      <Button disabled={disabled} icon={closed ? <LockOpen size={16} aria-hidden /> : <Lock size={16} aria-hidden />} onClick={() => setAsking(true)}>{closed ? t('Open the month again') : t('Close the month')}</Button>
      {asking && (
        <ConfirmDialog title={closed ? t('Open {0} again', monthName(month)) : t('Close {0}', monthName(month))} confirmLabel={closed ? t('Open again') : t('Close the month')} pendingLabel={t('Saving…')} variant="primary" isPending={action.isPending}
          onClose={() => setAsking(false)}
          onConfirm={async () => { await action.mutateAsync(month); setAsking(false); }}>
          {closed
            ? <p>{t('The numbers saved on {0} are removed, and the month is calculated from the attendance as it is now.', formatDate(closed.at))}</p>
            : <p>{t('Do this when you have paid. The numbers stay as they are now, also when the attendance, the pay or a project changes later.')}</p>}
          {!closed && month === thisMonth() && <p className="text-warning">{t('This month is not over. The days after today would not be in it.')}</p>}
        </ConfirmDialog>
      )}
    </>
  );
}
