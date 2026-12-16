"use server";

import {
  areExtraThemesEnabled,
  EXTRA_THEME_DISABLED_MESSAGE,
  isAllowedThemeKey,
  isThemeKey,
} from "@/lib/theme";
import type { ThemeKey } from "@/types";
import { cookies } from "next/headers";
import { getServerSession, getFreshServerSession } from "@/lib/auth/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import {
  createExchangeWithInvitation,
  regenerateExchangeInvitation,
  getMyExchanges,
  getExchangeDetails,
  manageMemberStatus,
  updateExchangeTheme,
  setExchangeExclusions,
  acceptInvitationAtomic,
  updateExchangeLifecycleStatus,
  transferExchangeOrganizer,
  deleteExchange,
  type CreateExchangeInput,
} from "@/lib/repositories/exchanges";
import { executeAndCommitDraw } from "@/lib/repositories/draw";
import { validateDrawRestrictions, type DrawRestriction } from "@/lib/repositories/draw-restrictions";
import {
  getMyWishes,
  saveWish,
  deleteWish,
  toggleWishInExchange,
  type SaveWishInput,
} from "@/lib/repositories/wishes";
import {
  getMyAssignment,
  revealAssignment,
  toggleWishPurchase,
} from "@/lib/repositories/assignments";
import {
  getOrCreateProfile,
  updateProfileAlias,
  recordConsent,
  getLatestConsentStatus,
  submitPrivacyRequest,
  exportUserData,
  getAccountDeletionImpact,
  requestAccountDeletion,
  type AccountDeletionImpact,
  type RequestAccountDeletionResult,
} from "@/lib/repositories/profiles";
import { LEGAL_CONSTANTS } from "@/lib/legal/constants";
import { getCostaRicaTodayDate } from "@/lib/date/costa-rica";
import { PublicError, publicErrorMessage } from "@/lib/data/errors";
import { readAppSnapshot } from "@/lib/repositories/app-snapshot";
import {
  PENDING_CONSENT_COOKIE,
  consumePendingConsentIntent,
  revokeConsentAndClearCookie,
} from "@/lib/legal/consent-flow";

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

const VALID_CURRENCIES = new Set(["CRC", "USD"]);
const VALID_PRIORITIES = new Set(["alta", "media", "baja"]);
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_URL_LENGTH = 2048;
const MAX_REASON_LENGTH = 500;

function sanitizeErrorMessage(err: unknown, fallback: string): string {
  return publicErrorMessage(err, fallback);
}

function validateIsoDate(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== "string" || !ISO_DATE_REGEX.test(dateStr))
    return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr)
  );
}

function validateCreateExchange(input: CreateExchangeInput): string | null {
  if (!input || typeof input !== "object")
    return "Datos de intercambio inválidos.";
  if (input.previousExchangeId !== undefined && !UUID_REGEX.test(input.previousExchangeId)) return 'Intercambio anterior inválido.';
  if (input.clientRequestId !== undefined && (typeof input.clientRequestId !== "string" || !UUID_REGEX.test(input.clientRequestId))) return "Intento de creación inválido. Recargá la página.";
  if (
    typeof input.name !== "string" ||
    input.name.trim().length < 2 ||
    input.name.trim().length > 100
  ) {
    return "El nombre del intercambio debe tener entre 2 y 100 caracteres.";
  }
  if (
    input.description !== undefined &&
    (typeof input.description !== "string" || input.description.length > 500)
  ) {
    return "La descripción no puede superar los 500 caracteres.";
  }
  if (!validateIsoDate(input.eventDate)) {
    return "La fecha del evento no tiene un formato válido (YYYY-MM-DD).";
  }
  if (!validateIsoDate(input.registrationDeadline)) {
    return "La fecha límite de inscripción no tiene un formato válido (YYYY-MM-DD).";
  }
  if (input.registrationDeadline > input.eventDate) {
    return "El cierre de inscripción no puede ser posterior a la fecha del intercambio.";
  }
  // Costa Rica calendar: a new group cannot start already closed.
  const today = getCostaRicaTodayDate();
  if (input.registrationDeadline < today) {
    return "La inscripción no puede cerrar en una fecha pasada.";
  }
  if (
    typeof input.budgetAmount !== "number" ||
    !Number.isFinite(input.budgetAmount) ||
    input.budgetAmount <= 0 ||
    input.budgetAmount > 100_000_000
  ) {
    return "El presupuesto debe ser un monto numérico válido mayor a cero.";
  }
  if (!VALID_CURRENCIES.has(input.currency)) {
    return "Moneda no admitida (use CRC o USD).";
  }
  if (
    !isThemeKey(input.suggestedTheme) ||
    !isThemeKey(input.selectedTheme)
  ) {
    return "Tema festivo inválido.";
  }
  const extraThemesEnabled = areExtraThemesEnabled();
  if (
    !isAllowedThemeKey(input.suggestedTheme, extraThemesEnabled) ||
    !isAllowedThemeKey(input.selectedTheme, extraThemesEnabled)
  ) {
    return EXTRA_THEME_DISABLED_MESSAGE;
  }
  if (typeof input.requiresApproval !== "boolean") {
    return "El indicador de aprobación es inválido.";
  }
  if (input.level !== undefined && !["solo_sorteo", "con_ideas", "completo"].includes(input.level)) {
    return "Elegí cómo querés el intercambio: solo el sorteo, con ideas o completo.";
  }
  return null;
}

