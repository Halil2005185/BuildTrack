import { t } from '../../i18n';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { readQrCode } from './readQrCode';

// Opens the phone's camera, reads the QR code in the photo and goes to its page.
// A photo also works without https, where browsers don't allow live video.
export function ScanButton() {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');

  async function read(photo: File) {
    setError('');
    setReading(true);
    try {
      const text = await readQrCode(photo);
      const code = text?.match(/\/attendance\/([A-Za-z0-9_-]+)\/?$/)?.[1];
      if (code) navigate(`/attendance/${code}`);
      else setError(text ? t('This is not the attendance code of the site.') : t('No QR code found. Hold the phone closer and keep the whole code in the photo.'));
    } catch {
      setError(t('This photo could not be read. Try again.'));
    } finally {
      setReading(false);
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" aria-label={t('Photo of the QR code')}
        onChange={(event) => { const photo = event.target.files?.[0]; event.target.value = ''; if (photo) void read(photo); }} />
      <Button variant="primary" className="min-h-12 max-sm:w-full" icon={<Camera size={18} aria-hidden />} disabled={reading} onClick={() => input.current?.click()}>
        {reading ? t('Reading…') : t('Scan QR code')}
      </Button>
      {error && <p className="mt-2 mb-0 text-sm text-danger" role="alert">{error}</p>}
    </div>
  );
}
