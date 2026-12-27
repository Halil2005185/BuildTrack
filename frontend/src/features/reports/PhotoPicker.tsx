import { t } from '../../i18n';
import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import type { NewPhoto } from '../../types/report';
import { shrinkPhoto } from './shrinkPhoto';

export const MAX_PHOTOS = 10;   // of one report, the same as on the server

/** Choose or take photos before they are sent. */
export function PhotoPicker({ photos, onChange, disabled }: { photos: NewPhoto[]; onChange: (photos: NewPhoto[]) => void; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState('');

  async function add(files: File[]) {
    setMessage('');
    setReading(true);
    const next = [...photos];
    try {
      for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
        const small = await shrinkPhoto(file);
        next.push({ file: small, url: URL.createObjectURL(small) });
      }
      if (files.length > MAX_PHOTOS - photos.length) setMessage(t('A report has {0} photos at most.', MAX_PHOTOS));
    } catch (caught) {
      setMessage(getErrorMessage(caught));
    }
    onChange(next);
    setReading(false);
  }

  function remove(photo: NewPhoto) {
    URL.revokeObjectURL(photo.url);
    onChange(photos.filter((other) => other !== photo));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept="image/*" multiple className="hidden" aria-label={t('Photos')}
        onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ''; if (files.length) void add(files); }} />
      {photos.map((photo, i) => (
        <div key={photo.url} className="relative">
          <img src={photo.url} alt={t('New photo {0}', i + 1)} className="block size-20 rounded-md border border-line object-cover" />
          <button type="button" aria-label={t('Remove photo {0}', i + 1)} disabled={disabled} onClick={() => remove(photo)}
            className="absolute -top-2 -end-2 grid size-7 cursor-pointer place-items-center rounded-full border-2 border-surface bg-primary !text-white disabled:opacity-50"><X size={14} aria-hidden /></button>
        </div>
      ))}
      {photos.length < MAX_PHOTOS && (
        <Button type="button" icon={<Camera size={16} aria-hidden />} disabled={disabled || reading} onClick={() => input.current?.click()}>{reading ? t('Reading…') : t('Add photos')}</Button>
      )}
      {message && <p className="m-0 w-full text-xs text-danger" role="alert">{message}</p>}
    </div>
  );
}
