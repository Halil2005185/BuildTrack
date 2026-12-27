import { useState, type FormEvent } from 'react';
import { Modal } from '../../components/ui/Modal';
import { useAddPhotos } from '../../hooks/useReports';
import type { NewPhoto, Report } from '../../types/report';
import { MAX_PHOTOS, PhotoPicker } from './PhotoPicker';

/** Photos for a report that is already published. */
export function AddPhotosDialog({ report, onClose }: { report: Report; onClose: () => void }) {
  const addPhotos = useAddPhotos(report.project_id);
  const [photos, setPhotos] = useState<NewPhoto[]>([]);
  const [error, setError] = useState('');
  const room = MAX_PHOTOS - report.photo_ids.length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const failed = await addPhotos.mutateAsync({ reportId: report.id, photos });
    if (failed.length === 0) return onClose();
    setPhotos(failed);   // only these are still to be sent
    setError(failed.length === 1 ? '1 photo was not sent. Try again.' : `${failed.length} photos were not sent. Try again.`);
  }

  return (
    <Modal title="Add photos" onClose={onClose} onSubmit={submit} submitLabel={addPhotos.isPending ? 'Sending…' : 'Save'} submitDisabled={addPhotos.isPending || photos.length === 0 || photos.length > room}>
      <PhotoPicker photos={photos} onChange={setPhotos} disabled={addPhotos.isPending} />
      {photos.length > room && <p className="mt-3 mb-0 text-xs text-danger" role="alert">This report has {report.photo_ids.length} photos. You can add {room} more.</p>}
      {error && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