function validateSaveWish(input: SaveWishInput): string | null {
  if (!input || typeof input !== "object") return "Datos de deseo inválidos.";
  if (input.id !== undefined && (typeof input.id !== "string" || !UUID_REGEX.test(input.id))) {
    return "Identificador de deseo inválido.";
  }
  if (
    typeof input.title !== "string" ||
    input.title.includes("\0") ||
    input.title.trim().length < 1 ||
    input.title.trim().length > 150
  ) {
    return "El título del deseo debe tener entre 1 y 150 caracteres.";
  }
  if (
    input.description !== undefined &&
    (typeof input.description !== "string" || input.description.includes("\0") || input.description.length > 500)
  ) {
    return "La descripción no puede superar los 500 caracteres.";
  }
  if (input.clientRequestId !== undefined && (typeof input.clientRequestId !== "string" || !UUID_REGEX.test(input.clientRequestId))) {
    return "Intento de guardado inválido. Recargá la página.";
  }
  if (input.url !== undefined && (typeof input.url !== "string" || input.url.includes("\0"))) return "El enlace ingresado no es válido.";
  if (input.url !== undefined && input.url.length > MAX_URL_LENGTH) return "El enlace es demasiado largo.";
  if (input.url !== undefined && input.url.trim().length > 0) {
    try {
      const parsed = new URL(input.url.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "El enlace del deseo debe comenzar con http:// o https://.";
      }
    } catch {
      return "El enlace ingresado no es una URL válida.";
    }
  }
  if (input.approximatePrice !== undefined && input.approximatePrice !== null) {
    if (
      typeof input.approximatePrice !== "number" ||
      !Number.isFinite(input.approximatePrice) ||
      input.approximatePrice < 0 ||
      input.approximatePrice > 100_000_000 ||
      Math.abs(Math.round(input.approximatePrice * 100) - input.approximatePrice * 100) > 0.000001
    ) {
      return "El precio aproximado debe ser un número válido no negativo con hasta dos decimales.";
    }
  }
  if (input.currency !== undefined && !VALID_CURRENCIES.has(input.currency)) {
    return "Moneda inválida.";
  }
  if (input.priority !== undefined && !VALID_PRIORITIES.has(input.priority)) {
    return "Prioridad inválida.";
  }
  return null;
}

async function requireAuth() {
  if (!isDatabaseConfigured()) {
    throw new PublicError(
      "El almacenamiento en la nube no está configurado en este entorno.",
    );
  }

  const session = await getServerSession();
  if (!session || !session.user) {
    throw new PublicError("Iniciá sesión para realizar esta acción.");
  }

  // Ensure user profile exists idempotently
  await getOrCreateProfile(
    session.user.id,
    session.user.email,
    session.user.name,
    session.user.avatarColor,
  );

  return session.user;
}

