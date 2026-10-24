import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: ReactNode;
}

export function Button({ variant = 'secondary', size = 'md', icon, className = '', children, ...props }: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary: 'border-brand bg-brand text-white hover:border-brand-hover hover:bg-brand-hover',
    secondary: 'border-line bg-surface text-primary hover:border-line hover:bg-surface-subtle',
    quiet: '!min-h-0 !border-0 !bg-transparent text-muted hover:bg-transparent hover:text-primary',
    danger: 'border-danger-border bg-surface text-danger hover:bg-danger-light',
  };
  const sizeClasses = size === 'sm'
    ? 'min-h-7 px-2.5 py-1 text-xs'
    : 'min-h-10 px-3 py-2 text-sm';
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border font-semibold transition-[background,border-color,transform] duration-150 hover:transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
