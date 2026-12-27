import { t } from '../../i18n';
import { useState } from 'react';
import { Archive } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useArchivedProjects, useRestoreProject } from '../../hooks/useProjects';
import { formatDate } from '../../utils/format';

/** Projects that were put away. They can come back with everything in them. */
export function ArchivedProjects() {
  const archived = useArchivedProjects();
  const restore = useRestoreProject();
  const [open, setOpen] = useState(false);
  if (!archived.data?.length) return null;

  return (
    <div>
      <Button size="sm" icon={<Archive size={14} aria-hidden />} onClick={() => setOpen(true)}>{t('Archived projects ({0})', archived.data.length)}</Button>
      {open && (
        <Modal title={t('Archived projects')} onClose={() => setOpen(false)}>
          <ul className="m-0 flex list-none flex-col p-0">
            {archived.data.map((project) => (
              <li key={project.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold break-words">{project.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">{project.location} · {t('archived on {0}', formatDate(project.archived_at))}</span>
                </span>
                <Button size="sm" aria-label={t('Restore {0}', project.name)} disabled={restore.isPending} onClick={() => restore.mutate(project.id)}>{t('Restore')}</Button>
              </li>
            ))}
          </ul>
          {restore.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(restore.error)}</p>}
        </Modal>
      )}
    </div>
  );
}
