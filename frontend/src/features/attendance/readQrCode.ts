/** The text of the QR code in a photo, or null when there is none. */
export async function readQrCode(photo: File): Promise<string | null> {
  const { default: jsQR } = await import('jsqr');   // only loaded when someone scans
  const picture = await createImageBitmap(photo);
  try {
    // Phone photos are huge; a code is found faster, and often better, in a smaller copy.
    for (const size of [900, 1600, 500]) {
      const scale = Math.min(1, size / Math.max(picture.width, picture.height));
      const width = Math.round(picture.width * scale);
      const height = Math.round(picture.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(picture, 0, 0, width, height);
      const found = jsQR(context.getImageData(0, 0, width, height).data, width, height);
      if (found) return found.data;
    }
    return null;
  } finally {
    picture.close();
  }
}
