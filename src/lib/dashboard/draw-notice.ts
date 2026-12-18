/**
 * The draw notice in words a participant understands. The stored text is the
 * reason whoever organizes wrote when repeating the draw («Ahora sí con
 * restricciones»); on its own it does not say that the papelito may have
 * changed. Any other notice (for example, a draw invalidated because someone
 * deleted their account) is shown as written.
 */
export function drawNoticeText(input: {
  status: string;
  currentDrawVersion?: number | null;
  drawNotice?: string | null;
  /** The participant's own papelito in the current draw. */
  paper: "abierto" | "sin_abrir" | "sin_asignacion";
}): string | null {
  const reason = input.drawNotice?.trim();
  if (!reason) return null;
  if (input.status !== "sorteado" || (input.currentDrawVersion ?? 0) < 2) return reason;
  const repeated = `Quien organiza repitió el sorteo («${reason}»)`;
  if (input.paper === "abierto") return `${repeated}. Tu papelito es el que abriste después de ese cambio.`;
  if (input.paper === "sin_abrir") return `${repeated}, así que tu papelito puede haber cambiado: abrilo de nuevo.`;
  return `${repeated}.`;
}
