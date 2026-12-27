import { t } from '../../i18n';
import { useEffect, type FormEvent, type ReactNode } from 'react';
import { Icon } from './Icon';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel?: string;
  submitDisabled?: boolean;
  /** 'danger' turns the submit button red, for destructive actions. */
  submitVariant?: 'primary' | 'danger';
  size?: 'md' | 'lg';
}

const submitStyles = {
  primary: 'border-brand bg-brand hover:border-brand-hover hover:bg-brand-hover',
  danger: 'border-danger-strong bg-danger-strong hover:border-danger hover:bg-danger',
};

export function Modal({ title, onClose, children, onSubmit, submitLabel = t('Save'), submitDisabled, submitVariant = 'primary', size = 'md' }: ModalProps) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-primary/35 p-6 max-sm:items-end max-sm:p-0" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`max-h-[min(90vh,820px)] overflow-auto rounded-lg border border-line bg-surface shadow-2xl max-sm:max-h-[92vh] max-sm:w-full max-sm:rounded-t-xl ${size === 'lg' ? 'w-full max-w-2xl' : 'w-full max-w-lg'}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="modal-title" className="m-0 text-lg text-primary">{title}</h2>
          <button className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-primary hover:bg-surface-subtle" type="button" aria-label={t('Close dialog')} onClick={onClose}><Icon name="close" /></button>
        </header>
        {onSubmit ? (
          <form onSubmit={onSubmit}>
            <div className="p-5 max-sm:p-4">{children}</div>
            <footer className="flex justify-end gap-2 border-t border-line bg-surface-subtle px-5 py-3.5 max-sm:px-4 max-sm:py-3.5 max-sm:[&>button]:flex-1">
              <button className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold text-primary hover:border-line hover:bg-surface-subtle" type="button" onClick={onClose}>{t('Cancel')}</button>
              <button className={`inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md border px-3 py-2 text-sm font-semibold text-white ${submitStyles[submitVariant]} disabled:cursor-not-allowed disabled:opacity-50`} type="submit" disabled={submitDisabled}>{submitLabel}</button>
            </footer>
          </form>
        ) : <div className="p-5 max-sm:p-4">{children}</div>}
      </section>
    </div>
  );
}
