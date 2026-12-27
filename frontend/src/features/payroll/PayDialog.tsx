import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { Modal } from '../../components/ui/Modal';
import { fieldClass } from '../../components/ui/fieldClass';
import { useSetPayRates } from '../../hooks/usePayroll';
import type { PayrollRow, PayType } from '../../types/payroll';
import { monthName } from './months';

const types: { id: PayType; label: string; text: string }[] = [
  { id: 'DAY', label: t('Per day'), text: 'A short day is half a day, see “Rules for a day”. A day without check-out is not paid until you write the time.' },
  { id: 'HOUR', label: t('Per hour'), text: 'The time between check-in and check-out is paid. A day without check-out is not paid until you write the time.' },
];

/** How some employees are paid, from this month on. */
export function PayDialog({ month, people, onClose, onSaved }: { month: string; people: PayrollRow[]; onClose: () => void; onSaved: () => void }) {
  const save = useSetPayRates();
  const [type, setType] = useState<PayType>(people[0].pay_type ?? 'DAY');
  const [rate, setRate] = useState(people.length === 1 && people[0].rate !== null ? String(people[0].rate) : '');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await save.mutateAsync({ month, userIds: people.map((person) => person.user_id!), payType: type, rate: Number(rate) });
      onSaved();
    } catch {
      // shown below
    }
  }

  return (
    <Modal title={t('Set the pay')} onClose={onClose} onSubmit={submit} submitLabel={save.isPending ? t('Saving…') : t('Save')} submitDisabled={save.isPending}>
      <p className="mt-0 mb-4 text-sm font-semibold break-words text-primary">
        {people.slice(0, 3).map((person) => person.name).join(', ')}{people.length > 3 && ` ${t('and {0} more', people.length - 3)}`}
      </p>
      <fieldset className="m-0 mb-4 grid min-w-0 grid-cols-2 gap-2 border-0 p-0">
        <legend className="mb-1.5 p-0 text-xs font-semibold text-muted">{t('Paid')}</legend>
        {types.map(({ id, label }) => (
          <label key={id} className="grid min-h-11 cursor-pointer place-items-center rounded-md border border-line text-sm font-semibold text-primary has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
            <input type="radio" name="pay-type" className="sr-only" checked={type === id} onChange={() => setType(id)} />
            {label}
          </label>
        ))}
      </fieldset>
      <label className={fieldClass}>
        <span>{type === 'DAY' ? t('Pay for one day') : t('Pay for one hour')}</span>
        <input autoFocus required type="number" inputMode="decimal" min={0} max={9999999} step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} />
      </label>
      <p className="mt-2 mb-0 text-xs leading-normal text-muted">{types.find(({ id }) => id === type)!.text}</p>
      <p className="mt-2 mb-0 text-xs leading-normal text-muted">{t('It counts from {0} on. The months before don’t change.', monthName(month))}</p>
      {save.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(save.error)}</p>}
    </Modal>
  );
}
