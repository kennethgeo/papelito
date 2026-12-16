import type { Exchange } from "@/types";
import { ideasElsewhere } from "@/lib/exchange-settings";

/**
 * Where a new wish of mine is shared. Every group where I am approved, that
 * is still running and uses ideas starts selected; the person can take any
 * out in the same form before saving. The server checks each group again.
 */

/** Why a group does not take new ideas from me right now, or null when it does (the server's own rules). */
export function notAccepting(ex: Exchange): string | null {
  if ((ex.currentUserMemberStatus ?? "approved") !== "approved") return "Todavía no aprobaron tu ingreso.";
  if (ex.status === "finalizado" || ex.status === "cancelado") return "El intercambio cerró y ya no acepta ideas nuevas.";
  if (ex.settings?.ideas === false) return ex.settings.ideasNote ? ideasElsewhere(ex.settings.ideasNote) : "Quien organiza eligió compartir las ideas fuera de Papelito.";
  return null;
}

/** The groups a new wish can go to, in the order they are listed. */
export function eligibleDestinations(exchanges: Exchange[]): Exchange[] {
  return exchanges.filter((ex) => !notAccepting(ex));
}

/** What the person ticked, by group. A group missing here was never shown as selected. */
export type DestinationChoice = Record<string, boolean>;

/** When the form starts: every eligible group, selected. */
export function initialChoice(eligible: Exchange[]): DestinationChoice {
  return Object.fromEntries(eligible.map((ex) => [ex.id, true]));
}

/**
 * The groups that will receive the wish: ticked and still eligible. A group
 * that became eligible after the form started is listed, but unticked, so
 * nothing is added without being on screen; one that stopped being eligible
 * drops out.
 */
export function chosenDestinations(eligible: Exchange[], choice: DestinationChoice): Exchange[] {
  return eligible.filter((ex) => choice[ex.id] === true);
}

export type ShareOutcome = { shared: string[]; failed: Array<{ exchangeId: string; error: string }> };

/**
 * Shares one wish in each group, one at a time, each with its own server
 * check. Repeating it for a group where it already is changes nothing, so the
 * pending ones can be retried as they are.
 */
export async function shareInEach(
  exchangeIds: string[],
  shareOne: (exchangeId: string) => Promise<{ success: boolean; error?: string }>,
): Promise<ShareOutcome> {
  const outcome: ShareOutcome = { shared: [], failed: [] };
  for (const exchangeId of [...new Set(exchangeIds)]) {
    try {
      const result = await shareOne(exchangeId);
      if (result.success) outcome.shared.push(exchangeId);
      else outcome.failed.push({ exchangeId, error: result.error || "No pudimos confirmar el cambio." });
    } catch {
      outcome.failed.push({ exchangeId, error: "Se perdió la conexión." });
    }
  }
  return outcome;
}

/** «Fútbol», «Fútbol y Navidad», «Fútbol, Navidad y Soporte». */
export function namesList(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

/** The notice before saving: where it goes, and that it can be changed right there. */
export function destinationSummary(chosen: Exchange[], eligible: Exchange[]): string {
  if (!eligible.length) return "Por ahora no tenés intercambios que acepten ideas: se guardará solo en Mis deseos.";
  if (!chosen.length) return "No se compartirá en ningún intercambio: quedará solo en Mis deseos.";
  if (chosen.length === 1)
    return eligible.length === 1 ? `Se compartirá en ${chosen[0].name}.` : `Se compartirá solo en ${chosen[0].name}. Podés cambiarlo aquí.`;
  return chosen.length === eligible.length
    ? `Se compartirá en tus ${chosen.length} intercambios disponibles. Podés quitar los que querás aquí.`
    : `Se compartirá en ${chosen.length} de tus ${eligible.length} intercambios disponibles. Podés cambiarlos aquí.`;
}

/** Warning before saving when a chosen group shows ideas to everyone, or null. */
export function publicNotice(chosen: Exchange[]): string | null {
  const open = chosen.filter((ex) => ex.settings?.ideasPublic);
  if (!open.length) return null;
  if (open.length === chosen.length) return chosen.length === 1 ? "Ahí la ve todo el grupo." : "En todos, la ve todo el grupo.";
  return `En ${namesList(open.map((ex) => ex.name))} la ve todo el grupo.`;
}

/** The save button, by how many groups are chosen. */
export function saveLabel(count: number): string {
  if (count === 0) return "Guardar solo en Mis deseos";
  if (count === 1) return "Guardar y compartir";
  return `Guardar y compartir en ${count} intercambios`;
}
