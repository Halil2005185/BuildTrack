import { t } from '../../i18n';
import { Rich } from '../../i18n/rich';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { FilterSelect } from '../../components/list/FilterSelect';
import { Pager } from '../../components/list/Pager';
import { SearchField } from '../../components/list/SearchField';
import { usePageQuery } from '../../hooks/usePageQuery';
import { Modal } from '../../components/ui/Modal';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useCompanies, useCreateCompany, useDeleteCompany, useUpdateCompany } from '../../hooks/useCompanies';
import type { Company } from '../../types/company';
import { formatDate } from '../../utils/format';
import { count } from '../ai/numbers';
import { CredentialsBox, PasswordField } from '../accounts/PasswordTools';
import { fieldClass } from '../accounts/formHelpers';
import { PageIntro } from '../../components/ui/PageIntro';

// Platform admin: all companies using the app.
export function CompaniesPage() {
  const { query, change, filtered } = usePageQuery(['status']);
  const companies = useCompanies(query);
  const updateCompany = useUpdateCompany();
  const deleteCompany = useDeleteCompany();
  const [addOpen, setAddOpen] = useState(false);
  const [deleting, setDeleting] = useState<Company | null>(null);
  const [error, setError] = useState('');

  const lowNames = companies.data?.low ?? [];

  function setActive(company: Company, isActive: boolean) {
    setError('');
    updateCompany.mutate({ id: company.id, data: { isActive } }, { onError: (caught) => setError(getErrorMessage(caught)) });
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow={t('PLATFORM ADMIN')}
        title={t('Companies')}
        subtitle={t('Each company has its own projects and accounts, and can\'t see other companies. Create a company with its first company admin; that admin then adds their own team.')}
        action={<Button variant="primary" icon={<Plus size={16} aria-hidden />} onClick={() => setAddOpen(true)}>{t('Add company')}</Button>}
      />

      {lowNames.length > 0 && (
        <p role="status" className="m-0 rounded-md border border-danger-border bg-danger-light px-4 py-3 text-sm text-danger">{t('AI messages are running out for {0}.', lowNames.slice(0, 5).join(', ') + (lowNames.length > 5 ? ` ${t('and {0} more', lowNames.length - 5)}` : ''))}
        </p>
      )}

      <Panel title={t('All companies')}>
        {error && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{error}</p>}
        {companies.isPending && <LoadingState label={t('Loading companies…')} />}
        {companies.isError && <ErrorState error={companies.error} onRetry={() => void companies.refetch()} />}
        {companies.isSuccess && companies.data.total === 0 && !filtered && (
          <p className="m-0 py-6 text-center text-sm text-muted">{t('No companies yet. Use “Add company” to create the first one.')}</p>
        )}
        {companies.isSuccess && (filtered || companies.data.total > 5) && (
          <div className="mb-3 flex flex-wrap gap-2">
            <SearchField label={t('Search by name')} value={query.search} onSearch={(search) => change({ search })} className="sm:flex-[1_1_240px]" />
            <FilterSelect label={t('Status')} all={t('All companies')} value={query.status} onChange={(status) => change({ status })}
              options={[{ id: 'active', name: t('Active') }, { id: 'stopped', name: t('Stopped') }, { id: 'low', name: t('Few AI messages left') }]} />
          </div>
        )}
        {companies.isSuccess && companies.data.total === 0 && filtered && <p className="m-0 py-6 text-sm text-muted">{t('Nothing matches.')}</p>}
        {companies.isSuccess && companies.data.total > 0 && (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-2 [&_td]:py-3 [&_th]:border-b [&_th]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_th]:text-start [&_th]:text-[10px] [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted">
              <thead>
                <tr><th>{t('COMPANY')}</th><th>{t('ACCOUNTS')}</th><th>{t('PROJECTS')}</th><th>{t('AI MESSAGES LEFT')}</th><th>{t('STATUS')}</th><th>{t('CREATED')}</th><th /></tr>
              </thead>
              <tbody>
                {companies.data.companies.map((company) => (
                  <tr key={company.id} className={company.is_active ? '' : 'text-muted'}>
                    <td><Link className="font-semibold text-primary hover:text-brand hover:underline" to={`/admin/companies/${company.id}`}>{company.name}</Link></td>
                    <td className="font-mono text-xs tabular-nums">{count(company.account_count)}</td>
                    <td className="font-mono text-xs tabular-nums">{count(company.project_count)}</td>
                    <td className={`whitespace-nowrap font-mono text-xs tabular-nums ${company.ai.low ? 'font-bold text-danger' : ''}`}>
                      {company.ai.bought === 0 ? t('Off') : `${count(company.ai.left)}${company.ai.left === 0 ? t(' · used up') : company.ai.low ? t(' · low') : ''}`}
                    </td>
                    <td>
                      {company.is_active
                        ? <span className="inline-flex rounded-full border border-success-border bg-success-light px-2 py-0.5 text-[10px] font-semibold text-success">{t('Active')}</span>
                        : <span className="inline-flex rounded-full border border-danger-border bg-danger-light px-2 py-0.5 text-[10px] font-semibold text-danger">{t('Stopped')}</span>}
                    </td>
                    <td className="whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(company.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Link to={`/admin/companies/${company.id}`}><Button size="sm" tabIndex={-1}>{t('Manage')}</Button></Link>
                        {company.is_active
                          ? <Button size="sm" disabled={updateCompany.isPending} onClick={() => setActive(company, false)}>{t('Stop')}</Button>
                          : <Button size="sm" disabled={updateCompany.isPending} onClick={() => setActive(company, true)}>{t('Restart')}</Button>}
                        <Button size="sm" variant="danger" aria-label={t('Delete {0}', company.name)} title={t('Delete company')} onClick={() => setDeleting(company)}><Trash2 size={14} aria-hidden /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {companies.isSuccess && <Pager query={query} total={companies.data.total} onChange={change} />}
      </Panel>

      {addOpen && <AddCompanyDialog onClose={() => setAddOpen(false)} />}
      {deleting && (
        <ConfirmDialog
          title={t('Delete company')}
          isPending={deleteCompany.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteCompany.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        >
          <p><Rich text="Delete {0}?" values={[<strong>{deleting.name}</strong>]} /></p>
          <p className="rounded-md border border-danger-border bg-danger-light px-3 py-2 text-xs text-danger">
            {t('This permanently deletes its {0} account(s) and {1} project(s), with all their stages, costs and reports.', deleting.account_count, deleting.project_count)}
          </p>
          <p className="text-xs text-muted">{t('To block a company for a while, use “Stop” instead. This cannot be undone.')}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function AddCompanyDialog({ onClose }: { onClose: () => void }) {
  const createCompany = useCreateCompany();
  const [name, setName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adminPassword.length < 8) {
      setError(t('Password must be at least 8 characters.'));
      return;
    }
    try {
      await createCompany.mutateAsync({ name: name.trim(), adminName: adminName.trim(), adminEmail: adminEmail.trim(), adminPassword });
      setCreated(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  if (created) {
    return (
      <Modal title={t('Company created')} onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary"><Rich text="{0} is ready. Its company admin, {1}, can log in with:" values={[<strong>{name.trim()}</strong>, <strong>{adminName.trim()}</strong>]} /></p>
        <CredentialsBox email={adminEmail.trim().toLowerCase()} password={adminPassword} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>{t('Done')}</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title={t('Add company')} onClose={onClose} onSubmit={submit} submitLabel={createCompany.isPending ? t('Creating…') : t('Create company')} submitDisabled={createCompany.isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={fieldClass}><span>{t('Company name')}</span><input autoFocus required minLength={2} maxLength={150} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder={t('e.g. Al-Noor Construction')} /></label>
        <p className="m-0 border-t border-line pt-3.5 text-xs font-semibold text-primary">{t('First company admin')}{' '}<span className="font-normal text-muted">{t('(manages this company\'s accounts)')}</span></p>
        <label className={fieldClass}><span>{t('Full name')}</span><input required minLength={2} maxLength={100} value={adminName} onChange={(e) => { setAdminName(e.target.value); setError(''); }} placeholder={t('e.g. Ahmad Saleh')} /></label>
        <label className={fieldClass}><span>{t('Email (used to log in)')}</span><input required type="email" autoComplete="off" value={adminEmail} onChange={(e) => { setAdminEmail(e.target.value); setError(''); }} placeholder="name@company.com" /></label>
        <PasswordField label={t('Password')} value={adminPassword} onChange={(value) => { setAdminPassword(value); setError(''); }} />
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
