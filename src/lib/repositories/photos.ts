import 'server-only';
import { dbQuery, dbTransaction } from '@/lib/db/client';
import { PublicError } from '@/lib/data/errors';
import { logError, logEvent } from '@/lib/observability/log';
import { MAX_STORED_PHOTO_BYTES, stripJpegMetadata } from '@/lib/images/jpeg';

/**
 * Sizes tried in order until the photo fits in storage: detailed photos get
 * smaller instead of being refused. The browser already sends a reduced JPEG,
 * so the first attempt almost always fits.
 */
const ATTEMPTS = [
  { side: 800, quality: 70 },
  { side: 640, quality: 60 },
  { side: 480, quality: 50 },
  { side: 360, quality: 45 },
] as const;
const TOO_DETAILED = 'Esta imagen tiene demasiado detalle. Elegí otra foto o hacé una captura de pantalla.';

async function viaImagesBinding(bytes: Uint8Array) {
  const { env } = await import('cloudflare:workers');
  if (!env.IMAGES) throw new Error('IMAGES binding missing');
  const info = await env.IMAGES.info(new Blob([new Uint8Array(bytes)]).stream());
  if (info.width * info.height > 20_000_000) throw new PublicError('La imagen es demasiado grande.');
  for (const { side, quality } of ATTEMPTS) {
    const optimized = await env.IMAGES.input(new Blob([new Uint8Array(bytes)]).stream())
      .transform({ width: side, height: side, fit: 'scale-down' })
      .output({ format: 'image/webp', quality, anim: false });
    const photo = Buffer.from(await optimized.response().arrayBuffer());
    if (photo.byteLength <= MAX_STORED_PHOTO_BYTES) return photo;
  }
  throw new PublicError(TOO_DETAILED);
}

async function viaSharp(data: Buffer) {
  const { default: sharp } = await import('sharp');
  for (const { side, quality } of ATTEMPTS) {
    const photo = await sharp(data, { limitInputPixels: 20_000_000, animated: false }).rotate().resize(side, side, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality }).toBuffer();
    if (photo.byteLength <= MAX_STORED_PHOTO_BYTES) return photo;
  }
  throw new PublicError(TOO_DETAILED);
}

