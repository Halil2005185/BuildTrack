import { Rich } from '../../i18n/rich';
import { plural, t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { KeyRound, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { CheckList } from '../../components/ui/CheckList';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { Panel } from '../../components/ui/Panel';
import { FilterSelect } from '../../components/list/FilterSelect';
import { Pager } from '../../components/list/Pager';
import { SearchField } from '../../components/list/SearchField';
import { usePageQuery } from '../../hooks/usePageQuery';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAccounts, useCreateAccount, useDeleteAccount, useResetAiUsage, useResetPassword, useUpdateAccount } from '../../hooks/useAccounts';
import { useProjects } from '../../hooks/useProjects';
import { useAuthStore } from '../../store/authStore';
import { roleDescriptions, roleLabels, type Account, type CompanyRole } from '../../types/account';
import { formatDate } from '../../utils/format';
import { CredentialsBox, PasswordField } from './PasswordTools';
import { fieldClass } from './formHelpers';

const roles = Object.keys(roleLabels) as CompanyRole[];
const aiUsedUp = (account: Account) => account.ai_monthly_messages > 0 && account.ai_used >= account.ai_monthly_messages;

// The accounts of one company: list, add, edit, stop / restart, reset password, delete.
// companyId: set when the platform admin manages a company; empty for a company admin's own team.
export function AccountsPanel({ companyId }: { companyId?: string }) {
  const myId = useAuthStore((state) => state.user?.id);
  const { query, change, filtered } = usePageQuery(companyId ? ['role', 'status'] : ['role', 'status', 'project']);
  const accounts = useAccounts(query, companyId);
  const projects = useProjects(!companyId);
  const updateAccount = useUpdateAccount(companyId);
  const deleteAccount = useDeleteAccount(companyId);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [aiFor, setAiFor] = useState<Account | null>(null);
  const [resetFor, setResetFor] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [error, setError] = useState('');

  function setActive(account: Account, isActive: boolean) {
    setError('');
    updateAccount.mutate({ id: account.id, data: { isActive } }, { onError: (caught) => setError(getErrorMessage(caught)) });
  }

  return (
    <Panel
      title={t('Accounts')}
      description={t('Everyone here logs in with their email and password, and only sees this company\'s data.')}
      action={<Button variant="primary" size="sm" icon={<Plus size={14} aria-hidden />} onClick={() => setAddOpen(true)}>{t('Add account')}</Button>}
    >
      {error && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{error}</p>}
      {accounts.isPending && <LoadingState label={t('Loading accounts…')} />}
      {accounts.isError && <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />}
      {accounts.isSuccess && (filtered || accounts.data.total > 5) && (
        <div className="mb-3 flex flex-wrap gap-2">
          <SearchField label={t('Search by name or email')} value={query.search} onSearch={(search) => change({ search })} className="sm:flex-[1_1_240px]" />
          <FilterSelect label={t('Role')} all={t('All roles')} value={query.role} onChange={(role) => change({ role })} options={roles.map((id) => ({ id, name: roleLabels[id] }))} />
          <FilterSelect label={t('Status')} all={t('Active and stopped')} value={query.status} onChange={(status) => change({ status })} options={[{ id: 'active', name: t('Active') }, { id: 'stopped', name: t('Stopped') }]} />
          {!companyId && <FilterSelect label={t('Project')} all={t('All projects')} value={query.project} onChange={(project) => change({ project })} options={projects.data ?? []} />}
        </div>
      )}
      {accounts.isSuccess && (
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-2 [&_td]:py-3 [&_th]:border-b [&_th]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_th]:text-start [&_th]:text-[10px] [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted">
            <thead>
              <tr><th>{t('NAME')}</th><th>{t('EMAIL')}</th><th>{t('ROLE')}</th><th>{t('STATUS')}</th><th>{t('AI THIS MONTH')}</th><th>{t('ADDED')}</th><th /></tr>
            </thead>
            <tbody>
              {accounts.data.accounts.map((account) => {
                const isMe = account.id === myId;
                return (
                  <tr key={account.id} className={account.is_active ? '' : 'text-muted'}>
                    <td className="font-semibold">{account.name}{isMe && <span className="ms-1.5 text-xs font-normal text-muted">{t('(you)')}</span>}</td>
                    <td className="text-muted">{account.email}</td>
                    <td className="whitespace-nowrap">{roleLabels[account.role]}{account.role === 'EMPLOYEE' && <span className={`block text-xs ${account.project_ids.length ? 'text-muted' : 'text-warning'}`}>{account.project_ids.length === 0 ? t('No project') : plural(account.project_ids.length, '1 project', '{0} projects')}</span>}</td>
                    <td>
                      {account.is_active
                        ? <span className="inline-flex rounded-full border border-success-border bg-success-light px-2 py-0.5 text-[10px] font-semibold text-success">{t('Active')}</span>
                        : <span className="inline-flex rounded-full border border-danger-border bg-danger-light px-2 py-0.5 text-[10px] font-semibold text-danger">{t('Stopped')}</span>}
                    </td>
                    <td className="whitespace-nowrap">
                      <button type="button" onClick={() => setAiFor(account)} aria-label={t('AI messages of {0}', account.name)} title={t('Change how many AI messages this person may use')}
                        className={`inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 font-mono text-xs tabular-nums ${aiUsedUp(account) ? 'border-danger-border bg-danger-light !text-danger' : 'border-line bg-surface !text-primary hover:bg-surface-subtle'}`}>
                        {account.ai_monthly_messages === 0 ? t('Off') : t('{0} of {1}', account.ai_used, account.ai_monthly_messages)}
                        {aiUsedUp(account) ? <span className="font-sans font-semibold">{t('Give more')}</span> : <Pencil size={12} aria-hidden />}
                      </button>
                    </td>
                    <td className="whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(account.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" aria-label={t('Edit {0}', account.name)} title={t('Edit name, role, projects and AI messages')} onClick={() => setEditing(account)}><Pencil size={14} aria-hidden /></Button>
                        <Button size="sm" aria-label={t('Reset password of {0}', account.name)} title={t('Reset password')} onClick={() => setResetFor(account)}><KeyRound size={14} aria-hidden /></Button>
                        {!isMe && (
                          account.is_active
                            ? <Button size="sm" disabled={updateAccount.isPending} onClick={() => setActive(account, false)}>{t('Stop')}</Button>
                            : <Button size="sm" disabled={updateAccount.isPending} onClick={() => setActive(account, true)}>{t('Restart')}</Button>
                        )}
                        {!isMe && <Button size="sm" variant="danger" aria-label={t('Delete {0}', account.name)} title={t('Delete account')} onClick={() => setDeleting(account)}><Trash2 size={14} aria-hidden /></Button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {accounts.data.accounts.length === 0 && <p className="m-0 p-3 text-sm text-muted">{t('Nothing matches.')}</p>}
          <Pager query={query} total={accounts.data.total} onChange={change} />
        </div>
      )}

      {addOpen && <AddAccountDialog companyId={companyId} onClose={() => setAddOpen(false)} />}
      {editing && <EditAccountDialog companyId={companyId} account={editing} isMe={editing.id === myId} onClose={() => setEditing(null)} />}
      {aiFor && <AiMessagesDialog companyId={companyId} account={aiFor} onClose={() => setAiFor(null)} />}
      {resetFor && <ResetPasswordDialog companyId={companyId} account={resetFor} onClose={() => setResetFor(null)} />}
      {deleting && (
        <ConfirmDialog
          title={t('Delete account')}
          isPending={deleteAccount.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteAccount.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        >
          <p><Rich text="Delete the account of {0} ({1})?" values={[<strong>{deleting.name}</strong>, deleting.email]} /></p>
          <p className="text-xs text-muted">{t('They can\'t log in anymore. Projects they created stay with the company, and the floors, costs, reports and attendance they recorded are kept, and they stay in the payroll of the months they worked. To block someone for a while, use “Stop” instead. This cannot be undone.')}</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function RoleSelect({ value, onChange, disabled }: { value: CompanyRole; onChange: (role: CompanyRole) => void; disabled?: boolean }) {
  return (
    <label className={fieldClass}>
      <span>{t('Role')}</span>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as CompanyRole)}>
        {roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
      </select>
      <small className="font-normal text-muted">{roleDescriptions[value]}</small>
    </label>
  );
}

/** The projects an employee sees. Not for the platform admin: they don't see the projects of a company. */
function ProjectsField({ chosen, onChange }: { chosen: ReadonlySet<string>; onChange: (chosen: ReadonlySet<string>) => void }) {
  const projects = useProjects();
  return (
    <div>
      <p className="mt-0 mb-1.5 text-xs font-semibold text-muted">{t('Projects this employee sees')}</p>
      {projects.isPending ? <LoadingState label={t('Loading projects…')} /> : projects.isError ? <ErrorState error={projects.error} onRetry={() => void projects.refetch()} /> : (
        <CheckList label={t('Projects')} items={projects.data} chosen={chosen} onChange={onChange} empty={t('No projects yet. You can choose them later.')} />
      )}
    </div>
  );
}

function AiLimitField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className={fieldClass}>
      <span>{t('AI messages per month')}</span>
      <input required type="number" inputMode="numeric" min={0} max={100000} step={1} value={value} onChange={(e) => onChange(e.target.value)} />
      <small className="font-normal text-muted">{t('They are taken from the company\'s package. 0 turns the AI off for this person.')}</small>
    </label>
  );
}

/** Give one person more AI messages, for example when theirs are used up in the middle of the month. */
function AiMessagesDialog({ companyId, account, onClose }: { companyId?: string; account: Account; onClose: () => void }) {
  const updateAccount = useUpdateAccount(companyId);
  const resetUsage = useResetAiUsage(companyId);
  const busy = updateAccount.isPending || resetUsage.isPending;
  const [limit, setLimit] = useState(String(account.ai_monthly_messages));
  const [error, setError] = useState('');
  const left = Math.max(0, Number(limit) - account.ai_used);

  // "+10" must always give 10 more, also when the limit was set below what is already used.
  const add = (more: number) => {
    setError('');
    setLimit((now) => String(Math.min(100_000, Math.max(Number(now), account.ai_used) + more)));
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await updateAccount.mutateAsync({ id: account.id, data: { aiMonthlyMessages: Number(limit) } });
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  async function reset() {
    setError('');
    try {
      await resetUsage.mutateAsync(account.id);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal title={t('AI messages · {0}', account.name)} onClose={onClose} onSubmit={submit} submitLabel={updateAccount.isPending ? t('Saving…') : t('Save')} submitDisabled={busy}>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <p className="m-0 text-sm text-primary"><Rich text="Used this month: {0} of {1}" values={[<strong className="tabular-nums">{account.ai_used}</strong>, account.ai_monthly_messages]} /></p>
        {account.ai_used > 0 && <Button type="button" size="sm" icon={<RotateCcw size={14} aria-hidden />} disabled={busy} onClick={() => void reset()}>{resetUsage.isPending ? t('Resetting…') : t('Reset to 0')}</Button>}
        <p className="m-0 w-full text-xs text-muted">{t('It goes back to 0 by itself on the first day of every month. A reset gives no messages back to the company\'s package.')}</p>
      </div>
      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted">{t('Give more')}</span>
        {[10, 30, 50].map((more) => <Button key={more} type="button" size="sm" onClick={() => add(more)}>+{more}</Button>)}
      </div>
      <AiLimitField value={limit} onChange={(value) => { setLimit(value); setError(''); }} />
      <p className="mt-3 mb-0 text-xs text-muted" role="status">{Number(limit) === 0 ? t('The AI will be off for this person.') : t('{0} left for this month after saving. The new limit also counts for the next months.', left)}</p>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}

function AddAccountDialog({ companyId, onClose }: { companyId?: string; onClose: () => void }) {
  const createAccount = useCreateAccount(companyId);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<CompanyRole>('EMPLOYEE');
  const [aiMessages, setAiMessages] = useState('30');
  const [projects, setProjects] = useState<ReadonlySet<string>>(new Set());
  const choosesProjects = role === 'EMPLOYEE' && !companyId;
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError(t('Password must be at least 8 characters.'));
      return;
    }
    try {
      await createAccount.mutateAsync({ name: name.trim(), email: email.trim(), password, role, aiMonthlyMessages: Number(aiMessages), ...(choosesProjects && { projectIds: [...projects] }) });
      setCreated(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  if (created) {
    return (
      <Modal title={t('Account created')} onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary"><Rich text="{0} ({1}) can now log in with:" values={[<strong>{name.trim()}</strong>, roleLabels[role]]} /></p>
        <CredentialsBox email={email.trim().toLowerCase()} password={password} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>{t('Done')}</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title={t('Add account')} onClose={onClose} onSubmit={submit} submitLabel={createAccount.isPending ? t('Creating…') : t('Create account')} submitDisabled={createAccount.isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={fieldClass}><span>{t('Full name')}</span><input autoFocus required minLength={2} maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder={t('e.g. Ahmad Saleh')} /></label>
        <label className={fieldClass}><span>{t('Email (used to log in)')}</span><input required type="email" autoComplete="off" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="name@example.com" /></label>
        <PasswordField label={t('Password')} value={password} onChange={(value) => { setPassword(value); setError(''); }} />
        <RoleSelect value={role} onChange={setRole} />
        {choosesProjects && <ProjectsField chosen={projects} onChange={setProjects} />}
        <AiLimitField value={aiMessages} onChange={(value) => { setAiMessages(value); setError(''); }} />
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}

function EditAccountDialog({ companyId, account, isMe, onClose }: { companyId?: string; account: Account; isMe: boolean; onClose: () => void }) {
  const updateAccount = useUpdateAccount(companyId);
  const [name, setName] = useState(account.name);
  const [role, setRole] = useState<CompanyRole>(account.role);
  const [aiMessages, setAiMessages] = useState(String(account.ai_monthly_messages));
  const [projects, setProjects] = useState<ReadonlySet<string>>(() => new Set(account.project_ids));
  const choosesProjects = role === 'EMPLOYEE' && !companyId;
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await updateAccount.mutateAsync({ id: account.id, data: { name: name.trim(), role, aiMonthlyMessages: Number(aiMessages), ...(choosesProjects && { projectIds: [...projects] }) } });
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal title={t('Edit account · {0}', account.name)} onClose={onClose} onSubmit={submit} submitLabel={updateAccount.isPending ? t('Saving…') : t('Save changes')} submitDisabled={updateAccount.isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={fieldClass}><span>{t('Full name')}</span><input autoFocus required minLength={2} maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} /></label>
        <RoleSelect value={role} onChange={(value) => { setRole(value); setError(''); }} disabled={isMe} />
        {isMe && <p className="m-0 text-xs text-muted">{t('You can\'t change your own role.')}</p>}
        {choosesProjects && <ProjectsField chosen={projects} onChange={setProjects} />}
        <AiLimitField value={aiMessages} onChange={(value) => { setAiMessages(value); setError(''); }} />
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}

function ResetPasswordDialog({ companyId, account, onClose }: { companyId?: string; account: Account; onClose: () => void }) {
  const resetPassword = useResetPassword(companyId);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError(t('Password must be at least 8 characters.'));
      return;
    }
    try {
      await resetPassword.mutateAsync({ id: account.id, password });
      setDone(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  if (done) {
    return (
      <Modal title={t('Password changed')} onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary"><Rich text="New login details for {0}:" values={[<strong>{account.name}</strong>]} /></p>
        <CredentialsBox email={account.email} password={password} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>{t('Done')}</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title={t('Reset password · {0}', account.name)} onClose={onClose} onSubmit={submit} submitLabel={resetPassword.isPending ? t('Saving…') : t('Change password')} submitDisabled={resetPassword.isPending}>
      <p className="mt-0 mb-3.5 text-xs text-muted">{t('The old password stops working right away.')}</p>
      <PasswordField label={t('New password')} value={password} onChange={(value) => { setPassword(value); setError(''); }} />
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