async function requireConsentedUser() {
  const user = await requireAuth();
  const cookieStore = await cookies();
  const status = await consumePendingConsentIntent(user.id, cookieStore);
  if (status.hasCurrentConsent) {
    return user;
  }

  throw new PublicError(
    "Confirmá el consentimiento informado vigente para realizar esta acción.",
  );
}

export async function createExchangeAction(
  formData: CreateExchangeInput,
): Promise<ActionResult<{ exchangeId: string; inviteToken: string }>> {
  try {
    const validationErr = validateCreateExchange(formData);
    if (validationErr) return { success: false, error: validationErr };

    const user = await requireConsentedUser();
    const result = await createExchangeWithInvitation(user.id, formData);
    return { success: true, data: result };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al crear el intercambio."),
    };
  }
}

export async function regenerateInvitationAction(
  exchangeId: string,
): Promise<ActionResult<{ inviteToken: string }>> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return {
        success: false,
        error: "Identificador de intercambio inválido.",
      };
    }
    const user = await requireConsentedUser();
    const result = await regenerateExchangeInvitation(exchangeId, user.id);
    return { success: true, data: result };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al renovar el enlace de invitación.",
      ),
    };
  }
}

export async function getMyExchangesAction(): Promise<
  ActionResult<Awaited<ReturnType<typeof getMyExchanges>>>
> {
  try {
    const user = await requireConsentedUser();
    const exchanges = await getMyExchanges(user.id);
    return { success: true, data: exchanges };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al obtener tus intercambios."),
    };
  }
}

export async function getAppSnapshotAction(
  exchangeId?: string,
): Promise<ActionResult<Awaited<ReturnType<typeof readAppSnapshot>>>> {
  try {
    if (
      exchangeId !== undefined &&
      (typeof exchangeId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          exchangeId,
        ))
    ) {
      return {
        success: false,
        error: "Ese intercambio no es válido. Volvé a tu lista.",
      };
    }
    const user = await requireAuth();
    const consent = await consumePendingConsentIntent(user.id, await cookies());
    return {
      success: true,
      data: await readAppSnapshot(user.id, consent, exchangeId),
    };
  } catch (err) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "No pudimos actualizar tus intercambios. Volvé a intentar cuando tengas conexión.",
      ),
    };
  }
}

export async function getExchangeDetailsAction(
  exchangeId: string,
): Promise<ActionResult<Awaited<ReturnType<typeof getExchangeDetails>>>> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return {
        success: false,
        error: "Identificador de intercambio inválido.",
      };
    }
    const user = await requireConsentedUser();
    const details = await getExchangeDetails(exchangeId, user.id);
    return { success: true, data: details };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al consultar el intercambio."),
    };
  }
}

export async function manageMemberStatusAction(
  exchangeId: string,
  targetUserId: string,
  newStatus: "approved" | "rejected",
): Promise<ActionResult> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return { success: false, error: "Identificador de intercambio inválido." };
    }
    if (newStatus !== "approved" && newStatus !== "rejected") {
      return { success: false, error: "Estado de participante inválido." };
    }
    const user = await requireConsentedUser();
    await manageMemberStatus(exchangeId, targetUserId, newStatus, user.id);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al gestionar el estado del participante.",
      ),
    };
  }
}

export async function updateExchangeThemeAction(
  exchangeId: string,
  newTheme: ThemeKey,
): Promise<ActionResult> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return {
        success: false,
        error: "Identificador de intercambio inválido.",
      };
    }
    if (!isThemeKey(newTheme)) {
      return { success: false, error: "Tema festivo inválido." };
    }
    if (!isAllowedThemeKey(newTheme, areExtraThemesEnabled())) {
      return { success: false, error: EXTRA_THEME_DISABLED_MESSAGE };
    }
    const user = await requireConsentedUser();
    await updateExchangeTheme(exchangeId, user.id, newTheme);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al cambiar el tema del intercambio.",
      ),
    };
  }
}

export async function setExchangeExclusionsAction(
  exchangeId: string,
  rules: DrawRestriction[],
): Promise<ActionResult> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return { success: false, error: "Datos de restricciones inválidos." };
    }
    validateDrawRestrictions(rules);
    const user = await requireConsentedUser();
    await setExchangeExclusions(exchangeId, user.id, rules);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al guardar las restricciones del sorteo.",
      ),
    };
  }
}

