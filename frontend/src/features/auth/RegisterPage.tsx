import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { register, type RegisterInput } from '../../api/auth';
import { getErrorMessage } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { AuthCard, fieldClass } from './AuthCard';

export function RegisterPage() {
  const token = useAuthStore((state) => state.token);
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RegisterInput['role']>('ENGINEER');
  const mutation = useMutation({ mutationFn: register, onSuccess: () => navigate('/', { replace: true }) });

  if (token && !mutation.isPending) return <Navigate to="/" replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({ name: name.trim(), email: email.trim(), password, role });
  }

  return (
    <AuthCard title="Create an account" onSubmit={submit} footer={<>Already have an account? <Link className="font-semibold text-brand" to="/login">Log in</Link></>}>
      <label className={fieldClass}>
        <span>Name</span>
        <input autoFocus required minLength={2} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" />
      </label>
      <label className={fieldClass}>
        <span>Email</span>
        <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" />
      </label>
      <label className={fieldClass}>
        <span>Password</span>
        <input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
      </label>
      <label className={fieldClass}>
        <span>Account type</span>
        <select value={role} onChange={(event) => setRole(event.target.value as RegisterInput['role'])}>
          <option value="ENGINEER">Engineer (creates and manages projects)</option>
          <option value="OWNER">Owner (reads projects shared with you)</option>
        </select>
      </label>
      {mutation.isError && <p className="m-0 text-xs text-danger" role="alert">{getErrorMessage(mutation.error)}</p>}
      <Button variant="primary" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Creating account…' : 'Create account'}</Button>
    </AuthCard>
  );
}
