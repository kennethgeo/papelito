import 'server-only';
import { PublicError } from '@/lib/data/errors';
import { insertInitialSettings, settingsColumns, settingsFromRow, settingsNoticeColumn, type SettingsRow } from './exchange-settings';
import { needsWaitingSlot, assertApprovalSlot, queueMember, syncFullWaitlist } from './organization';
import crypto from 'node:crypto';
import { dbQuery, dbTransaction } from '@/lib/db/client';
import { getCostaRicaTodayDate } from '@/lib/date/costa-rica';
import { toIsoTimestamp } from '@/lib/date/timestamps';
import { replaceDrawRestrictions, type DrawRestriction } from './draw-restrictions';
import { detailsChangeNotice, validateExchangeDetails, type ExchangeDetails } from '@/lib/exchange-details';
import type { OwnPaperState, ThemeKey } from '@/types';
import {
  areExtraThemesEnabled,
  EXTRA_THEME_DISABLED_MESSAGE,
  isAllowedThemeKey,
  isThemeKey,
} from '@/lib/theme';
import {
  purgeExpiredClosedExchangesWithClient,
  type PurgeExpiredExchangesOptions,
  type PurgeExpiredExchangesResult,
} from '@/lib/retention/cleanup';

export interface CreateExchangeInput {
  name: string;
  description?: string;
  eventDate: string; // YYYY-MM-DD
  registrationDeadline: string; // YYYY-MM-DD
  budgetAmount: number;
  currency: 'CRC' | 'USD';
  suggestedTheme: ThemeKey;
  selectedTheme: ThemeKey;
  requiresApproval: boolean;
  previousExchangeId?: string;
  /** Client-generated id of this creation attempt; retries return the same exchange. */
  clientRequestId?: string;
  /** How complete the exchange is; «completo» when absent (or copied when repeating one). */
  level?: 'solo_sorteo' | 'con_ideas' | 'completo';
}

export async function updateExchangeDetails(
  exchangeId: string,
  actorId: string,
  next: ExchangeDetails,
  previous: ExchangeDetails,
) {
  if (!next || typeof next !== 'object' || !previous || typeof previous !== 'object') {
    throw new PublicError('Revisá los datos del intercambio antes de guardar.');
  }
  return dbTransaction(async client => {
    await client.query('SELECT id FROM exchanges WHERE id = $1 FOR UPDATE', [exchangeId]);
    const result = await client.query<{
      organizer_id: string;
      status: string;
      event_date: string;
      registration_deadline: string;
      budget_amount: string;
      description: string | null;
    }>(
      `SELECT e.organizer_id, e.status, e.event_date::text, e.registration_deadline::text,
              e.budget_amount::text, e.description
       FROM exchanges e JOIN memberships m ON m.exchange_id = e.id
       WHERE e.id = $1 AND m.user_id = $2 AND m.status = 'approved'`,
      [exchangeId, actorId],
    );
    const exchange = result.rows[0];
    if (!exchange) throw new PublicError('Este intercambio no está disponible para tu cuenta.');
    if (exchange.organizer_id !== actorId) throw new PublicError('Solo quien organiza puede editar los datos del intercambio.');
    if (exchange.status === 'finalizado' || exchange.status === 'cancelado') {
      throw new PublicError('Este intercambio ya cerró y sus datos se conservan en el historial.');
    }
    const current = {
      eventDate: exchange.event_date,
      registrationDeadline: exchange.registration_deadline,
      budgetAmount: Number(exchange.budget_amount),
      description: exchange.description ?? '',
    };
    const invalid = validateExchangeDetails(next, current, exchange.status === 'inscripcion_abierta', getCostaRicaTodayDate());
    if (invalid) throw new PublicError(invalid);
    const updated = { ...next, description: next.description.trim() };
    const notice = detailsChangeNotice(current, updated);
    if (!notice) return;
    if (detailsChangeNotice(current, previous)) {
      throw new PublicError('Los datos cambiaron en otra pantalla. Actualizá el intercambio antes de volver a guardar.');
    }

    await client.query(
      `UPDATE exchanges SET event_date = $2, registration_deadline = $3, budget_amount = $4,
              description = $5, updated_at = now() WHERE id = $1`,
      [exchangeId, updated.eventDate, updated.registrationDeadline, updated.budgetAmount, updated.description],
    );
    if (updated.registrationDeadline > current.registrationDeadline) {
      await client.query(
        `UPDATE invitations
         SET expires_at = GREATEST(expires_at, (($2::date + 31)::timestamp AT TIME ZONE 'America/Costa_Rica') - interval '1 millisecond')
         WHERE exchange_id = $1 AND revoked_at IS NULL`,
        [exchangeId, updated.registrationDeadline],
      );
    }
    await client.query(
      `INSERT INTO exchange_settings (exchange_id, change_notice, change_notice_at)
       VALUES ($1, $2, now())
       ON CONFLICT (exchange_id) DO UPDATE
       SET change_notice = EXCLUDED.change_notice, change_notice_at = EXCLUDED.change_notice_at`,
      [exchangeId, notice],
    );
  });
}

/**
 * Active (not closed) exchanges one person may organize at once. Generous for
 * families and offices; it bounds abuse of the free database. Existing groups
 * above the limit keep working; only new creations are refused.
 */
export const MAX_ACTIVE_ORGANIZED_EXCHANGES = 20;

function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

function getInviteCipherKey(): Buffer {
  const dedicatedSecret = process.env.INVITATION_TOKEN_SECRET?.trim();
  const authSecret = process.env.NEON_AUTH_COOKIE_SECRET?.trim();
  const secret =
    dedicatedSecret && dedicatedSecret.length >= 32
      ? dedicatedSecret
      : authSecret && authSecret.length >= 32
        ? authSecret
        : null;

  if (!secret) {
    throw new Error(
      'Falta configurar INVITATION_TOKEN_SECRET o NEON_AUTH_COOKIE_SECRET (mínimo 32 caracteres) en el servidor para cifrar tokens de invitación.'
    );
  }

  return Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(secret, 'utf8'),
      Buffer.from('papelito-invite-token-salt-v1', 'utf8'),
      Buffer.from('papelito-aes-256-gcm-invite-token-key-v1', 'utf8'),
      32
    )
  );
}