export async function triggerDrawAction(
  exchangeId: string,
  expectedVersion: number,
  invalidationReason?: string,
  updatedRestrictions?: DrawRestriction[],
): Promise<ActionResult<{ version: number; count: number }>> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return { success: false, error: "Identificador de intercambio inválido." };
    }
    if (
      typeof expectedVersion !== "number" ||
      !Number.isInteger(expectedVersion) ||
      expectedVersion < 0
    ) {
      return { success: false, error: "Versión esperada del sorteo inválida." };
    }
    if (invalidationReason !== undefined && (typeof invalidationReason !== "string" || invalidationReason.includes("\0") || invalidationReason.length > MAX_REASON_LENGTH)) {
      return { success: false, error: `El motivo puede tener hasta ${MAX_REASON_LENGTH} caracteres.` };
    }
    if (updatedRestrictions !== undefined) validateDrawRestrictions(updatedRestrictions);
    const user = await requireConsentedUser();
    const result = await executeAndCommitDraw(
      exchangeId,
      user.id,
      expectedVersion,
      invalidationReason,
      updatedRestrictions,
    );
    return {
      success: true,
      data: { version: result.version, count: result.count },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al realizar el sorteo."),
    };
  }
}

export async function getMyAssignmentAction(
  exchangeId: string,
): Promise<ActionResult<Awaited<ReturnType<typeof getMyAssignment>>>> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return { success: false, error: "Identificador de intercambio inválido." };
    }
    const user = await requireConsentedUser();
    const assignment = await getMyAssignment(exchangeId, user.id);
    return { success: true, data: assignment };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al consultar tu asignación."),
    };
  }
}

export async function revealAssignmentAction(
  exchangeId: string,
): Promise<ActionResult> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return { success: false, error: "Identificador de intercambio inválido." };
    }
    const user = await requireConsentedUser();
    await revealAssignment(exchangeId, user.id);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al revelar tu asignación."),
    };
  }
}

export async function toggleWishPurchaseAction(
  exchangeId: string,
  wishId: string,
  purchased: boolean,
): Promise<ActionResult> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId) ||
        !wishId || typeof wishId !== "string" || !UUID_REGEX.test(wishId)) {
      return { success: false, error: "Identificador inválido." };
    }
    if (typeof purchased !== "boolean") {
      return { success: false, error: "Indicador de compra inválido." };
    }
    const user = await requireConsentedUser();
    await toggleWishPurchase(exchangeId, user.id, wishId, purchased);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al actualizar el estado de compra.",
      ),
    };
  }
}

export async function getMyWishesAction(): Promise<
  ActionResult<Awaited<ReturnType<typeof getMyWishes>>>
> {
  try {
    const user = await requireConsentedUser();
    const wishes = await getMyWishes(user.id);
    return { success: true, data: wishes };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al obtener tus deseos."),
    };
  }
}

export async function saveWishAction(
  input: SaveWishInput,
): Promise<ActionResult<{ wishId: string }>> {
  try {
    const validationErr = validateSaveWish(input);
    if (validationErr) return { success: false, error: validationErr };

    const user = await requireConsentedUser();
    const result = await saveWish(user.id, input);
    return { success: true, data: result };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al guardar el deseo."),
    };
  }
}

export async function deleteWishAction(wishId: string): Promise<ActionResult> {
  try {
    if (!wishId || typeof wishId !== "string" || !UUID_REGEX.test(wishId)) {
      return { success: false, error: "Identificador de deseo inválido." };
    }
    const user = await requireConsentedUser();
    await deleteWish(user.id, wishId);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al eliminar el deseo."),
    };
  }
}

export async function toggleWishInExchangeAction(
  exchangeId: string,
  wishId: string,
  selected: boolean,
): Promise<ActionResult> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId) ||
        !wishId || typeof wishId !== "string" || !UUID_REGEX.test(wishId)) {
      return { success: false, error: "Identificador inválido." };
    }
    if (typeof selected !== "boolean") {
      return { success: false, error: "Indicador de selección inválido." };
    }
    const user = await requireConsentedUser();
    await toggleWishInExchange(user.id, exchangeId, wishId, selected);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al actualizar la selección del deseo.",
      ),
    };
  }
}

