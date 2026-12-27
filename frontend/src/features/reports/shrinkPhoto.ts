import { t } from '../../i18n';

/** The longest side of a saved photo, in pixels: sharp on a screen and in the PDF, and about 0.4 MB. */
const LONGEST = 1600;

/** Makes a photo of a phone smaller, as a JPEG. The place where it was taken (GPS) is not kept. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => { throw new Error(t('A photo could not be read. Use JPG or PNG.')); });
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';   // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((done, fail) => canvas.toBlob((blob) => blob ? done(blob) : fail(new Error(t('A photo could not be read. Use JPG or PNG.'))), 'image/jpeg', 0.82));
}
