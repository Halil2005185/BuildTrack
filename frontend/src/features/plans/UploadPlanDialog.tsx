import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { Modal } from '../../components/ui/Modal';
import { fieldClass } from '../../components/ui/fieldClass';
import { useUploadPlan } from '../../hooks/usePlans';

const MAX_MB = 50;   // the same as on the server

export function UploadPlanDialog({ projectId, file, onClose }: { projectId: string; file: File; onClose: () => void }) {
  const upload = useUploadPlan(projectId);
  const [name, setName] = useState(file.name.replace(/\.pdf$/i, '').slice(0, 200));
  const [percent, setPercent] = useState(0);
  const tooBig = file.size > MAX_MB * 1024 * 1024;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await upload.mutateAsync({ name: name.trim(), file, onProgress: setPercent });
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Modal title={t('Add plan')} onClose={onClose} onSubmit={submit} submitLabel={upload.isPending ? t('Uploading {0}%', percent) : t('Add plan')} submitDisabled={upload.isPending || tooBig}>
      <label className={fieldClass}><span>{t('Name')}</span><input autoFocus required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} placeholder={t('e.g. Ground floor, electrical')} /></label>
      <p className="mt-2 mb-0 text-xs break-words text-muted">{file.name}</p>
      {tooBig && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{t('The file is too big ({0} MB at most).', MAX_MB)}</p>}
      {upload.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(upload.error)}</p>}
    </Modal>
  );
}
