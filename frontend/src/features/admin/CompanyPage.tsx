import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useCompany, useUpdateCompany } from '../../hooks/useCompanies';
import type { Company } from '../../types/company';
import { AiPackagePanel } from '../ai/AiPackagePanel';
import { AccountsPanel } from '../accounts/AccountsPanel';
import { fieldClass } from '../accounts/formHelpers';
import { PageIntro } from '../../components/ui/PageIntro';

// Platform admin: one company and its accounts.
export function CompanyPage() {
  const { companyId = '' } = useParams();
  const company = useCompany(companyId);
  const updateCompany = useUpdateCompany();
  const [renaming, setRenaming] = useState(false);
  const [error, setError] = useState('');

  const back = <Link className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary" to="/admin"><ArrowLeft size={14} className="rtl:-scale-x-100" aria-hidden />{t('All companies')}</Link>;

  if (company.isPending) return <div className="flex flex-col gap-5">{back}<LoadingState label={t('Loading company…')} /></div>;
  if (company.isError) return <div className="flex flex-col gap-5">{back}<ErrorState error={company.error} onRetry={() => void company.refetch()} /></div>;

  const data = company.data;
  function setActive(isActive: boolean) {
    setError('');
    updateCompany.mutate({ id: data.id, data: { isActive } }, {
      onSuccess: () => void company.refetch(),
      onError: (caught) => setError(getErrorMessage(caught)),
    });
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      {back}
      <PageIntro
        eyebrow={t('PLATFORM ADMIN · COMPANY')}
        title={data.name}
        subtitle={t('{0} account(s) · {1} project(s) · {2}', data.account_count, data.project_count, data.is_active ? t('Active') : t('Stopped: nobody in this company can log in'))}
        action={
          <div className="flex gap-2">
            <Button icon={<Pencil size={14} aria-hidden />} onClick={() => setRenaming(true)}>{t('Rename')}</Button>
            {data.is_active
              ? <Button variant="danger" disabled={updateCompany.isPending} onClick={() => setActive(false)}>{t('Stop company')}</Button>
              : <Button variant="primary" disabled={updateCompany.isPending} onClick={() => setActive(true)}>{t('Restart company')}</Button>}
          </div>
        }
      />
      {error && <p className="m-0 text-xs text-danger" role="alert">{error}</p>}
      <AiPackagePanel company={data} />
      <AccountsPanel companyId={data.id} />
      {renaming && <RenameDialog company={data} onClose={() => { setRenaming(false); void company.refetch(); }} />}
    </div>
  );
}

function RenameDialog({ company, onClose }: { company: Company; onClose: () => void }) {
  const updateCompany = useUpdateCompany();
  const [name, setName] = useState(company.name);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await updateCompany.mutateAsync({ id: company.id, data: { name: name.trim() } });
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal title={t('Rename company')} onClose={onClose} onSubmit={submit} submitLabel={updateCompany.isPending ? t('Saving…') : t('Save')} submitDisabled={updateCompany.isPending}>
      <label className={fieldClass}><span>{t('Company name')}</span><input autoFocus required minLength={2} maxLength={150} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} /></label>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
