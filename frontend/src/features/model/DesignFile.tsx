import { t } from '../../i18n';
import { Rich } from '../../i18n/rich';
import { useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useDeleteDesign, useUploadDesign } from '../../hooks/useDesigns';
import type { BuildingDesign } from '../../types/model';
import type { Building } from '../../types/stage';

const MAX_FILE_MB = 60;

// The realistic design (GLB file) of one building: upload, replace, delete.
export function DesignFile({ projectId, building, design, loadError, onUploaded }: {
  projectId: string;
  building: Building;
  design?: BuildingDesign;
  loadError: unknown;
  onUploaded: () => void;
}) {
  const upload = useUploadDesign(projectId);
  const remove = useDeleteDesign(projectId);
  const input = useRef<HTMLInputElement>(null);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function send(file: File) {
    setError('');
    if (!file.name.toLowerCase().endsWith('.glb')) return setError(t('Choose a .glb file. In Blender: File → Export → glTF 2.0.'));
    if (file.size > MAX_FILE_MB * 1024 * 1024) return setError(t('The file is too big ({0} MB at most).', MAX_FILE_MB));
    setPercent(0);
    try {
      await upload.mutateAsync({ buildingId: building.id, file, onProgress: setPercent });
      onUploaded();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <section className="border-t border-line pt-4">
      <h2 className="m-0 text-base font-bold text-primary">{t('Realistic design')}</h2>
      <p className="mt-1.5 mb-0 text-xs leading-normal break-words text-muted">
        {design
          ? t('{0} · {1} MB · shown in “Finished building”', design.file_name, (design.size / 1024 / 1024).toFixed(1))
          : t('Optional: a .glb file with real materials, shown in “Finished building”. Progress still follows the IFC file.')}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input ref={input} type="file" accept=".glb" className="hidden" aria-label={t('GLB file')}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void send(file); }} />
        <Button size="sm" icon={<Upload size={14} aria-hidden />} disabled={upload.isPending || !!loadError} onClick={() => input.current?.click()}>
          {upload.isPending ? (percent < 100 ? t('Uploading {0}%', percent) : t('Saving…')) : design ? t('Replace GLB file') : t('Upload GLB file')}
        </Button>
        {design && !upload.isPending && <Button size="sm" variant="danger" aria-label={t('Delete the GLB file')} title={t('Delete the GLB file')} onClick={() => setDeleting(true)}><Trash2 size={14} aria-hidden /></Button>}
      </div>
      {!!loadError && <p className="mt-2 mb-0 text-xs text-danger" role="alert">{t('Designs could not be loaded: {0}. If this is a new version of the app, run building_designs.sql on the database.', getErrorMessage(loadError))}</p>}
      {error && <p className="mt-2 mb-0 text-xs text-danger" role="alert">{error}</p>}

      {deleting && (
        <ConfirmDialog title={t('Delete the GLB file')} isPending={remove.isPending} onClose={() => setDeleting(false)}
          onConfirm={async () => { await remove.mutateAsync(building.id); setDeleting(false); }}>
          <p><Rich text="Delete the realistic design of {0}? The building and its IFC model stay as they are." values={[<strong>{building.name}</strong>]} /></p>
        </ConfirmDialog>
      )}
    </section>
  );
}
