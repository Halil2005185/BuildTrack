import type { HTMLAttributes, ReactNode } from 'react';

interface PanelProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  title?: string;
  description?: string;
  action?: ReactNode;
  contentClassName?: string;
}

export function Panel({ title, description, action, children, className = '', contentClassName = '', ...props }: PanelProps) {
  return (
    <section className={`min-w-0 rounded-md border border-line bg-surface p-4 max-sm:p-3 ${className}`} {...props}>
      {(title || description || action) && (
        <div className="mb-3.5 flex items-start justify-between gap-3.5 max-sm:gap-2">
          <div className="min-w-0">
            {title && <h2 className="mt-0.5 mb-0 text-base leading-tight font-bold tracking-[-.018em] text-primary max-sm:text-base">{title}</h2>}
            {description && <p className="mt-1.5 mb-0 text-xs leading-normal text-muted">{description}</p>}
          </div>
          {action && <div className="shrink-0 max-sm:self-start">{action}</div>}
        </div>
      )}
      <div className={contentClassName}>{children}</div>
    </section>
  );
}