export async function updateProfileAliasAction(
  newAlias: string,
): Promise<ActionResult> {
  try {
    if (
      typeof newAlias !== "string" ||
      newAlias.trim().length < 2 ||
      newAlias.trim().length > 40
    ) {
      return {
        success: false,
        error: "El alias debe tener entre 2 y 40 caracteres.",
      };
    }
    const user = await requireConsentedUser();
    await updateProfileAlias(user.id, newAlias);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al actualizar tu alias."),
    };
  }
}

export async function getConsentStatusAction(): Promise<
  ActionResult<Awaited<ReturnType<typeof getLatestConsentStatus>>>
> {
  try {
    const user = await requireAuth();
    const cookieStore = await cookies();
    await consumePendingConsentIntent(user.id, cookieStore);
    const status = await getLatestConsentStatus(user.id);
    return { success: true, data: status };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al consultar el estado de consentimiento.",
      ),
    };
  }
}

export async function recordConsentAction(input: {
  termsAccepted: boolean;
  privacyAccepted: boolean;
  version: string;
}): Promise<ActionResult> {
  try {
    if (
      !input ||
      input.termsAccepted !== true ||
      input.privacyAccepted !== true
    ) {
      return {
        success: false,
        error:
          "Aceptá explícitamente los términos y el consentimiento de datos.",
      };
    }
    if (input.version !== LEGAL_CONSTANTS.VERSION) {
      return {
        success: false,
        error: `Versión legal desactualizada. Versión requerida: ${LEGAL_CONSTANTS.VERSION}.`,
      };
    }
    const user = await requireAuth();
    await recordConsent(user.id, input.version, input.version);
    try {
      const cookieStore = await cookies();
      cookieStore.delete(PENDING_CONSENT_COOKIE);
    } catch {
      // Ignore if cookies cannot be mutated
    }
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al registrar el consentimiento."),
    };
  }
}

export async function revokeConsentAction(): Promise<ActionResult> {
  try {
    const user = await requireAuth();
    const cookieStore = await cookies();
    await revokeConsentAndClearCookie(user.id, cookieStore);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al revocar el consentimiento."),
    };
  }
}

export async function submitPrivacyRequestAction(
  requestType: "export" | "delete",
  notes?: string,
): Promise<ActionResult<{ requestId: string }>> {
  try {
    if (requestType !== "export" && requestType !== "delete") {
      return { success: false, error: "Tipo de solicitud inválido." };
    }
    if (requestType === "delete") {
      return {
        success: false,
        error:
          "Usá la confirmación de eliminación en Mi cuenta para solicitar la baja.",
      };
    }
    if (
      notes !== undefined &&
      (typeof notes !== "string" || notes.length > 500)
    ) {
      return {
        success: false,
        error: "Las notas no pueden exceder 500 caracteres.",
      };
    }
    const user = await requireAuth();
    const id = await submitPrivacyRequest(user.id, requestType, notes);
    return { success: true, data: { requestId: id } };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al enviar la solicitud."),
    };
  }
}

export async function exportUserDataAction(): Promise<
  ActionResult<Awaited<ReturnType<typeof exportUserData>>>
> {
  try {
    const user = await requireAuth();
    const data = await exportUserData(user.id);
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al exportar los datos."),
    };
  }
}

export async function acceptInvitationAction(
  token: string,
): Promise<
  ActionResult<{
    exchangeId: string;
    status: "approved" | "pending" | "rejected";
    alreadyMember: boolean;
  }>
> {
  try {
    if (!token || typeof token !== "string" || token.trim().length < 8 || token.trim().length > 128) {
      return { success: false, error: "Token de invitación inválido." };
    }
    const user = await requireConsentedUser();
    const result = await acceptInvitationAtomic(token.trim(), user.id);
    return { success: true, data: result };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(err, "Error al unirse al intercambio."),
    };
  }
}

export async function updateExchangeLifecycleStatusAction(
  exchangeId: string,
  nextStatus: "finalizado" | "cancelado",
): Promise<
  ActionResult<{ status: "finalizado" | "cancelado"; closedAt: string }>
> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return {
        success: false,
        error: "Identificador de intercambio inválido.",
      };
    }
    if (nextStatus !== "finalizado" && nextStatus !== "cancelado") {
      return { success: false, error: "Estado de cierre inválido." };
    }
    const user = await requireConsentedUser();
    const res = await updateExchangeLifecycleStatus(
      exchangeId,
      user.id,
      nextStatus,
    );
    return { success: true, data: res };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al actualizar el estado del intercambio.",
      ),
    };
  }
}

export async function deleteExchangeAction(exchangeId: string, input: {
  name: string;
  status: string;
  memberCount: number;
  confirmIrreversible: boolean;
}): Promise<ActionResult> {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(exchangeId) ||
        !input || typeof input.name !== 'string' || input.name.length > 100 ||
        typeof input.status !== 'string' || input.status.length > 40 ||
        !Number.isSafeInteger(input.memberCount) || typeof input.confirmIrreversible !== 'boolean') {
      return { success: false, error: 'Datos de confirmación inválidos.' };
    }
    const session = await getFreshServerSession();
    if (!session?.user) return { success: false, error: 'Iniciá sesión para eliminar el intercambio.' };
    const consent = await getLatestConsentStatus(session.user.id);
    if (!consent.hasCurrentConsent) return { success: false, error: 'Aceptá los términos vigentes para continuar.' };
    await deleteExchange(exchangeId, session.user.id, {
      ...input, sessionAuthenticatedAt: session.authenticatedAt,
    });
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: sanitizeErrorMessage(err, 'No se pudo eliminar el intercambio.') };
  }
}

export async function transferExchangeOrganizerAction(
  exchangeId: string,
  newOrganizerUserId: string,
): Promise<ActionResult> {
  try {
    if (!exchangeId || typeof exchangeId !== "string" || !UUID_REGEX.test(exchangeId)) {
      return {
        success: false,
        error: "Identificador de intercambio inválido.",
      };
    }
    if (!newOrganizerUserId || typeof newOrganizerUserId !== "string") {
      return {
        success: false,
        error:
          "Elegí a la persona aprobada que va a organizar.",
      };
    }
    const user = await requireConsentedUser();
    await transferExchangeOrganizer(exchangeId, user.id, newOrganizerUserId);
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al transferir la organización del intercambio.",
      ),
    };
  }
}

export async function getAccountDeletionImpactAction(): Promise<
  ActionResult<AccountDeletionImpact>
> {
  try {
    const user = await requireAuth();
    const impact = await getAccountDeletionImpact(user.id);
    return { success: true, data: impact };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al consultar el impacto de baja de la cuenta.",
      ),
    };
  }
}

export async function requestAccountDeletionAction(input: {
  confirmPhrase: string;
  confirmIrreversible: boolean;
  confirmOrganizerImpact?: boolean;
  notes?: string;
}): Promise<ActionResult<RequestAccountDeletionResult>> {
  try {
    if (
      !input ||
      typeof input.confirmPhrase !== "string" ||
      (input.notes !== undefined &&
        (typeof input.notes !== "string" || input.notes.length > 500))
    ) {
      return {
        success: false,
        error: "Revisá la confirmación y las notas (máximo 500 caracteres).",
      };
    }
    if (!isDatabaseConfigured()) {
      return {
        success: false,
        error:
          "El almacenamiento en la nube no está configurado en este entorno.",
      };
    }

    const freshSession = await getFreshServerSession();
    if (!freshSession || !freshSession.user) {
      return {
        success: false,
        error:
          "Iniciá sesión para solicitar la baja de tu cuenta.",
      };
    }

    await getOrCreateProfile(
      freshSession.user.id,
      freshSession.user.email,
      freshSession.user.name,
      freshSession.user.avatarColor,
    );

    const result = await requestAccountDeletion(freshSession.user.id, {
      confirmPhrase: input.confirmPhrase,
      confirmIrreversible: input.confirmIrreversible === true,
      confirmOrganizerImpact: input.confirmOrganizerImpact === true,
      notes: input.notes,
      sessionAuthenticatedAt: freshSession.authenticatedAt,
    });
    return { success: true, data: result };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeErrorMessage(
        err,
        "Error al registrar la solicitud de eliminación de cuenta.",
      ),
    };
  }
}
