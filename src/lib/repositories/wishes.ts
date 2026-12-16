import 'server-only';
import { PublicError } from '@/lib/data/errors';
import { dbQuery, dbTransaction } from '@/lib/db/client';
import { toIsoTimestamp } from '@/lib/date/timestamps';
import { assertIdeasEnabled } from './exchange-settings';

export interface WishRow {
  has_photo: boolean;
  id: string;
  user_id: string;
  title: string;
  description: string;
  url: string | null;
  approximate_price: string | null;
  currency: 'CRC' | 'USD';
  priority: 'alta' | 'media' | 'baja';
  created_at: string;
  updated_at: string;
}

export interface SaveWishInput {
  id?: string;
  title: string;
  description?: string;
  url?: string;
  approximatePrice?: number;
  currency?: 'CRC' | 'USD';
  priority?: 'alta' | 'media' | 'baja';
  /** Client-generated id of this creation attempt; retries return the same wish. */
  clientRequestId?: string;
}

/**
 * Wishes per person (each represented person counts separately). Far above
 * normal use; it bounds storage on the free plan. Existing lists above the
 * limit stay intact; only new wishes are refused.
 */
export const MAX_WISHES_PER_PERSON = 100;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_CURRENCIES = new Set(['CRC', 'USD']);
const VALID_PRIORITIES = new Set(['alta', 'media', 'baja']);
const MAX_URL_LENGTH = 2048;

function normalizeWishInput(input: SaveWishInput) {
  if (!input || typeof input !== 'object') {
    throw new PublicError('Datos de deseo inválidos.');
  }
  if (input.id !== undefined && (typeof input.id !== 'string' || !UUID_REGEX.test(input.id))) {
    throw new PublicError('Identificador de deseo inválido.');
  }
  if (input.clientRequestId !== undefined && (typeof input.clientRequestId !== 'string' || !UUID_REGEX.test(input.clientRequestId))) {
    throw new PublicError('Intento de guardado inválido. Recargá la página.');
  }
  if (typeof input.title !== 'string' || input.title.includes('\0') || input.title.trim().length === 0 || input.title.trim().length > 150) {
    throw new PublicError('El título del deseo debe tener entre 1 y 150 caracteres.');
  }
  if (input.description !== undefined && (typeof input.description !== 'string' || input.description.includes('\0') || input.description.length > 500)) {
    throw new PublicError('La descripción no puede superar los 500 caracteres.');
  }
  let url: string | null = null;
  if (input.url !== undefined) {
    if (typeof input.url !== 'string' || input.url.includes('\0') || input.url.length > MAX_URL_LENGTH) {
      throw new PublicError('El enlace ingresado no es válido o es demasiado largo.');
    }
    const trimmedUrl = input.url.trim();
    if (trimmedUrl.length > 0) {
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new PublicError('El enlace del deseo debe comenzar con http:// o https://.');
        }
        url = trimmedUrl;
      } catch (err) {
        if (err instanceof PublicError) throw err;
        throw new PublicError('El enlace ingresado no es una URL válida.');
      }
    }
  }
  let price: number | null = null;
  if (input.approximatePrice !== undefined && input.approximatePrice !== null) {
    if (
      typeof input.approximatePrice !== 'number' ||
      !Number.isFinite(input.approximatePrice) ||
      input.approximatePrice < 0 ||
      input.approximatePrice > 100_000_000 ||
      Math.abs(Math.round(input.approximatePrice * 100) - input.approximatePrice * 100) > 0.000001
    ) {
      throw new PublicError('El precio aproximado debe ser un número válido no negativo con hasta dos decimales.');
    }
    price = input.approximatePrice;
  }
  const currency = input.currency || 'CRC';
  if (!VALID_CURRENCIES.has(currency)) {
    throw new PublicError('Moneda inválida.');
  }
  const priority = input.priority || 'media';
  if (!VALID_PRIORITIES.has(priority)) {
    throw new PublicError('Prioridad inválida.');
  }
  return {
    id: input.id,
    title: input.title.trim(),
    description: input.description?.trim() || '',
    url,
    price,
    currency,
    priority,
    clientRequestId: input.clientRequestId ?? null,
  };
}

