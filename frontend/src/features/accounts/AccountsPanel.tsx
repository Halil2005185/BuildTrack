import { useState, type FormEvent } from 'react';
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAccounts, useCreateAccount, useDeleteAccount, useResetPassword, useUpdateAccount } from '../../hooks/useAccounts';
import { useAuthStore } from '../../store/authStore';
import { roleDescriptions, roleLabels, type Account, type CompanyRole } from '../../types/account';
import { formatDate } from '../../utils/format';
import { CredentialsBox, PasswordField } from './PasswordTools';
import { fieldClass } from './formHelpers';

const roles = Object.keys(roleLabels) as CompanyRole[];

// The accounts of one company: list, add, edit, stop / restart, reset password, delete.
// companyId: set when the platform admin manages a company; empty for a company admin's own team.
export function AccountsPanel({ companyId }: { companyId?: string }) {
  const myId = useAuthStore((state) => state.user?.id);
  const accounts = useAccounts(companyId);
  const updateAccount = useUpdateAccount(companyId);
  const deleteAccount = useDeleteAccount(companyId);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [resetFor, setResetFor] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [error, setError] = useState('');

  function setActive(account: Account, isActive: boolean) {
    setError('');
    updateAccount.mutate({ id: account.id, data: { isActive } }, { onError: (caught) => setError(getErrorMessage(caught)) });
  }

  return (
    <Panel
      title="Accounts"
      description="Everyone here logs in with their email and password, and only sees this company's data."
      action={<Button variant="primary" size="sm" icon={<Plus size={14} aria-hidden />} onClick={() => setAddOpen(true)}>Add account</Button>}
    >
      {error && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{error}</p>}
      {accounts.isPending && <LoadingState label="Loading accounts…" />}
      {accounts.isError && <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />}
      {accounts.isSuccess && (
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-2 [&_td]:py-3 [&_th]:border-b [&_th]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted">
            <thead>
              <tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>AI THIS MONTH</th><th>ADDED</th><th /></tr>
            </thead>
            <tbody>
              {accounts.data.map((account) => {
                const isMe = account.id === myId;
                return (
                  <tr key={account.id} className={account.is_active ? '' : 'text-muted'}>
                    <td className="font-semibold">{account.name}{isMe && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}</td>
                    <td className="text-muted">{account.email}</td>
                    <td className="whitespace-nowrap">{roleLabels[account.role]}</td>
                    <td>
                      {account.is_active
                        ? <span className="inline-flex rounded-full border border-success-border bg-success-light px-2 py-0.5 text-[10px] font-semibold text-success">Active</span>
                        : <span className="inline-flex rounded-full border border-danger-border bg-danger-light px-2 py-0.5 text-[10px] font-semibold text-danger">Stopped</span>}
                    </td>
                    <td className="whitespace-nowrap font-mono text-xs tabular-nums">{account.ai_monthly_messages === 0 ? 'Off' : `${account.ai_used} / ${account.ai_monthly_messages}`}</td>
                    <td className="whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(account.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" aria-label={`Edit ${account.name}`} title="Edit name, role and AI messages" onClick={() => setEditing(account)}><Pencil size={14} aria-hidden /></Button>
                        <Button size="sm" aria-label={`Reset password of ${account.name}`} title="Reset password" onClick={() => setResetFor(account)}><KeyRound size={14} aria-hidden /></Button>
                        {!isMe && (
                          account.is_active
                            ? <Button size="sm" disabled={updateAccount.isPending} onClick={() => setActive(account, false)}>Stop</Button>
                            : <Button size="sm" disabled={updateAccount.isPending} onClick={() => setActive(account, true)}>Restart</Button>
                        )}
                        {!isMe && <Button size="sm" variant="danger" aria-label={`Delete ${account.name}`} title="Delete account" onClick={() => setDeleting(account)}><Trash2 size={14} aria-hidden /></Button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {addOpen && <AddAccountDialog companyId={companyId} onClose={() => setAddOpen(false)} />}
      {editing && <EditAccountDialog companyId={companyId} account={editing} isMe={editing.id === myId} onClose={() => setEditing(null)} />}
      {resetFor && <ResetPasswordDialog companyId={companyId} account={resetFor} onClose={() => setResetFor(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete account"
          isPending={deleteAccount.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteAccount.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        >
          <p>Delete the account of <strong>{deleting.name}</strong> ({deleting.email})?</p>
          <p className="text-xs text-muted">They can't log in anymore. Projects they created stay with the company, and the floors, costs and reports they recorded are kept. To block someone for a while, use “Stop” instead. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function RoleSelect({ value, onChange, disabled }: { value: CompanyRole; onChange: (role: CompanyRole) => void; disabled?: boolean }) {
  return (
    <label className={fieldClass}>
      <span>Role</span>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as CompanyRole)}>
        {roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
      </select>
      <small className="font-normal text-muted">{roleDescriptions[value]}</small>
    </label>
  );
}

function AiLimitField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className={fieldClass}>
      <span>AI messages per month</span>
      <input required type="number" inputMode="numeric" min={0} max={100000} step={1} value={value} onChange={(e) => onChange(e.target.value)} />
      <small className="font-normal text-muted">They are taken from the company's package. 0 turns the AI off for this person.</small>
    </label>
  );
}

function AddAccountDialog({ companyId, onClose }: { companyId?: string; onClose: () => void }) {
  const createAccount = useCreateAccount(companyId);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<CompanyRole>('EMPLOYEE');
  const [aiMessages, setAiMessages] = useState('30');
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    try {
      await createAccount.mutateAsync({ name: name.trim(), email: email.trim(), password, role, aiMonthlyMessages: Number(aiMessages) });
      setCreated(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  if (created) {
    return (
      <Modal title="Account created" onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary"><strong>{name.trim()}</strong> ({roleLabels[role]}) can now log in with:</p>
        <CredentialsBox email={email.trim().toLowerCase()} password={password} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title="Add account" onClose={onClose} onSubmit={submit} submitLabel={createAccount.isPending ? 'Creating…' : 'Create account'} submitDisabled={createAccount.isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={fieldClass}><span>Full name</span><input autoFocus required minLength={2} maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="e.g. Ahmad Saleh" /></label>
        <label className={fieldClass}><span>Email (used to log in)</span><input required type="email" autoComplete="off" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="name@example.com" /></label>
        <PasswordField label="Password" value={password} onChange={(value) => { setPassword(value); setError(''); }} />
        <RoleSelect value={role} onChange={setRole} />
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
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await updateAccount.mutateAsync({ id: account.id, data: { name: name.trim(), role, aiMonthlyMessages: Number(aiMessages) } });
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal title={`Edit account · ${account.name}`} onClose={onClose} onSubmit={submit} submitLabel={updateAccount.isPending ? 'Saving…' : 'Save changes'} submitDisabled={updateAccount.isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={fieldClass}><span>Full name</span><input autoFocus required minLength={2} maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} /></label>
        <RoleSelect value={role} onChange={(value) => { setRole(value); setError(''); }} disabled={isMe} />
        {isMe && <p className="m-0 text-xs text-muted">You can't change your own role.</p>}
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
      setError('Password must be at least 8 characters.');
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
      <Modal title="Password changed" onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary">New login details for <strong>{account.name}</strong>:</p>
        <CredentialsBox email={account.email} password={password} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title={`Reset password · ${account.name}`} onClose={onClose} onSubmit={submit} submitLabel={resetPassword.isPending ? 'Saving…' : 'Change password'} submitDisabled={resetPassword.isPending}>
      <p className="mt-0 mb-3.5 text-xs text-muted">The old password stops working right away.</p>
      <PasswordField label="New password" value={password} onChange={(value) => { setPassword(value); setError(''); }} />
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
