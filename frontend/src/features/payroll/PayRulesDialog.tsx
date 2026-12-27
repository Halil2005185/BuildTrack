import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { Modal } from '../../components/ui/Modal';
import { fieldClass } from '../../components/ui/fieldClass';
import { useSetPayRules } from '../../hooks/usePayroll';
import type { PayrollRules } from '../../types/payroll';

/** What counts as half a day and as a whole day, for who is paid per day. */
export function PayRulesDialog({ rules, onClose }: { rules: PayrollRules; onClose: () => void }) {
  const save = useSetPayRules();
  const [half, setHalf] = useState(String(rules.halfDayBelow / 60));
  const [none, setNone] = useState(String(rules.noPayBelow / 60));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await save.mutateAsync({ halfDayBelow: Math.round(Number(half) * 60), noPayBelow: Math.round(Number(none) * 60) });
      onClose();
    } catch {
      // shown below
    }
  }

  const field = { type: 'number', inputMode: 'decimal', min: 0, max: 24, step: 0.25, required: true } as const;
  return (
    <Modal title={t('Rules for a day')} onClose={onClose} onSubmit={submit} submitLabel={save.isPending ? t('Saving…') : t('Save')} submitDisabled={save.isPending}>
      <p className="mt-0 mb-4 text-sm text-muted">{t('For employees who are paid per day.')}</p>
      <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
        <label className={fieldClass}><span>{t('Not paid below (hours)')}</span><input {...field} value={none} onChange={(event) => setNone(event.target.value)} /></label>
        <label className={fieldClass}><span>{t('Half a day below (hours)')}</span><input {...field} value={half} onChange={(event) => setHalf(event.target.value)} /></label>
      </div>
      <p className="mt-3 mb-0 text-xs text-muted">{t('Everything longer is a whole day. The rules count for all months that are not closed.')}</p>
      {save.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(save.error)}</p>}
    </Modal>
  );
}
