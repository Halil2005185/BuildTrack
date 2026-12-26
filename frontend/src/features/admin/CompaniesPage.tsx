import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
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
  const companies = useCompanies();
  const updateCompany = useUpdateCompany();
  const deleteCompany = useDeleteCompany();
  const [addOpen, setAddOpen] = useState(false);
  const [deleting, setDeleting] = useState<Company | null>(null);
  const [error, setError] = useState('');

  const lowNames = (companies.data ?? []).filter((company) => company.ai.low).map((company) => company.name);

  function setActive(company: Company, isActive: boolean) {
    setError('');
    updateCompany.mutate({ id: company.id, data: { isActive } }, { onError: (caught) => setError(getErrorMessage(caught)) });
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow="PLATFORM ADMIN"
        title="Companies"
        subtitle="Each company has its own projects and accounts, and can't see other companies. Create a company with its first company admin; that admin then adds their own team."
        action={<Button variant="primary" icon={<Plus size={16} aria-hidden />} onClick={() => setAddOpen(true)}>Add company</Button>}
      />

      {lowNames.length > 0 && (
        <p role="status" className="m-0 rounded-md border border-danger-border bg-danger-light px-4 py-3 text-sm text-danger">
          AI messages are running out for {lowNames.join(', ')}.
        </p>
      )}

      <Panel title="All companies">
        {error && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{error}</p>}
        {companies.isPending && <LoadingState label="Loading companies…" />}
        {companies.isError && <ErrorState error={companies.error} onRetry={() => void companies.refetch()} />}
        {companies.isSuccess && companies.data.length === 0 && (
          <p className="m-0 py-6 text-center text-sm text-muted">No companies yet. Use “Add company” to create the first one.</p>
        )}
        {companies.isSuccess && companies.data.length > 0 && (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-2 [&_td]:py-3 [&_th]:border-b [&_th]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted">
              <thead>
                <tr><th>COMPANY</th><th className="text-right">ACCOUNTS</th><th className="text-right">PROJECTS</th><th>AI MESSAGES LEFT</th><th>STATUS</th><th>CREATED</th><th /></tr>
              </thead>
              <tbody>
                {companies.data.map((company) => (
                  <tr key={company.id} className={company.is_active ? '' : 'text-muted'}>
                    <td><Link className="font-semibold text-primary hover:text-brand hover:underline" to={`/admin/companies/${company.id}`}>{company.name}</Link></td>
                    <td className="text-right font-mono text-xs tabular-nums">{company.account_count}</td>
                    <td className="text-right font-mono text-xs tabular-nums">{company.project_count}</td>
                    <td className={`whitespace-nowrap font-mono text-xs tabular-nums ${company.ai.low ? 'font-bold text-danger' : ''}`}>
                      {company.ai.bought === 0 ? 'Off' : `${count(company.ai.left)}${company.ai.left === 0 ? ' · used up' : company.ai.low ? ' · low' : ''}`}
                    </td>
                    <td>
                      {company.is_active
                        ? <span className="inline-flex rounded-full border border-success-border bg-success-light px-2 py-0.5 text-[10px] font-semibold text-success">Active</span>
                        : <span className="inline-flex rounded-full border border-danger-border bg-danger-light px-2 py-0.5 text-[10px] font-semibold text-danger">Stopped</span>}
                    </td>
                    <td className="whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(company.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Link to={`/admin/companies/${company.id}`}><Button size="sm" tabIndex={-1}>Manage</Button></Link>
                        {company.is_active
                          ? <Button size="sm" disabled={updateCompany.isPending} onClick={() => setActive(company, false)}>Stop</Button>
                          : <Button size="sm" disabled={updateCompany.isPending} onClick={() => setActive(company, true)}>Restart</Button>}
                        <Button size="sm" variant="danger" aria-label={`Delete ${company.name}`} title="Delete company" onClick={() => setDeleting(company)}><Trash2 size={14} aria-hidden /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {addOpen && <AddCompanyDialog onClose={() => setAddOpen(false)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete company"
          isPending={deleteCompany.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteCompany.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        >
          <p>Delete <strong>{deleting.name}</strong>?</p>
          <p className="rounded-md border border-danger-border bg-danger-light px-3 py-2 text-xs text-danger">
            This permanently deletes its {deleting.account_count} account(s) and {deleting.project_count} project(s), with all their stages, costs and reports.
          </p>
          <p className="text-xs text-muted">To block a company for a while, use “Stop” instead. This cannot be undone.</p>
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
      setError('Password must be at least 8 characters.');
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
      <Modal title="Company created" onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary"><strong>{name.trim()}</strong> is ready. Its company admin, <strong>{adminName.trim()}</strong>, can log in with:</p>
        <CredentialsBox email={adminEmail.trim().toLowerCase()} password={adminPassword} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title="Add company" onClose={onClose} onSubmit={submit} submitLabel={createCompany.isPending ? 'Creating…' : 'Create company'} submitDisabled={createCompany.isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={fieldClass}><span>Company name</span><input autoFocus required minLength={2} maxLength={150} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="e.g. Al-Noor Construction" /></label>
        <p className="m-0 border-t border-line pt-3.5 text-xs font-semibold text-primary">First company admin <span className="font-normal text-muted">(manages this company's accounts)</span></p>
        <label className={fieldClass}><span>Full name</span><input required minLength={2} maxLength={100} value={adminName} onChange={(e) => { setAdminName(e.target.value); setError(''); }} placeholder="e.g. Ahmad Saleh" /></label>
        <label className={fieldClass}><span>Email (used to log in)</span><input required type="email" autoComplete="off" value={adminEmail} onChange={(e) => { setAdminEmail(e.target.value); setError(''); }} placeholder="name@company.com" /></label>
        <PasswordField label="Password" value={adminPassword} onChange={(value) => { setAdminPassword(value); setError(''); }} />
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
