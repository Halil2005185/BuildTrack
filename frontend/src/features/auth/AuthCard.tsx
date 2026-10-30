import type { FormEvent, ReactNode } from 'react';

export const fieldClass =
  'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted [&_select]:h-10 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-line [&_select]:bg-surface [&_select]:px-3 [&_select]:text-sm [&_select]:font-normal [&_select]:text-primary';

interface AuthCardProps {
  title: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthCard({ title, onSubmit, children, footer }: AuthCardProps) {
  return (
    <div className="grid min-h-screen place-items-center p-6 max-sm:p-3">
      <section className="w-full max-w-md overflow-hidden rounded-md border border-line bg-surface">
        <div className="h-2 bg-[repeating-linear-gradient(130deg,var(--color-brand)_0_12px,var(--color-primary)_12px_24px)]" />
        <div className="p-6 max-sm:p-4.5">
          <div className="text-xl leading-none font-extrabold tracking-[-.035em] text-primary">SITEBOARD</div>
          <div className="mt-2.5 text-[10px] tracking-[.08em] text-muted">SMART CONSTRUCTION MANAGER</div>
          <h1 className="mt-6 mb-4 text-2xl leading-tight font-bold tracking-[-.035em] text-primary">{title}</h1>
          <form className="flex flex-col gap-3.5" onSubmit={onSubmit}>{children}</form>
          <p className="mt-4 mb-0 text-xs text-muted">{footer}</p>
        </div>
      </section>
    </div>
  );
}