export async function normalizeWishImage(bytes: Uint8Array) {
  if (bytes.byteLength > 1024 * 1024) throw new PublicError('La imagen debe pesar como máximo 1 MB antes de procesarla.');
  const data = Buffer.from(bytes);
  const raster = (data[0] === 0xff && data[1] === 0xd8) || data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || (data.toString('ascii',0,4) === 'RIFF' && data.toString('ascii',8,12) === 'WEBP');
  if (!raster) throw new PublicError('Usá una imagen JPG, PNG o WebP.');
  const workers = navigator.userAgent === 'Cloudflare-Workers';
  try {
    if (!workers) return await viaSharp(data);
    try {
      return await viaImagesBinding(bytes);
    } catch (error) {
      if (error instanceof PublicError) throw error;
      // The image service failed: a small JPEG the browser already reduced is
      // stored without its metadata instead of refusing the photo.
      const stripped = stripJpegMetadata(bytes);
      logError('wish_photo.images_binding_failed', error, { fallback: Boolean(stripped) });
      if (stripped) return Buffer.from(stripped);
      throw error;
    }
  } catch (e) {
    if (e instanceof PublicError) throw e;
    logEvent('warn', 'wish_photo.unreadable', { runtime: workers ? 'workers' : 'node', bytes: bytes.byteLength });
    throw new PublicError('No pudimos leer esta imagen. Probá con otra foto.');
  }
}
export function wishPhotoContentType(bytes: Uint8Array): 'image/jpeg' | 'image/webp' {
  return bytes.length >= 12 && Buffer.from(bytes).toString('ascii', 0, 4) === 'RIFF' &&
    Buffer.from(bytes).toString('ascii', 8, 12) === 'WEBP' ? 'image/webp' : 'image/jpeg';
}
export async function storeWishPhoto(userId: string, wishId: string, image: Uint8Array) {
  const normalized = await normalizeWishImage(image);
  return dbTransaction(async client => {
    await client.query("SELECT name FROM app_locks WHERE name = 'wish-photos' FOR UPDATE");
    const owned = await client.query(`SELECT w.id FROM wishes w JOIN profiles p ON p.user_id = w.user_id WHERE w.id = $1 AND (w.user_id = $2 OR p.guardian_user_id = $2)`, [wishId, userId]);
    if (!owned.rowCount) throw new PublicError('Este deseo no pertenece a tu cuenta.');
    const quota = await client.query<{ total: string; mine: string; current_size: string }>(`SELECT COALESCE(sum(octet_length(f.image)),0)::text AS total,
      count(*) FILTER (WHERE w.user_id = $1 OR p.guardian_user_id = $1)::text AS mine,
      COALESCE(max(octet_length(f.image)) FILTER (WHERE f.wish_id = $2),0)::text AS current_size
      FROM wish_photos f JOIN wishes w ON w.id = f.wish_id JOIN profiles p ON p.user_id = w.user_id`, [userId, wishId]);
    const q = quota.rows[0];
    if (Number(q.total) - Number(q.current_size) + normalized.byteLength > 25 * 1024 * 1024 || (Number(q.mine) >= 20 && !Number(q.current_size))) throw new PublicError('Se alcanzó la cuota de fotos del piloto. Quitá una foto antes de agregar otra.');
    await client.query('INSERT INTO wish_photos (wish_id, image) VALUES ($1, $2) ON CONFLICT (wish_id) DO UPDATE SET image = EXCLUDED.image, updated_at = now()', [wishId, normalized]);
    return true;
  });
}
export async function deleteWishPhoto(userId: string, wishId: string) {
  await dbQuery(`DELETE FROM wish_photos f USING wishes w, profiles p WHERE f.wish_id = w.id AND p.user_id = w.user_id AND w.id = $1 AND (w.user_id = $2 OR p.guardian_user_id = $2)`, [wishId, userId]);
  return true;
}
/**
 * Who sees a photo: its owner, the owner's guardian, the current giver in a
 * drawn exchange where the idea is shared and ideas are on, and, when the
 * organizer made ideas visible to the group, every approved member of an open
 * exchange where the idea is shared.
 */
export async function readWishPhoto(userId: string, wishId: string) {
  const result = await dbQuery<{ image: Uint8Array }>(`SELECT f.image FROM wish_photos f JOIN wishes w ON w.id = f.wish_id JOIN profiles p ON p.user_id = w.user_id
    WHERE w.id = $1 AND (w.user_id = $2 OR p.guardian_user_id = $2 OR EXISTS (
      SELECT 1 FROM wish_selections ws JOIN exchanges e ON e.id = ws.exchange_id AND e.status = 'sorteado'
      LEFT JOIN exchange_settings s ON s.exchange_id = e.id
      JOIN draw_versions dv ON dv.exchange_id = e.id AND dv.version_number = e.current_draw_version
      JOIN assignments a ON a.draw_version_id = dv.id AND a.receiver_id = w.user_id AND a.giver_id = $2
      JOIN memberships mg ON mg.exchange_id = e.id AND mg.user_id = a.giver_id AND mg.status = 'approved'
      JOIN memberships mr ON mr.exchange_id = e.id AND mr.user_id = a.receiver_id AND mr.status = 'approved'
      WHERE ws.wish_id = w.id AND ws.user_id = w.user_id AND COALESCE(s.ideas_enabled, true)
    ) OR EXISTS (
      SELECT 1 FROM wish_selections ws JOIN exchanges e ON e.id = ws.exchange_id AND e.status NOT IN ('finalizado', 'cancelado')
      JOIN exchange_settings s ON s.exchange_id = e.id AND s.ideas_enabled AND s.ideas_public
      JOIN memberships mv ON mv.exchange_id = e.id AND mv.user_id = $2 AND mv.status = 'approved'
      JOIN memberships mo ON mo.exchange_id = e.id AND mo.user_id = w.user_id AND mo.status = 'approved'
      WHERE ws.wish_id = w.id AND ws.user_id = w.user_id))`, [wishId, userId]);
  return result.rows[0]?.image || null;
}