export async function getMyWishes(userId: string) {
  // 1. Fetch all user wishes
  // Wishes and their selections are independent reads: one round trip.
  const [wishesRes, selectionsRes] = await Promise.all([dbQuery<WishRow>(
    `SELECT id, user_id, title, description, url, approximate_price::text, currency, priority, created_at::text, updated_at::text, EXISTS(SELECT 1 FROM wish_photos f WHERE f.wish_id = wishes.id) AS has_photo
     FROM wishes
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  ), dbQuery<{ wish_id: string; exchange_id: string }>(
    `SELECT wish_id, exchange_id
     FROM wish_selections
     WHERE user_id = $1`,
    [userId]
  )]);

  const selectionsMap = new Map<string, string[]>();
  for (const s of selectionsRes.rows) {
    const list = selectionsMap.get(s.wish_id) || [];
    list.push(s.exchange_id);
    selectionsMap.set(s.wish_id, list);
  }

  return wishesRes.rows.map((w) => ({
    id: w.id,
    hasPhoto: w.has_photo,
    title: w.title,
    description: w.description || '',
    url: w.url || '',
    approximatePrice: w.approximate_price ? Number(w.approximate_price) : undefined,
    currency: w.currency,
    priority: w.priority,
    selectedInExchanges: selectionsMap.get(w.id) || [],
    createdAt: toIsoTimestamp(w.created_at) ?? '',
  }));
}

export async function saveWish(userId: string, input: SaveWishInput): Promise<{ wishId: string }> {
  const wish = normalizeWishInput(input);

  if (wish.id) {
    // Update existing wish with ownership check
    const res = await dbQuery<{ id: string }>(
      `UPDATE wishes
       SET title = $1, description = $2, url = $3, approximate_price = $4, currency = $5, priority = $6, updated_at = now()
       WHERE id = $7 AND user_id = $8
       RETURNING id`,
      [
        wish.title,
        wish.description,
        wish.url,
        wish.price,
        wish.currency,
        wish.priority,
        wish.id,
        userId,
      ]
    );

    if (res.rowCount === 0) {
      throw new PublicError('Deseo no encontrado o sin autorización para editarlo.');
    }
    return { wishId: res.rows[0].id };
  }
  return await dbTransaction(async (client) => {
    await client.query('SELECT user_id FROM profiles WHERE user_id = $1 FOR UPDATE', [userId]);
    if (wish.clientRequestId) {
      const existing = await client.query<{ id: string }>('SELECT id FROM wishes WHERE user_id = $1 AND client_request_id = $2', [userId, wish.clientRequestId]);
      if (existing.rows[0]) return { wishId: existing.rows[0].id };
    }
    const count = await client.query<{ n: number }>('SELECT count(*)::int AS n FROM wishes WHERE user_id = $1', [userId]);
    if (count.rows[0].n >= MAX_WISHES_PER_PERSON) {
      throw new PublicError(`Ya tenés ${MAX_WISHES_PER_PERSON} ideas guardadas. Borrá alguna antes de agregar otra.`);
    }
    const res = await client.query<{ id: string }>(
      `INSERT INTO wishes (user_id, title, description, url, approximate_price, currency, priority, client_request_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        userId,
        wish.title,
        wish.description,
        wish.url,
        wish.price,
        wish.currency,
        wish.priority,
        wish.clientRequestId,
      ]
    );
    return { wishId: res.rows[0].id };
  });
}

export async function deleteWish(userId: string, wishId: string): Promise<boolean> {
  if (!UUID_REGEX.test(wishId)) {
    throw new PublicError('Identificador de deseo inválido.');
  }
  const res = await dbQuery(
    `DELETE FROM wishes WHERE id = $1 AND user_id = $2`,
    [wishId, userId]
  );
  if (res.rowCount === 0) {
    throw new PublicError('No encontramos ese deseo en tu lista.');
  }
  return true;
}

export async function toggleWishInExchange(
  userId: string,
  exchangeId: string,
  wishId: string,
  selected: boolean
): Promise<boolean> {
  if (!UUID_REGEX.test(exchangeId) || !UUID_REGEX.test(wishId)) {
    throw new PublicError('Identificador inválido.');
  }
  return await dbTransaction(async (client) => {
    // 1. Lock the exchange row first, matching settings, membership, and lifecycle mutations
    await client.query('SELECT id FROM exchanges WHERE id = $1 FOR UPDATE', [exchangeId]);

    // 2. Verify wish belongs to user
    const wishRes = await client.query(
      `SELECT id FROM wishes WHERE id = $1 AND user_id = $2`,
      [wishId, userId]
    );
    if (wishRes.rowCount === 0) {
      throw new PublicError('Deseo no encontrado o no pertenece a tu cuenta.');
    }

    // 3. Verify user is an approved member of the exchange
    const memRes = await client.query<{ status: string }>(
      `SELECT e.status
       FROM exchanges e
       JOIN memberships m ON m.exchange_id = e.id
       WHERE e.id = $1 AND m.user_id = $2 AND m.status = 'approved'`,
      [exchangeId, userId]
    );
    if (memRes.rowCount === 0) {
      throw new PublicError('Para compartir deseos tenés que estar aprobado en el intercambio.');
    }

    if (selected) {
      if (['finalizado', 'cancelado'].includes(memRes.rows[0].status)) {
        throw new PublicError('Este intercambio ya cerró; no podés compartir nuevas ideas.');
      }
      // Taking an idea out stays possible; sharing a new one needs ideas on.
      await assertIdeasEnabled(exchangeId, client);
      await client.query(
        `INSERT INTO wish_selections (exchange_id, wish_id, user_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (exchange_id, wish_id) DO NOTHING`,
        [exchangeId, wishId, userId]
      );
    } else {
      await client.query(
        `DELETE FROM wish_selections
         WHERE exchange_id = $1 AND wish_id = $2 AND user_id = $3`,
        [exchangeId, wishId, userId]
      );
    }

    return true;
  });
}
