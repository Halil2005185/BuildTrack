import { useState, type FormEvent } from 'react';
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useCanEdit } from '../../hooks/useCanEdit';
import { useCreateEmployee, useDeleteEmployee, useEmployees, useResetEmployeePassword } from '../../hooks/useEmployees';
import type { Employee } from '../../types/employee';
import { formatDate } from '../../utils/format';
import { PageIntro } from '../overview/OverviewPage';

const pageClass = 'flex flex-col gap-5 max-sm:gap-3.5';
const field = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted';

export function EmployeesPage() {
  const canManage = useCanEdit();
  if (!canManage) {
    return (
      <div className={pageClass}>
        <PageIntro eyebrow="COMPANY" title="Employees" />
        <Panel><p className="m-0 text-sm text-muted">Only engineers can manage employees.</p></Panel>
      </div>
    );
  }
  return <EmployeesContent />;
}

function EmployeesContent() {
  const employees = useEmployees();
  const deleteEmployee = useDeleteEmployee();
  const [addOpen, setAddOpen] = useState(false);
  const [resetFor, setResetFor] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);

  return (
    <div className={pageClass}>
      <PageIntro
        eyebrow="COMPANY"
        title="Employees"
        subtitle="Create accounts for your site workers. They can see all your projects, tick finished floors, add costs and write reports. They cannot create, edit or delete projects and stages."
        action={<Button variant="primary" icon={<Plus size={16} aria-hidden />} onClick={() => setAddOpen(true)}>Add employee</Button>}
      />

      <Panel title="Your employees">
        {employees.isPending && <LoadingState label="Loading employees…" />}
        {employees.isError && <ErrorState error={employees.error} onRetry={() => void employees.refetch()} />}
        {employees.isSuccess && employees.data.length === 0 && (
          <p className="m-0 py-6 text-center text-sm text-muted">No employees yet. Use “Add employee” to create an account for a site worker.</p>
        )}
        {employees.isSuccess && employees.data.length > 0 && (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-2 [&_td]:py-3 [&_th]:border-b [&_th]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted">
              <thead>
                <tr><th>NAME</th><th>EMAIL</th><th>ADDED</th><th /></tr>
              </thead>
              <tbody>
                {employees.data.map((employee) => (
                  <tr key={employee.id}>
                    <td className="font-semibold">{employee.name}</td>
                    <td className="text-muted">{employee.email}</td>
                    <td className="whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(employee.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" icon={<KeyRound size={14} aria-hidden />} onClick={() => setResetFor(employee)}>Reset password</Button>
                        <Button size="sm" variant="danger" aria-label={`Delete ${employee.name}`} title="Delete employee" onClick={() => setDeleting(employee)}><Trash2 size={14} aria-hidden /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {addOpen && <AddEmployeeDialog onClose={() => setAddOpen(false)} />}
      {resetFor && <ResetPasswordDialog employee={resetFor} onClose={() => setResetFor(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete employee"
          isPending={deleteEmployee.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteEmployee.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        >
          <p>Delete the account of <strong>{deleting.name}</strong> ({deleting.email})?</p>
          <p className="text-xs text-muted">They will not be able to log in anymore. The floors, costs and reports they recorded are kept. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

// A random, easy-to-type password, e.g. "kp7mx3rt9w".
function generatePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'; // no look-alikes like l/1 and o/0
  const random = new Uint32Array(10);
  crypto.getRandomValues(random);
  let password = '';
  for (const n of random) password += letters[n % letters.length];
  return password;
}

// Password input with "Show" and "Generate" buttons.
function PasswordField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [visible, setVisible] = useState(false);
  const smallButton = 'shrink-0 cursor-pointer rounded-md border border-line bg-surface px-2.5 text-xs font-semibold text-primary hover:bg-surface-subtle';
  return (
    <label className={field}>
      <span>{label}</span>
      <div className="flex gap-1.5">
        <input required minLength={8} maxLength={100} type={visible ? 'text' : 'password'} autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} placeholder="At least 8 characters" />
        <button type="button" className={smallButton} onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
        <button type="button" className={smallButton} onClick={() => { onChange(generatePassword()); setVisible(true); }}>Generate</button>
      </div>
    </label>
  );
}

// Shown after an account is created or a password is changed, so the engineer can pass them on.
function CredentialsBox({ email, password }: { email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(`Email: ${email}\nPassword: ${password}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="rounded-md border border-line bg-surface-subtle p-3.5">
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        <span className="text-muted">Email</span><strong className="break-all">{email}</strong>
        <span className="text-muted">Password</span><strong className="font-mono">{password}</strong>
      </div>
      <Button size="sm" className="mt-3" icon={<Copy size={14} aria-hidden />} onClick={() => void copy()}>{copied ? 'Copied' : 'Copy login details'}</Button>
      <p className="mt-2.5 mb-0 text-xs text-muted">Give these to the employee. The password is not shown again, but you can reset it later.</p>
    </div>
  );
}

function AddEmployeeDialog({ onClose }: { onClose: () => void }) {
  const createEmployee = useCreateEmployee();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    try {
      await createEmployee.mutateAsync({ name: name.trim(), email: email.trim(), password });
      setCreated(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  if (created) {
    return (
      <Modal title="Employee added" onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary"><strong>{name.trim()}</strong> can now log in with:</p>
        <CredentialsBox email={email.trim().toLowerCase()} password={password} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title="Add employee" onClose={onClose} onSubmit={submit} submitLabel={createEmployee.isPending ? 'Creating…' : 'Create account'} submitDisabled={createEmployee.isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={field}><span>Full name</span><input autoFocus required minLength={2} maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="e.g. Ahmad Saleh" /></label>
        <label className={field}><span>Email (used to log in)</span><input required type="email" autoComplete="off" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="name@example.com" /></label>
        <PasswordField label="Password" value={password} onChange={(value) => { setPassword(value); setError(''); }} />
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}

function ResetPasswordDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const resetPassword = useResetEmployeePassword();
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
      await resetPassword.mutateAsync({ id: employee.id, password });
      setDone(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  if (done) {
    return (
      <Modal title="Password changed" onClose={onClose}>
        <p className="mt-0 mb-3.5 text-sm text-primary">New login details for <strong>{employee.name}</strong>:</p>
        <CredentialsBox email={employee.email} password={password} />
        <div className="mt-4 flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
      </Modal>
    );
  }

  return (
    <Modal title={`Reset password · ${employee.name}`} onClose={onClose} onSubmit={submit} submitLabel={resetPassword.isPending ? 'Saving…' : 'Change password'} submitDisabled={resetPassword.isPending}>
      <p className="mt-0 mb-3.5 text-xs text-muted">The old password stops working right away.</p>
      <PasswordField label="New password" value={password} onChange={(value) => { setPassword(value); setError(''); }} />
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
