import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { login } from '../../api/auth';
import { getErrorMessage } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { AuthCard, fieldClass } from './AuthCard';

export function LoginPage() {
  const token = useAuthStore((state) => state.token);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const mutation = useMutation({ mutationFn: login, onSuccess: () => navigate(from, { replace: true }) });

  if (token && !mutation.isPending) return <Navigate to={from} replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({ email: email.trim(), password });
  }

  return (
    <AuthCard title="Log in" onSubmit={submit} footer={<>No account yet? <Link className="font-semibold text-brand" to="/register">Create one</Link></>}>
      <label className={fieldClass}>
        <span>Email</span>
        <input autoFocus required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" />
      </label>
      <label className={fieldClass}>
        <span>Password</span>
        <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {mutation.isError && <p className="m-0 text-xs text-danger" role="alert">{getErrorMessage(mutation.error)}</p>}
      <Button variant="primary" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Logging in…' : 'Log in'}</Button>
    </AuthCard>
  );
}
