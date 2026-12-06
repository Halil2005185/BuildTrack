import type { ReactNode } from 'react';

// The header at the top of each page: small label, title, optional subtitle and action button.
export function PageIntro({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-24 items-end justify-between gap-5 max-sm:min-h-0 max-sm:flex-col max-sm:items-start max-sm:gap-3">
      <div>
        <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">
          {eyebrow}
        </div>
        <h1 className="mt-3 mb-0 text-2xl leading-tight font-bold tracking-[-.035em] text-primary max-sm:mt-2 max-sm:text-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-3 mb-0 text-sm tracking-[.005em] text-muted max-sm:mt-2 max-sm:leading-normal">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div className="shrink-0 pb-px max-sm:w-full max-sm:[&>button]:w-full">
          {action}
        </div>
      )}
    </div>
  );
}
