/**
 * Turns any photo the phone can open into a small JPEG before uploading it:
 * large camera photos (even 50 MP), screenshots and other formats the browser
 * decodes. The result is at most 800 px per side and normally under 100 KB,
 * re-encoded by the canvas, so it carries no location or camera metadata.
 */
const MAX_INPUT_BYTES = 40 * 1024 * 1024;
const TARGET_BYTES = 100 * 1024;
const LIMIT_BYTES = 128 * 1024;
const STEPS = [
  { side: 800, quality: 0.72 },
  { side: 800, quality: 0.6 },
  { side: 640, quality: 0.6 },
  { side: 640, quality: 0.5 },
  { side: 480, quality: 0.5 },
  { side: 360, quality: 0.45 },
] as const;

export class PhotoPreparationError extends Error {}

type Source = { image: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: File): Promise<Source> {
  if (typeof createImageBitmap === 'function') {
    // Very large photos are decoded already reduced, which keeps memory low.
    const options: ImageBitmapOptions = file.size > 6 * 1024 * 1024
      ? { imageOrientation: 'from-image', resizeWidth: 1600, resizeQuality: 'high' }
      : { imageOrientation: 'from-image' };
    try {
      const bitmap = await createImageBitmap(file, options);
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch { /* fall back to an image element below */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { image: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new PhotoPreparationError('No pudimos abrir esta foto en este teléfono. Probá con otra foto o con una captura de pantalla.');
  }
}

function encode(source: Source, side: number, quality: number) {
  const scale = Math.min(1, side / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoPreparationError('No pudimos preparar la foto. Intentá de nuevo.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source.image, 0, 0, canvas.width, canvas.height);
  return new Promise<{ blob: Blob; dataUrl: () => string }>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve({ blob, dataUrl: () => canvas.toDataURL('image/jpeg', quality) }) : reject(new PhotoPreparationError('No pudimos preparar la foto. Intentá de nuevo.'))),
      'image/jpeg',
      quality,
    ),
  );
}

export async function prepareWishPhoto(file: File): Promise<{ blob: Blob; dataUrl: () => string }> {
  if (file.type && !file.type.startsWith('image/')) throw new PhotoPreparationError('Elegí una foto o una imagen.');
  if (file.size > MAX_INPUT_BYTES) throw new PhotoPreparationError('Esta foto pesa más de 40 MB. Elegí otra o hacé una captura de pantalla.');
  const source = await decode(file);
  try {
    if (!source.width || !source.height) throw new PhotoPreparationError('No pudimos abrir esta foto. Probá con otra.');
    let last: { blob: Blob; dataUrl: () => string } | null = null;
    for (const { side, quality } of STEPS) {
      last = await encode(source, side, quality);
      if (last.blob.size <= TARGET_BYTES) return last;
    }
    if (last && last.blob.size <= LIMIT_BYTES) return last;
    throw new PhotoPreparationError('Esta foto tiene demasiado detalle. Probá con otra o con una captura de pantalla.');
  } finally {
    source.release();
  }
}
