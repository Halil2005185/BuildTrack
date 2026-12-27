import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { fieldClass } from '../../components/ui/fieldClass';
import { Modal } from '../../components/ui/Modal';
import { Panel } from '../../components/ui/Panel';
import { useAddAiPackage, useAiPackages } from '../../hooks/useAi';
import type { Company } from '../../types/company';
import { formatDate } from '../../utils/format';
import { AiMeter } from './AiMeter';
import { count, dollars } from './numbers';

const PACKAGE = { messages: '1000', price: '10' };

// Platform admin: the AI messages of one company, what it paid and what it costs.
export function AiPackagePanel({ company }: { company: Company }) {
  const { ai } = company;
  const packages = useAiPackages(company.id);
  const [adding, setAdding] = useState(false);

  return (
    <Panel
      title={t('AI messages')}
      description={ai.bought === 0 ? t('The AI is off for this company until you add a package. The ready answers work without it.') : undefined}
      action={<Button variant="primary" size="sm" icon={<Plus size={14} aria-hidden />} onClick={() => setAdding(true)}>{t('Add package')}</Button>}
    >
      {ai.bought > 0 && (
        <div className="mb-5 grid grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] items-end gap-5 max-md:grid-cols-3">
          <div className="max-md:col-span-3"><AiMeter balance={ai} /></div>
          <Amount label={t('Paid')} value={dollars(ai.paid)} />
          <Amount label={t('Estimated cost')} value={dollars(ai.cost)} />
          <Amount label={t('Profit')} value={dollars(ai.paid - ai.cost)} />
        </div>
      )}
      {packages.isError && <p className="m-0 text-xs text-danger" role="alert">{getErrorMessage(packages.error)}</p>}
      {packages.isSuccess && packages.data.length > 0 && (
        <table className="w-full border-collapse text-sm text-primary [&_td]:border-t [&_td]:border-line [&_td]:py-2.5 [&_th]:py-2 [&_th]:text-start [&_th]:text-xs [&_th]:font-semibold [&_th]:text-muted">
          <thead><tr><th>{t('Package added')}</th><th className="!text-end">{t('Messages')}</th><th className="!text-end">{t('Price')}</th></tr></thead>
          <tbody>
            {packages.data.map((row) => (
              <tr key={row.id}>
                <td>{formatDate(row.created_at)}</td>
                <td className="text-end tabular-nums">{count(row.messages)}</td>
                <td className="text-end tabular-nums">{dollars(row.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {adding && <AddPackageDialog company={company} onClose={() => setAdding(false)} />}
    </Panel>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="m-0 text-xs text-muted">{label}</p>
      <p className="mt-0.5 mb-0 text-xl font-bold tabular-nums text-primary">{value}</p>
    </div>
  );
}

function AddPackageDialog({ company, onClose }: { company: Company; onClose: () => void }) {
  const add = useAddAiPackage(company.id);
  const [messages, setMessages] = useState(PACKAGE.messages);
  const [price, setPrice] = useState(PACKAGE.price);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await add.mutateAsync({ messages: Number(messages), price: Number(price) });
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Modal title={t('Add AI package · {0}', company.name)} onClose={onClose} onSubmit={submit} submitLabel={add.isPending ? t('Adding…') : t('Add package')} submitDisabled={add.isPending}>
      <div className="grid grid-cols-2 gap-3.5">
        <label className={fieldClass}><span>{t('Messages')}</span><input autoFocus required type="number" inputMode="numeric" min={1} max={1000000} step={1} value={messages} onChange={(e) => setMessages(e.target.value)} /></label>
        <label className={fieldClass}><span>{t('Price in USD')}</span><input required type="number" inputMode="decimal" min={0} max={100000} step={0.01} value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      </div>
      <p className="mt-3.5 mb-0 text-xs leading-normal text-muted">{t('Add it after the company has paid you. The messages are added to the {0} that are left, and they don\'t expire. A package can\'t be removed later.', count(company.ai.left))}</p>
      {add.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(add.error)}</p>}
    </Modal>
  );
}
