import { LanguagePicker } from '../../i18n/LanguagePicker';
import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { login } from '../../api/auth';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/authStore';
import { loginKinds, savedKind, saveKind, type LoginKind } from './loginKinds';

const labelClass = 'flex flex-col gap-1.5 text-xs font-semibold text-[#b9c4d2]';
const inputClass = 'h-13 w-full rounded-lg border border-[#42546d] bg-[#1b2a3f] px-4 !text-base !font-normal text-white placeholder:text-[#93a1b5]';

export function LoginPage() {
  const token = useAuthStore((state) => state.token);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  // A phone that just scanned the QR code of the site belongs to an employee.
  const [kind, setKind] = useState<LoginKind>(() => (/^\/attendance\/./.test(from) ? 'employee' : savedKind() ?? 'engineer'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: () => {
      saveKind(kind);
      navigate(from, { replace: true });
    },
  });

  if (token && !mutation.isPending) return <Navigate to={from} replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({ email: email.trim(), password });
  }

  return (
    <main className="flex min-h-dvh flex-col bg-[#101b2b] text-white">
      <div className="h-2.5 shrink-0 bg-[repeating-linear-gradient(130deg,var(--color-brand)_0_16px,#101b2b_16px_32px)]" />
      <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-5 py-10">
        <h1 className="m-0 text-5xl leading-none font-extrabold tracking-[-.035em] max-sm:text-4xl">SITEBOARD</h1>
        <p className="mt-3 mb-8 min-h-6 text-base leading-normal text-[#b9c4d2] max-sm:mb-6 max-sm:min-h-12" aria-live="polite">{loginKinds[kind].text}</p>

        <fieldset className="m-0 mb-6 min-w-0 border-0 p-0">
          <legend className="mb-1.5 p-0 text-xs font-semibold text-[#b9c4d2]">{t('I am')}</legend>
          <div className="grid grid-cols-[auto_1fr_auto] gap-1 rounded-lg bg-[#1b2a3f] p-1">
            {(Object.keys(loginKinds) as LoginKind[]).map((id) => (
              <label key={id} className="grid min-h-11 cursor-pointer place-items-center rounded-md px-3 text-center text-sm font-semibold text-[#b9c4d2] hover:text-white has-checked:bg-white has-checked:text-[#101b2b] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand max-sm:px-2 max-sm:text-[13px]">
                <input type="radio" name="kind" className="sr-only" checked={kind === id} onChange={() => setKind(id)} />
                {loginKinds[id].label}
              </label>
            ))}
          </div>
        </fieldset>

        <form className="flex flex-col gap-4" onSubmit={submit}>
          <label className={labelClass}>
            <span>{t('Email')}</span>
            <input required type="email" autoComplete="email" className={inputClass} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" />
          </label>
          <label className={labelClass}>
            <span>{t('Password')}</span>
            <input required type="password" autoComplete="current-password" className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {mutation.isError && <p className="m-0 text-sm text-[#ffb4a8]" role="alert">{getErrorMessage(mutation.error)}</p>}
          <Button variant="primary" type="submit" className="mt-1 min-h-13 !text-base" disabled={mutation.isPending}>{mutation.isPending ? t('Logging in…') : t('Log in')}</Button>
        </form>
        <p className="mt-5 mb-0 text-sm leading-normal text-[#b9c4d2]">{t('No account yet, or forgot your password? Ask your company admin.')}</p>
        <LanguagePicker className="mt-6 h-11 self-start !border-[#42546d] !bg-[#1b2a3f] !text-sm !text-white" />
      </div>
    </main>
  );
}
