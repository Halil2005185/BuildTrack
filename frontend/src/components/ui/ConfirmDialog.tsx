import { t } from '../../i18n';
import { useState, type FormEvent, type ReactNode } from 'react';
import { getErrorMessage } from '../../api/client';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  pendingLabel?: string;
  isPending?: boolean;
  /** Red by default, for actions that delete something. */
  variant?: 'primary' | 'danger';
  onClose: () => void;
  /** Runs the action; the dialog shows the error if it throws. Close the dialog from the caller on success. */
  onConfirm: () => Promise<unknown>;
}

// The app's own replacement for window.confirm, for destructive actions.
export function ConfirmDialog({ title, children, confirmLabel = t('Delete'), pendingLabel = t('Deleting…'), isPending = false, variant = 'danger', onClose, onConfirm }: ConfirmDialogProps) {
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      await onConfirm();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }
  return (
    <Modal title={title} onClose={onClose} onSubmit={submit} submitLabel={isPending ? pendingLabel : confirmLabel} submitDisabled={isPending} submitVariant={variant}>
      <div className="text-sm leading-relaxed text-primary [&_p]:m-0 [&_p+p]:mt-2.5">{children}</div>
      {error && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
