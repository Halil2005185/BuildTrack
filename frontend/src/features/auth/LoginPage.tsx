import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { login } from '../../api/auth';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { fieldClass } from '../../components/ui/fieldClass';
import { useAuthStore } from '../../store/authStore';
import { loginKinds, savedKind, saveKind, type LoginKind } from './loginKinds';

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

  const { headline, text, picture, focus } = loginKinds[kind];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({ email: email.trim(), password });
  }

  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1fr)_minmax(440px,560px)] bg-surface max-[900px]:grid-cols-1 max-[900px]:grid-rows-[auto_1fr]">
      <section className="relative overflow-hidden bg-primary max-[900px]:h-52">
        <img key={kind} src={picture} alt="" style={{ objectPosition: focus }} className="login-picture absolute inset-0 size-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary via-primary/70 to-transparent px-10 pt-32 pb-10 max-[900px]:px-5 max-[900px]:pt-16 max-[900px]:pb-4">
          <p className="m-0 max-w-[16ch] text-5xl leading-[1.05] font-extrabold tracking-[-.035em] text-balance text-white max-[900px]:max-w-none max-[900px]:text-2xl">{headline}</p>
        </div>
      </section>

      <section className="flex flex-col">
        <div className="h-2 shrink-0 bg-[repeating-linear-gradient(130deg,var(--color-brand)_0_12px,var(--color-primary)_12px_24px)]" />
        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-8 max-[900px]:justify-start max-[900px]:px-5 max-[900px]:py-6">
          <div className="text-xl leading-none font-extrabold tracking-[-.035em] text-primary">SITEBOARD</div>
          <h1 className="mt-8 mb-0 text-3xl leading-tight font-bold tracking-[-.035em] text-primary max-[900px]:mt-5 max-[900px]:text-2xl">Log in</h1>
          <p className="mt-2 mb-5 min-h-10 text-sm leading-normal text-muted" aria-live="polite">{text}</p>

          <fieldset className="m-0 mb-5 min-w-0 border-0 p-0">
            <legend className="mb-1.5 p-0 text-xs font-semibold text-muted">I am</legend>
            <div className="grid grid-cols-[auto_1fr_auto] gap-1 rounded-md bg-page p-1">
              {(Object.keys(loginKinds) as LoginKind[]).map((id) => (
                <label key={id} className="grid min-h-11 cursor-pointer place-items-center rounded-md px-2.5 text-center text-[13px] font-semibold text-muted hover:text-primary has-checked:bg-surface has-checked:text-primary has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-brand">
                  <input type="radio" name="kind" className="sr-only" checked={kind === id} onChange={() => setKind(id)} />
                  {loginKinds[id].label}
                </label>
              ))}
            </div>
          </fieldset>

          <form className="flex flex-col gap-4 [&_input]:!h-12 max-sm:[&_input]:!text-base" onSubmit={submit}>
            <label className={fieldClass}>
              <span>Email</span>
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" />
            </label>
            <label className={fieldClass}>
              <span>Password</span>
              <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            {mutation.isError && <p className="m-0 text-sm text-danger" role="alert">{getErrorMessage(mutation.error)}</p>}
            <Button variant="primary" type="submit" className="min-h-12 !text-base" disabled={mutation.isPending}>{mutation.isPending ? 'Logging in…' : 'Log in'}</Button>
          </form>
          <p className="mt-5 mb-0 text-xs leading-normal text-muted">No account yet, or forgot your password? Ask your company admin.</p>
        </div>
      </section>
    </main>
  );
}