function encryptInviteToken(rawToken: string): string {
  const key = getInviteCipherKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(rawToken, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptInviteToken(payload: string): string | null {
  try {
    const parts = payload.split(':');
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, dataHex] = parts;
    const key = getInviteCipherKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export async function createExchangeWithInvitation(
  organizerId: string,
  input: CreateExchangeInput
): Promise<{ exchangeId: string; inviteToken: string }> {
  if (!input.name || input.name.trim().length === 0) {
    throw new PublicError('El nombre del intercambio es obligatorio.');
  }
  if (input.budgetAmount <= 0) {
    throw new PublicError('El presupuesto debe ser mayor a cero.');
  }
  if (!input.eventDate || !input.registrationDeadline) {
    throw new PublicError('Las fechas del evento y cierre de inscripción son obligatorias.');
  }
  if (!isThemeKey(input.suggestedTheme) || !isThemeKey(input.selectedTheme)) {
    throw new PublicError('Tema visual inválido.');
  }
  const extraThemesEnabled = areExtraThemesEnabled();
  if (
    !isAllowedThemeKey(input.suggestedTheme, extraThemesEnabled) ||
    !isAllowedThemeKey(input.selectedTheme, extraThemesEnabled)
  ) {
    throw new PublicError(EXTRA_THEME_DISABLED_MESSAGE);
  }

  return await dbTransaction(async (client) => {
    // Serialize creations by the same person so the retry lookup and the quota
    // see each other's committed rows.
    await client.query('SELECT user_id FROM profiles WHERE user_id = $1 FOR UPDATE', [organizerId]);
    if (input.clientRequestId) {
      const existing = await client.query<{ id: string }>(
        'SELECT id FROM exchanges WHERE organizer_id = $1 AND client_request_id = $2', [organizerId, input.clientRequestId]);
      if (existing.rows[0]) {
        const invitation = await client.query<{ encrypted_token: string }>(
          `SELECT encrypted_token FROM invitations WHERE exchange_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1`,
          [existing.rows[0].id]);
        const token = invitation.rows[0] ? decryptInviteToken(invitation.rows[0].encrypted_token) : null;
        return { exchangeId: existing.rows[0].id, inviteToken: token ?? '' };
      }
    }
    const active = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM exchanges WHERE organizer_id = $1 AND status NOT IN ('finalizado', 'cancelado')`, [organizerId]);
    if (active.rows[0].n >= MAX_ACTIVE_ORGANIZED_EXCHANGES) {
      throw new PublicError(`Ya organizás ${MAX_ACTIVE_ORGANIZED_EXCHANGES} intercambios activos. Finalizá o cancelá alguno antes de crear otro.`);
    }
    if (input.previousExchangeId) {
      const source = await client.query<{ organizer_id: string }>(
        'SELECT organizer_id FROM exchanges WHERE id = $1 FOR SHARE', [input.previousExchangeId]);
      if (source.rows[0]?.organizer_id !== organizerId) throw new PublicError('Solo podés repetir un intercambio que organizás.');
    }
    // 1. Insert exchange
    const exRes = await client.query<{ id: string }>(
      `INSERT INTO exchanges (
        organizer_id, name, description, event_date, registration_deadline,
        budget_amount, currency, suggested_theme, selected_theme, requires_approval, status, client_request_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'inscripcion_abierta', $11)
      RETURNING id`,
      [
        organizerId,
        input.name.trim(),
        input.description?.trim() || '',
        input.eventDate,
        input.registrationDeadline,
        input.budgetAmount,
        input.currency,
        input.suggestedTheme,
        input.selectedTheme,
        input.requiresApproval,
        input.clientRequestId ?? null,
      ]
    );

    const exchangeId = exRes.rows[0].id;
    if (input.previousExchangeId) await client.query('UPDATE exchanges SET previous_exchange_id = $2 WHERE id = $1', [exchangeId, input.previousExchangeId]);

    // 2. Insert organizer membership (automatically approved)
    await client.query(
      `INSERT INTO memberships (exchange_id, user_id, is_organizer, status, approved_at, approved_by)
       VALUES ($1, $2, true, 'approved', now(), $2)
       ON CONFLICT (exchange_id, user_id) DO NOTHING`,
      [exchangeId, organizerId]
    );

    // What the exchange includes: the level chosen, or the settings of the
    // exchange it repeats (without its change notice).
    if (input.level) await insertInitialSettings(client, exchangeId, input.level);
    else if (input.previousExchangeId) {
      await client.query(
        `INSERT INTO exchange_settings (exchange_id, level, ideas_enabled, ideas_public, ideas_note, tastes_enabled, messages_enabled, gathering_enabled)
         SELECT $1, level, ideas_enabled, ideas_public, ideas_note, tastes_enabled, messages_enabled, gathering_enabled
         FROM exchange_settings WHERE exchange_id = $2`,
        [exchangeId, input.previousExchangeId]
      );
    }

    // 3. Generate cryptographic invitation token; store SHA-256 hash + AES-256-GCM ciphertext (never plaintext)
    const inviteToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = hashInviteToken(inviteToken);
    const encryptedToken = encryptInviteToken(inviteToken);
    const deadlineEndMs = new Date(`${input.registrationDeadline}T23:59:59.999-06:00`).getTime();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const minExpiryMs = Date.now() + thirtyDaysMs;
    const expiresAt = new Date(
      Number.isFinite(deadlineEndMs) ? Math.max(minExpiryMs, deadlineEndMs + thirtyDaysMs) : minExpiryMs
    ).toISOString();

    await client.query(
      `INSERT INTO invitations (exchange_id, token_hash, encrypted_token, max_uses, expires_at, created_by)
       VALUES ($1, $2, $3, 100, $4, $5)`,
      [exchangeId, tokenHash, encryptedToken, expiresAt, organizerId]
    );

    return { exchangeId, inviteToken };
  });
}

export async function regenerateExchangeInvitation(
  exchangeId: string,
  actorUserId: string
): Promise<{ inviteToken: string }> {
  return await dbTransaction(async (client) => {
    const exRes = await client.query<{ organizer_id: string; status: string; registration_deadline: string }>(
      `SELECT organizer_id, status, registration_deadline::text FROM exchanges WHERE id = $1 FOR UPDATE`,
      [exchangeId]
    );
    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }
    const ex = exRes.rows[0];
    if (ex.organizer_id !== actorUserId) {
      throw new PublicError('Solo la persona organizadora puede renovar el enlace de invitación.');
    }
    if (ex.status !== 'inscripcion_abierta') {
      throw new PublicError('Solo se puede renovar el enlace mientras la inscripción está abierta.');
    }

    // Revoke previous active invitations
    await client.query(
      `UPDATE invitations SET revoked_at = now() WHERE exchange_id = $1 AND revoked_at IS NULL`,
      [exchangeId]
    );

    const inviteToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = hashInviteToken(inviteToken);
    const encryptedToken = encryptInviteToken(inviteToken);
    const deadlineEndMs = new Date(`${ex.registration_deadline}T23:59:59.999-06:00`).getTime();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const minExpiryMs = Date.now() + thirtyDaysMs;
    const expiresAt = new Date(
      Number.isFinite(deadlineEndMs) ? Math.max(minExpiryMs, deadlineEndMs + thirtyDaysMs) : minExpiryMs
    ).toISOString();

    await client.query(
      `INSERT INTO invitations (exchange_id, token_hash, encrypted_token, max_uses, expires_at, created_by)
       VALUES ($1, $2, $3, 100, $4, $5)`,
      [exchangeId, tokenHash, encryptedToken, expiresAt, actorUserId]
    );

    return { inviteToken };
  });
}

export async function getMyExchanges(userId: string) {
  const res = await dbQuery<{
    id: string;
    name: string;
    description: string;
    event_date: string;
    registration_deadline: string;
    budget_amount: string;
    currency: string;
    status: string;
    selected_theme: string;
    suggested_theme: string;
    requires_approval: boolean;
    min_participants: number;
    current_draw_version: number;
    closed_at: string | null;
    is_organizer: boolean;
    member_status: string;
    organizer_alias: string;
    participant_count: number;
    pending_request_count: number;
    my_wish_count: number;
    own_paper_state: OwnPaperState;
  } & SettingsRow>(
    // One statement whatever the number of groups. The own assignment only joins
    // for an approved member of a drawn group, on the current draw version, and
    // only its state leaves this query: never the receiver or other people's openings.
    `SELECT
       e.id,
       e.name,
       e.description,
       e.event_date::text as event_date,
       e.registration_deadline::text as registration_deadline,
       e.budget_amount::text as budget_amount,
       e.currency,
       e.status,
       e.selected_theme,
       e.suggested_theme,
       e.requires_approval,
       e.min_participants,
       e.current_draw_version,
       e.closed_at::text as closed_at,
       (e.organizer_id = $1) as is_organizer,
       m.status as member_status,
       p.alias as organizer_alias,
       (SELECT count(*)::int FROM memberships m2 WHERE m2.exchange_id = e.id AND m2.status = 'approved') as participant_count,
       CASE WHEN e.organizer_id = $1
         THEN (SELECT count(*)::int FROM memberships m3 WHERE m3.exchange_id = e.id AND m3.status = 'pending')
         ELSE 0 END as pending_request_count,
       (SELECT count(*)::int FROM wish_selections ws WHERE ws.exchange_id = e.id AND ws.user_id = $1) as my_wish_count,
       CASE WHEN own.id IS NULL THEN 'sin_asignacion'
            WHEN own.revealed_at IS NULL THEN 'sin_abrir'
            ELSE 'abierto' END as own_paper_state,
       ${settingsColumns('s')}
     FROM memberships m
     JOIN exchanges e ON e.id = m.exchange_id
     JOIN profiles p ON p.user_id = e.organizer_id
     LEFT JOIN exchange_settings s ON s.exchange_id = e.id
     LEFT JOIN LATERAL (
       SELECT a.id, a.revealed_at
       FROM draw_versions dv
       JOIN assignments a ON a.draw_version_id = dv.id AND a.giver_id = m.user_id
       WHERE dv.exchange_id = e.id AND dv.version_number = e.current_draw_version
     ) own ON m.status = 'approved' AND e.status = 'sorteado' AND e.current_draw_version > 0
     WHERE m.user_id = $1
     ORDER BY e.event_date ASC, e.created_at DESC`,
    [userId]
  );

  return res.rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    eventDate: row.event_date,
    registrationDeadline: row.registration_deadline,
    budgetAmount: Number(row.budget_amount),
    currency: row.currency,
    status: row.status,
    theme: row.selected_theme,
    suggestedTheme: row.suggested_theme,
    requiresApproval: row.requires_approval,
    minParticipants: row.min_participants,
    currentDrawVersion: row.current_draw_version,
    closedAt: toIsoTimestamp(row.closed_at),
    isOrganizer: row.is_organizer,
    memberStatus: row.member_status as 'approved' | 'pending' | 'rejected',
    organizerAlias: row.organizer_alias,
    participantCount: row.participant_count,
    pendingRequestCount: row.pending_request_count,
    myWishCount: row.my_wish_count,
    ownPaperState: row.own_paper_state,
    settings: settingsFromRow(row),
  }));
}

export async function getExchangeDetails(exchangeId: string, userId: string) {
  // 1. Exchange and the caller's membership in one round trip; no row means
  // no access (the same answer whether the group exists or not).
  const exRes = await dbQuery<{
    id: string;
    organizer_id: string;
    name: string;
    description: string;
    event_date: string;
    registration_deadline: string;
    budget_amount: string;
    currency: string;
    suggested_theme: string;
    selected_theme: string;
    manual_theme_override: string | null;
    requires_approval: boolean;
    min_participants: number;
    status: string;
    current_draw_version: number;
    closed_at: string | null;
    organizer_alias: string;
    organizer_avatar: string;
    draw_notice: string | null;
    settings_notice: string | null;
    opened_papers: number | null;
    member_is_organizer: boolean;
    member_status: 'approved' | 'pending' | 'rejected';
  } & SettingsRow>(
    `SELECT
       e.id,
       e.organizer_id,
       e.name,
       e.description,
       e.event_date::text as event_date,
       e.registration_deadline::text as registration_deadline,
       e.budget_amount::text as budget_amount,
       e.currency,
       e.suggested_theme,
       e.selected_theme,
       e.manual_theme_override,
       e.requires_approval,
       e.min_participants,
       e.status,
       e.current_draw_version,
       e.closed_at::text as closed_at,
       p.alias as organizer_alias,
       p.avatar_color as organizer_avatar,
       (SELECT dv.invalidation_reason FROM draw_versions dv
        WHERE dv.exchange_id = e.id AND dv.version_number = e.current_draw_version) AS draw_notice,
       ${settingsNoticeColumn('s', 'e')} AS settings_notice,
       -- Only whoever organizes, and only a count: never who opened.
       CASE WHEN m.is_organizer AND m.status = 'approved' THEN
         (SELECT count(*)::int FROM assignments a
          JOIN draw_versions dv ON dv.id = a.draw_version_id
          WHERE dv.exchange_id = e.id AND dv.version_number = e.current_draw_version AND a.revealed_at IS NOT NULL)
       END AS opened_papers,
       ${settingsColumns('s')},
       m.is_organizer AS member_is_organizer,
       m.status AS member_status
     FROM exchanges e
     JOIN profiles p ON p.user_id = e.organizer_id
     JOIN memberships m ON m.exchange_id = e.id AND m.user_id = $2
     LEFT JOIN exchange_settings s ON s.exchange_id = e.id
     WHERE e.id = $1`,
    [exchangeId, userId]
  );

  if (exRes.rowCount === 0) {
    throw new PublicError('No tenés acceso a este intercambio.');
  }

  const ex = exRes.rows[0];
  const userMembership = { is_organizer: ex.member_is_organizer, status: ex.member_status };
  const isApproved = userMembership.status === 'approved';
  const isOrganizer = userMembership.is_organizer;

  // If pending or rejected, return restricted view without participant details, exclusions, or invite token
  if (!isApproved) {
    return {
      exchange: {
        id: ex.id,
        name: ex.name,
        description: ex.description,
        eventDate: ex.event_date,
        registrationDeadline: ex.registration_deadline,
        budgetAmount: Number(ex.budget_amount),
        currency: ex.currency,
        suggestedTheme: ex.suggested_theme,
        selectedTheme: ex.selected_theme,
        manualThemeOverride: ex.manual_theme_override,
        requiresApproval: ex.requires_approval,
        minParticipants: ex.min_participants,
        status: ex.status,
        currentDrawVersion: ex.current_draw_version,
        closedAt: toIsoTimestamp(ex.closed_at),
        organizerAlias: ex.organizer_alias,
        isCurrentUserOrganizer: false,
        currentUserMemberStatus: userMembership.status,
        settings: settingsFromRow(ex),
      },
      participants: [],
      exclusions: [],
      invitationToken: null,
    };
  }

  // 3. For approved members, fetch approved participants (or all for organizer so they can manage pending/rejected)
  // Whether each person opened their own papelito in the current draw: the whole
  // group sees it, but only as opened or not, never whom the papelito names.
  const PAPER_OPENED_COLUMN = `(SELECT a.revealed_at IS NOT NULL
          FROM exchanges e
          JOIN draw_versions dv ON dv.exchange_id = e.id AND dv.version_number = e.current_draw_version
          JOIN assignments a ON a.draw_version_id = dv.id AND a.giver_id = m.user_id
          WHERE e.id = m.exchange_id AND e.status = 'sorteado') AS paper_opened`;
  const partQuery = isOrganizer
    ? `SELECT
         m.id as membership_id,
         m.user_id,
         m.is_organizer,
         m.status,
         m.joined_at::text,
         p.alias,
         p.avatar_color,
         (p.guardian_user_id IS NOT NULL) AS represented,
         (SELECT count(*)::int FROM wish_selections ws WHERE ws.exchange_id = m.exchange_id AND ws.user_id = m.user_id) as wish_count,
         ${PAPER_OPENED_COLUMN}
       FROM memberships m
       JOIN profiles p ON p.user_id = m.user_id
       WHERE m.exchange_id = $1
       ORDER BY m.is_organizer DESC, p.alias ASC`
    : `SELECT
         m.id as membership_id,
         m.user_id,
         m.is_organizer,
         m.status,
         m.joined_at::text,
         p.alias,
         p.avatar_color,
         (p.guardian_user_id IS NOT NULL) AS represented,
         (SELECT count(*)::int FROM wish_selections ws WHERE ws.exchange_id = m.exchange_id AND ws.user_id = m.user_id) as wish_count,
         ${PAPER_OPENED_COLUMN}
       FROM memberships m
       JOIN profiles p ON p.user_id = m.user_id
       WHERE m.exchange_id = $1 AND m.status = 'approved'
       ORDER BY m.is_organizer DESC, p.alias ASC`;

  const partPromise = dbQuery<{
    membership_id: string;
    user_id: string;
    is_organizer: boolean;
    status: 'approved' | 'pending' | 'rejected';
    joined_at: string;
    alias: string;
    avatar_color: string;
    represented: boolean;
    wish_count: number;
    /** Null when the person has no papelito in the current draw. */
    paper_opened: boolean | null;
  }>(partQuery, [exchangeId]);

  // 2. Participants, restrictions and the organizer's invitation in parallel.
  const exclPromise = isOrganizer
    ? dbQuery<{ id: string; giver_user_id: string; receiver_user_id: string }>(
        `SELECT id, giver_user_id, receiver_user_id FROM exclusions WHERE exchange_id = $1`,
        [exchangeId]
      )
    : null;
  const invPromise = isOrganizer
    ? dbQuery<{ encrypted_token: string }>(
        `SELECT encrypted_token FROM invitations
         WHERE exchange_id = $1 AND revoked_at IS NULL AND expires_at > now() AND use_count < max_uses
         ORDER BY created_at DESC LIMIT 1`,
        [exchangeId]
      )
    : null;
  const [partRes, exclRes, invRes] = await Promise.all([partPromise, exclPromise, invPromise]);
  const exclusions: Array<{ id: string; giverId: string; receiverId: string }> = (exclRes?.rows ?? []).map((r) => ({
    id: r.id,
    giverId: r.giver_user_id,
    receiverId: r.receiver_user_id,
  }));
  // Decrypt the active invitation token ONLY for the organizer.
  const inviteToken = invRes && invRes.rowCount > 0 ? decryptInviteToken(invRes.rows[0].encrypted_token) : null;

  return {
    exchange: {
      id: ex.id,
      name: ex.name,
      description: ex.description,
      eventDate: ex.event_date,
      registrationDeadline: ex.registration_deadline,
      budgetAmount: Number(ex.budget_amount),
      currency: ex.currency,
      suggestedTheme: ex.suggested_theme,
      selectedTheme: ex.selected_theme,
      manualThemeOverride: ex.manual_theme_override,
      requiresApproval: ex.requires_approval,
      minParticipants: ex.min_participants,
      status: ex.status,
      currentDrawVersion: ex.current_draw_version,
      closedAt: toIsoTimestamp(ex.closed_at),
      drawNotice: ex.draw_notice,
      settingsNotice: ex.settings_notice,
      ...(isOrganizer ? { openedPapers: Number(ex.opened_papers ?? 0) } : {}),
      organizerAlias: ex.organizer_alias,
      isCurrentUserOrganizer: isOrganizer,
      currentUserMemberStatus: userMembership.status,
      settings: settingsFromRow(ex),
    },
    participants: partRes.rows.map((p) => ({
      membershipId: p.membership_id,
      userId: p.user_id,
      alias: p.alias,
      avatarColor: p.avatar_color,
      isOrganizer: p.is_organizer,
      status: p.status,
      joinedAt: toIsoTimestamp(p.joined_at) ?? '',
      wishCount: p.wish_count,
      represented: p.represented,
      ...(typeof p.paper_opened === 'boolean' ? { paperOpened: p.paper_opened } : {}),
    })),
    exclusions,
    invitationToken: inviteToken,
  };
}

export async function manageMemberStatus(
  exchangeId: string,
  targetUserId: string,
  newStatus: 'approved' | 'rejected',
  actorUserId: string
): Promise<boolean> {
  return await dbTransaction(async (client) => {
    // 1. Lock exchange row first (consistent lock order across all exchange mutations)
    const exRes = await client.query<{ organizer_id: string; status: string }>(
      `SELECT organizer_id, status FROM exchanges WHERE id = $1 FOR UPDATE`,
      [exchangeId]
    );
    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }
    const ex = exRes.rows[0];
    if (ex.organizer_id !== actorUserId) {
      throw new PublicError('Solo el organizador puede gestionar a los participantes.');
    }
    if (ex.status === 'sorteado' || ex.status === 'finalizado' || ex.status === 'cancelado') {
      throw new PublicError('No se pueden modificar participantes una vez realizado el sorteo.');
    }

    // 2. Prevent modifying the organizer's own status
    if (targetUserId === ex.organizer_id) {
      throw new PublicError('No se puede modificar el estado del organizador del intercambio.');
    }

    // 3. Verify target membership exists
    const memRes = await client.query<{ id: string; status: string }>(
      `SELECT id, status FROM memberships WHERE exchange_id = $1 AND user_id = $2 FOR UPDATE`,
      [exchangeId, targetUserId]
    );
    if (memRes.rowCount === 0) {
      throw new PublicError('El participante especificado no pertenece a este intercambio.');
    }
    if (newStatus === 'approved' && memRes.rows[0].status !== 'approved') await assertApprovalSlot(client, exchangeId, targetUserId);

    const res = await client.query(
      `UPDATE memberships
       SET status = $1, approved_at = now(), approved_by = $2
       WHERE exchange_id = $3 AND user_id = $4`,
      [newStatus, actorUserId, exchangeId, targetUserId]
    );
    if (newStatus === 'rejected') {
      await client.query(`UPDATE memberships SET status = 'rejected' WHERE exchange_id = $1 AND user_id IN (SELECT user_id FROM profiles WHERE guardian_user_id = $2 AND represented_exchange_id = $1)`, [exchangeId, targetUserId]);
      // Restrictions only apply between approved people; drop the ones that
      // involved this person (or whoever they represent) so none stay orphaned.
      await client.query(`DELETE FROM exclusions WHERE exchange_id = $1 AND (giver_user_id IN (SELECT $2::text UNION SELECT user_id FROM profiles WHERE guardian_user_id = $2 AND represented_exchange_id = $1)
        OR receiver_user_id IN (SELECT $2::text UNION SELECT user_id FROM profiles WHERE guardian_user_id = $2 AND represented_exchange_id = $1))`, [exchangeId, targetUserId]);
    }
    await client.query(`DELETE FROM exchange_waitlist WHERE exchange_id=$1 AND (user_id=$2 OR user_id IN (SELECT user_id FROM memberships WHERE exchange_id=$1 AND status='rejected'))`,[exchangeId,targetUserId]);
    if (newStatus === 'rejected') {
      await client.query(`DELETE FROM exchange_attendance WHERE exchange_id=$1 AND user_id IN (SELECT user_id FROM memberships WHERE exchange_id=$1 AND status='rejected')`,[exchangeId]);
      await client.query(`UPDATE memberships SET rules_read_version=0,rules_read_at=NULL WHERE exchange_id=$1 AND status='rejected'`,[exchangeId]);
    }
    if (newStatus === 'approved') await syncFullWaitlist(client,exchangeId);
    return res.rowCount > 0;
  });
}

export async function updateExchangeTheme(
  exchangeId: string,
  actorUserId: string,
  newTheme: ThemeKey
): Promise<boolean> {
  if (!isThemeKey(newTheme)) {
    throw new PublicError('Tema visual inválido.');
  }
  if (!isAllowedThemeKey(newTheme, areExtraThemesEnabled())) {
    throw new PublicError(EXTRA_THEME_DISABLED_MESSAGE);
  }

  return await dbTransaction(async (client) => {
    const exRes = await client.query<{ organizer_id: string; status: string }>(
      `SELECT organizer_id, status FROM exchanges WHERE id = $1 FOR UPDATE`,
      [exchangeId]
    );
    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }
    const ex = exRes.rows[0];
    if (ex.organizer_id !== actorUserId) {
      throw new PublicError('Solo el organizador puede cambiar el tema del intercambio.');
    }
    if (ex.status === 'sorteado' || ex.status === 'finalizado' || ex.status === 'cancelado') {
      throw new PublicError('No se puede cambiar el tema después de realizar el sorteo.');
    }

    const res = await client.query(
      `UPDATE exchanges
       SET selected_theme = $1, manual_theme_override = $1, updated_at = now()
       WHERE id = $2`,
      [newTheme, exchangeId]
    );
    return res.rowCount > 0;
  });
}

export async function getInvitationPreview(token: string, referenceNow: Date = new Date()) {
  if (!token || typeof token !== 'string' || token.trim().length < 8 || token.trim().length > 128) {
    return { valid: false, reason: 'Enlace de invitación no válido o inexistente.' };
  }

  const tokenHash = hashInviteToken(token);
  const res = await dbQuery<{
    exchange_id: string;
    max_uses: number;
    use_count: number;
    expires_at: string;
    revoked_at: string | null;
    name: string;
    description: string;
    event_date: string;
    registration_deadline: string;
    budget_amount: string;
    currency: string;
    requires_approval: boolean;
    status: string;
    selected_theme: string;
    organizer_alias: string;
  }>(
    `SELECT
       i.exchange_id,
       i.max_uses,
       i.use_count,
       i.expires_at::text,
       i.revoked_at::text,
       e.name,
       e.description,
       e.event_date::text,
       e.registration_deadline::text,
       e.budget_amount::text,
       e.currency,
       e.requires_approval,
       e.status,
       e.selected_theme,
       p.alias as organizer_alias
     FROM invitations i
     JOIN exchanges e ON e.id = i.exchange_id
     JOIN profiles p ON p.user_id = e.organizer_id
     WHERE i.token_hash = $1`,
    [tokenHash]
  );

  if (res.rowCount === 0) {
    return { valid: false, reason: 'Enlace de invitación no válido o inexistente.' };
  }

  const row = res.rows[0];
  if (row.revoked_at !== null) {
    return { valid: false, reason: 'Este enlace de invitación fue revocado por el organizador.' };
  }
  const isExpired = new Date(row.expires_at) < referenceNow;
  if (isExpired) {
    return { valid: false, reason: 'Este enlace de invitación ha caducado.' };
  }
  if (row.use_count >= row.max_uses) {
    return { valid: false, reason: 'Este enlace de invitación alcanzó el límite de usos permitidos.' };
  }
  if (row.status !== 'inscripcion_abierta') {
    return { valid: false, reason: 'La inscripción para este intercambio ya está cerrada o el sorteo ya se realizó.' };
  }

  // Evaluate registration deadline in America/Costa_Rica timezone (UTC-6)
  const todayCR = getCostaRicaTodayDate(referenceNow);
  if (todayCR > row.registration_deadline) {
    return { valid: false, reason: `El periodo de inscripción cerró el ${row.registration_deadline}.` };
  }

  return {
    valid: true,
    exchangeId: row.exchange_id,
    name: row.name,
    description: row.description,
    eventDate: row.event_date,
    budgetAmount: Number(row.budget_amount),
    currency: row.currency,
    requiresApproval: row.requires_approval,
    organizerAlias: row.organizer_alias,
    theme: row.selected_theme,
  };
}

export async function acceptInvitationAtomic(
  token: string,
  userId: string,
  referenceNow: Date = new Date()
): Promise<{ exchangeId: string; status: 'approved' | 'pending' | 'rejected'; alreadyMember: boolean }> {
  if (!token || typeof token !== 'string' || token.trim().length < 8 || token.trim().length > 128) {
    throw new PublicError('Invitación no válida.');
  }

  const tokenHash = hashInviteToken(token);

  return await dbTransaction(async (client) => {
    // 1. Resolve exchange_id by token_hash first
    const lookupRes = await client.query<{ id: string; exchange_id: string }>(
      `SELECT id, exchange_id FROM invitations WHERE token_hash = $1`,
      [tokenHash]
    );

    if (lookupRes.rowCount === 0) {
      throw new PublicError('Invitación no válida.');
    }

    const { id: invitationId, exchange_id: exchangeId } = lookupRes.rows[0];

    // 2. Lock exchange row FIRST (consistent lock order with manageMemberStatus, setExchangeExclusions, executeAndCommitDraw)
    const exRes = await client.query<{
      status: string;
      requires_approval: boolean;
      registration_deadline: string;
    }>(
      `SELECT status, requires_approval, registration_deadline::text
       FROM exchanges
       WHERE id = $1 FOR UPDATE`,
      [exchangeId]
    );

    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }

    const ex = exRes.rows[0];

    // 3. Lock invitation row SECOND
    const invRes = await client.query<{
      id: string;
      exchange_id: string;
      max_uses: number;
      use_count: number;
      expires_at: string;
      revoked_at: string | null;
    }>(
      `SELECT id, exchange_id, max_uses, use_count, expires_at::text, revoked_at::text
       FROM invitations
       WHERE id = $1 FOR UPDATE`,
      [invitationId]
    );

    const inv = invRes.rows[0];
    if (inv.revoked_at !== null) {
      throw new PublicError('La invitación fue revocada.');
    }
    if (new Date(inv.expires_at) < referenceNow) {
      throw new PublicError('La invitación ha expirado.');
    }

    // 4. Check if user is already a member under lock (idempotent: does NOT consume another use, preserves rejected/approved/pending status)
    const existingMember = await client.query<{ status: 'approved' | 'pending' | 'rejected' }>(
      `SELECT status FROM memberships WHERE exchange_id = $1 AND user_id = $2 FOR UPDATE`,
      [exchangeId, userId]
    );

    if (existingMember.rowCount > 0) {
      return {
        exchangeId,
        status: existingMember.rows[0].status,
        alreadyMember: true,
      };
    }

    // 5. For new members, enforce max_uses, exchange status, and America/Costa_Rica registration_deadline
    if (inv.use_count >= inv.max_uses) {
      throw new PublicError('La invitación ha alcanzado el límite de usos permitidos.');
    }

    if (ex.status !== 'inscripcion_abierta') {
      throw new PublicError('El intercambio no está abierto para nuevas inscripciones.');
    }

    const todayCR = getCostaRicaTodayDate(referenceNow);
    if (todayCR > ex.registration_deadline) {
      throw new PublicError(`El plazo de inscripción para este evento venció el ${ex.registration_deadline}.`);
    }

    // 6. Increment invitation use count only once per new member
    await client.query(
      `UPDATE invitations SET use_count = use_count + 1 WHERE id = $1`,
      [inv.id]
    );

    // 7. Insert new membership
    const waiting = await needsWaitingSlot(client, exchangeId);
    const memberStatus = ex.requires_approval || waiting ? 'pending' : 'approved';
    await client.query(
      `INSERT INTO memberships (exchange_id, user_id, is_organizer, status, approved_at)
       VALUES ($1, $2, false, $3, $4)`,
      [
        exchangeId,
        userId,
        memberStatus,
        memberStatus === 'approved' ? referenceNow.toISOString() : null,
      ]
    );

    if (waiting) await queueMember(client,exchangeId,userId);
    else if(memberStatus==='approved') await syncFullWaitlist(client,exchangeId);
    return { exchangeId, status: memberStatus, alreadyMember: false };
  });
}

export async function setExchangeExclusions(
  exchangeId: string,
  actorUserId: string,
  rules: DrawRestriction[]
): Promise<boolean> {
  return await dbTransaction(async (client) => {
    const exRes = await client.query<{ organizer_id: string; status: string }>(
      `SELECT organizer_id, status FROM exchanges WHERE id = $1 FOR UPDATE`,
      [exchangeId]
    );
    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }
    const ex = exRes.rows[0];
    if (ex.organizer_id !== actorUserId) {
      throw new PublicError('Solo el organizador puede configurar restricciones del sorteo.');
    }
    if (ex.status !== 'inscripcion_abierta') {
      throw new PublicError('No se pueden modificar restricciones cuando la inscripción no está abierta.');
    }

    // Verify all referenced users are approved members of the exchange
    const approvedRes = await client.query<{ user_id: string }>(
      `SELECT user_id FROM memberships WHERE exchange_id = $1 AND status = 'approved'`,
      [exchangeId]
    );
    await replaceDrawRestrictions(client, exchangeId, rules, new Set(approvedRes.rows.map(row => row.user_id)));
    return true;
  });
}

/**
 * Transitions an exchange to a terminal state ('finalizado' or 'cancelado'),
 * recording `closed_at` for 12-month automatic retention and revoking open invitations.
 */
export async function updateExchangeLifecycleStatus(
  exchangeId: string,
  actorUserId: string,
  nextStatus: 'finalizado' | 'cancelado',
  referenceNow: Date = new Date()
): Promise<{ status: 'finalizado' | 'cancelado'; closedAt: string }> {
  if (nextStatus !== 'finalizado' && nextStatus !== 'cancelado') {
    throw new PublicError('El estado de cierre debe ser finalizado o cancelado.');
  }

  return await dbTransaction(async (client) => {
    const exRes = await client.query<{
      organizer_id: string;
      status: string;
      closed_at: string | null;
    }>(
      `SELECT organizer_id, status, closed_at::text
       FROM exchanges
       WHERE id = $1
       FOR UPDATE`,
      [exchangeId]
    );

    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }

    const ex = exRes.rows[0];
    if (ex.organizer_id !== actorUserId) {
      throw new PublicError('Solo la persona organizadora puede finalizar o cancelar el intercambio.');
    }

    if (ex.status === 'finalizado' || ex.status === 'cancelado') {
      if (ex.status === nextStatus && ex.closed_at) {
        return { status: nextStatus, closedAt: ex.closed_at };
      }
      throw new PublicError('Este intercambio ya fue cerrado anteriormente.');
    }

    if (nextStatus === 'finalizado' && ex.status !== 'sorteado') {
      throw new PublicError('Solo se puede finalizar un intercambio que ya tiene sorteo. Para abandonarlo antes, elegí cancelar.');
    }

    const nowIso = referenceNow.toISOString();

    await client.query(
      `UPDATE invitations
       SET revoked_at = $1::timestamptz
       WHERE exchange_id = $2 AND revoked_at IS NULL`,
      [nowIso, exchangeId]
    );

    const updRes = await client.query<{ status: 'finalizado' | 'cancelado'; closed_at: string }>(
      `UPDATE exchanges
       SET status = $1,
           closed_at = COALESCE(closed_at, $2::timestamptz),
           updated_at = $2::timestamptz
       WHERE id = $3
       RETURNING status, closed_at::text AS closed_at`,
      [nextStatus, nowIso, exchangeId]
    );

    return {
      status: updRes.rows[0].status,
      closedAt: updRes.rows[0].closed_at,
    };
  });
}

/** Permanently removes one exchange and its dependent rows, never personal wish lists. */
export async function deleteExchange(
  exchangeId: string,
  actorUserId: string,
  input: {
    name: string;
    status: string;
    memberCount: number;
    confirmIrreversible: boolean;
    sessionAuthenticatedAt: string | null;
  },
  referenceNow: Date = new Date()
): Promise<void> {
  if (!input.confirmIrreversible || !Number.isSafeInteger(input.memberCount) || input.memberCount < 1) {
    throw new PublicError('Confirmá expresamente la eliminación y actualizá el intercambio.');
  }
  const authenticatedAt = input.sessionAuthenticatedAt ? new Date(input.sessionAuthenticatedAt).getTime() : NaN;
  if (!Number.isFinite(authenticatedAt) || authenticatedAt > referenceNow.getTime() ||
      referenceNow.getTime() - authenticatedAt > 15 * 60 * 1000) {
    throw new PublicError('Por seguridad, volvé a iniciar sesión antes de eliminar el intercambio (máximo 15 minutos).');
  }

  await dbTransaction(async (client) => {
    const result = await client.query<{ organizer_id: string; name: string; status: string }>(
      'SELECT organizer_id, name, status FROM exchanges WHERE id = $1 FOR UPDATE', [exchangeId]
    );
    const exchange = result.rows[0];
    if (!exchange) throw new PublicError('Este intercambio ya no existe. Actualizá la lista.');
    if (exchange.organizer_id !== actorUserId) throw new PublicError('Solo quien organiza actualmente puede eliminar el intercambio.');
    if (exchange.name !== input.name || exchange.status !== input.status) {
      throw new PublicError('El intercambio cambió. Actualizá la página y revisá la eliminación nuevamente.');
    }
    const members = await client.query<{ count: number }>(
      'SELECT count(*)::integer AS count FROM memberships WHERE exchange_id = $1', [exchangeId]
    );
    if (members.rows[0].count !== input.memberCount) {
      throw new PublicError('Cambió la cantidad de participantes. Actualizá la página antes de eliminar.');
    }
    // All exchange-specific children use ON DELETE CASCADE. Linked future editions use SET NULL.
    await client.query('DELETE FROM exchanges WHERE id = $1', [exchangeId]);
  });
}

/**
 * Transfers the organizer role of an exchange to another approved member.
 */
export async function transferExchangeOrganizer(
  exchangeId: string,
  actorUserId: string,
  newOrganizerUserId: string
): Promise<boolean> {
  if (!newOrganizerUserId || newOrganizerUserId.trim().length === 0) {
    throw new PublicError('Elegí a una persona aprobada como nueva organizadora.');
  }

  return await dbTransaction(async (client) => {
    const exRes = await client.query<{ organizer_id: string; status: string }>(
      `SELECT organizer_id, status FROM exchanges WHERE id = $1 FOR UPDATE`,
      [exchangeId]
    );

    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }

    const ex = exRes.rows[0];
    if (ex.organizer_id !== actorUserId) {
      throw new PublicError('Solo la persona organizadora actual puede transferir la organización.');
    }

    if (newOrganizerUserId === actorUserId) {
      throw new PublicError('Ya sos la persona organizadora de este intercambio.');
    }

    const memRes = await client.query<{ user_id: string; status: string; represented: boolean }>(
      `SELECT m.user_id, m.status, (p.guardian_user_id IS NOT NULL) AS represented
       FROM memberships m
       JOIN profiles p ON p.user_id = m.user_id
       WHERE m.exchange_id = $1 AND m.user_id IN ($2, $3)
       FOR UPDATE OF m`,
      [exchangeId, actorUserId, newOrganizerUserId]
    );

    const targetMember = memRes.rows.find((m) => m.user_id === newOrganizerUserId);
    if (!targetMember || targetMember.status !== 'approved') {
      throw new PublicError(
        'Solo podés transferir la organización a un participante aprobado de este intercambio.'
      );
    }
    // A represented person has no account: nobody could administer the group.
    if (targetMember.represented) {
      throw new PublicError('Esa persona participa a cargo de otra y no tiene cuenta propia. Elegí a alguien con cuenta.');
    }

    await client.query(
      `UPDATE exchanges
       SET organizer_id = $1, updated_at = now()
       WHERE id = $2`,
      [newOrganizerUserId, exchangeId]
    );

    await client.query(
      `UPDATE memberships
       SET is_organizer = (user_id = $1)
       WHERE exchange_id = $2 AND user_id IN ($1, $3)`,
      [newOrganizerUserId, exchangeId, actorUserId]
    );

    await client.query(
      `UPDATE invitations
       SET created_by = $1
       WHERE exchange_id = $2 AND created_by = $3`,
      [newOrganizerUserId, exchangeId, actorUserId]
    );

    return true;
  });
}

/**
 * Purges closed ('finalizado' / 'cancelado') exchanges whose closed_at timestamp is
 * at least 12 real calendar months in the past, inside a PostgreSQL transaction.
 */
export async function purgeExpiredClosedExchanges(
  options: PurgeExpiredExchangesOptions = {}
): Promise<PurgeExpiredExchangesResult> {
  return await dbTransaction(async (client) => {
    return await purgeExpiredClosedExchangesWithClient(client, options);
  });
}
