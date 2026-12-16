"use client";
import { useId, useRef, useState, useTransition } from "react";
import { useOptionalRealData } from "@/context/RealDataContext";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { callServerAction } from "@/lib/client-actions";
import { saveExchangeSettingsAction } from "@/lib/data/organization-actions";
import {
  DEFAULT_EXCHANGE_SETTINGS,
  IDEAS_NOTE_MAX,
  LEVELS,
  PART_LABELS,
  resolveParts,
  settingsSummary,
  type ExchangeLevel,
  type ExchangeParts,
} from "@/lib/exchange-settings";
import type { Exchange } from "@/types";

type Parts = Omit<ExchangeParts, "ideasPublic">;
const PART_KEYS = Object.keys(PART_LABELS) as Array<keyof Parts>;
/** «A medida» parts, grouped by what they are for. */
const PART_GROUPS: Array<{ legend: string; keys: Array<keyof Parts> }> = [
  { legend: "Para regalar mejor", keys: ["ideas", "tastes"] },
  { legend: "Para organizarse en grupo", keys: ["messages", "gathering"] },
];
const PART_HELP: Record<keyof Parts, string> = {
  ideas: "Cada persona comparte ideas para este intercambio y quien le regala las ve en su papelito.",
  tastes: "Talla, colores y lo que no le gusta, en el papelito de quien regala.",
  messages: "Conversación anónima entre quien regala y quien recibe, después del sorteo.",
  gathering: "Votar el presupuesto antes del sorteo y confirmar quién va a la entrega.",
};

/** Id of the «Todo el grupo ve las ideas de regalo» switch, so other parts of the page can lead to it. */
export const IDEAS_PUBLIC_CONTROL_ID = "ideas-para-todo-el-grupo";

/**
 * How the exchange works: a level («Solo el sorteo», «Con ideas»,
 * «Completo») or each part separately («A medida»). Everyone sees the
 * summary; only the organizer edits it, inside «Administrar intercambio»
 * (`embedded`). Turning a part off hides it and deletes nothing.
 */
export function ExchangeSettingsPanel({ exchange, embedded = false, readOnly = false }: { exchange: Exchange; embedded?: boolean; readOnly?: boolean }) {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const saved = exchange.settings ?? DEFAULT_EXCHANGE_SETTINGS;
  const [level, setLevel] = useState<ExchangeLevel>(saved.level);
  const [custom, setCustom] = useState<Parts>({ ideas: saved.ideas, tastes: saved.tastes, messages: saved.messages, gathering: saved.gathering });
  const [ideasPublic, setIdeasPublic] = useState(saved.ideasPublic);
  const [ideasNote, setIdeasNote] = useState(saved.ideasNote);
  const [baseRevision, setBaseRevision] = useState(saved.revision);
  const [message, setMessage] = useState("");
  const [saves, setSaves] = useState(0);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const lock = useRef(false);
  const noteId = useId();
  const closed = ["finalizado", "cancelado"].includes(exchange.status);
  const editable = !readOnly && exchange.isCurrentUserOrganizer && !closed;
  const drawn = exchange.status === "sorteado";

  // A newer saved version (another device, or this save) replaces the draft.
  if (saved.revision !== baseRevision) {
    setBaseRevision(saved.revision);
    setLevel(saved.level);
    setCustom({ ideas: saved.ideas, tastes: saved.tastes, messages: saved.messages, gathering: saved.gathering });
    setIdeasPublic(saved.ideasPublic);
    setIdeasNote(saved.ideasNote);
  }

  const parts = resolveParts(level, custom);
  const note = ideasNote.replace(/\s+/g, " ").trim();
  const changed =
    level !== saved.level ||
    PART_KEYS.some((key) => parts[key] !== saved[key]) ||
    ideasPublic !== saved.ideasPublic ||
    note !== saved.ideasNote;

  function chooseLevel(next: ExchangeLevel) {
    // «A medida» starts from what is on now.
    if (next === "a_medida") setCustom(resolveParts(level, custom));
    setLevel(next);
  }

  function save() {
    if (lock.current) return;
    lock.current = true;
    setError("");
    setMessage("");
    const input = { level, ...parts, ideasPublic, ideasNote: note, revision: saved.revision };
    startTransition(async () => {
      try {
        let notice: string | null = null;
        if (real) {
          const result = await callServerAction(() => saveExchangeSettingsAction(exchange.id, input));
          if (!result.success) throw new Error(result.error || "No pudimos guardar la configuración.");
          notice = result.data?.notice ?? null;
          await real.refreshNow();
        } else if (demo) {
          notice = demo.updateExchangeSettings(exchange.id, input);
        }
        setMessage(notice ? "Guardado. El grupo verá un aviso con los cambios." : "Guardado. Así funciona ahora el intercambio.");
        setSaves((n) => n + 1);
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "No pudimos guardar la configuración.");
      } finally {
        lock.current = false;
      }
    });
  }

  const summary = settingsSummary(saved);
  const levelTitle = LEVELS.find((item) => item.key === saved.level)?.title;
  const content = (
    <>
        <p>{summary}</p>
        {!saved.ideas && !editable && (
          <p className="field-help">No hace falta preparar ideas de regalo en Papelito para este intercambio.</p>
        )}
        {editable && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <fieldset className="level-picker" disabled={pending}>
              <legend>¿Qué incluye el intercambio?</legend>
              {LEVELS.map((item) => (
                <label className="level-choice" key={item.key}>
                  <input
                    type="radio"
                    name={`level-${exchange.id}`}
                    value={item.key}
                    checked={level === item.key}
                    onChange={() => chooseLevel(item.key)}
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.summary}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {level === "a_medida" && PART_GROUPS.map((group) => (
              <fieldset className="level-parts" disabled={pending} key={group.legend}>
                <legend>{group.legend}</legend>
                {group.keys.map((key) => (
                  <label className="workshop-check" key={key}>
                    <input
                      type="checkbox"
                      checked={custom[key]}
                      onChange={(e) => setCustom({ ...custom, [key]: e.target.checked })}
                    />
                    <span>
                      {PART_LABELS[key]}
                      <small>{PART_HELP[key]}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
            {parts.ideas ? (
              <fieldset className="level-picker visibility-picker" disabled={pending}>
                <legend>¿Quién ve los deseos?</legend>
                <label className="level-choice">
                  <input
                    type="radio"
                    name={`visibility-${exchange.id}`}
                    checked={!ideasPublic}
                    onChange={() => setIdeasPublic(false)}
                  />
                  <span>
                    <strong>Solo quien regala</strong>
                    <small>Cada persona ve únicamente los deseos de quien le tocó.</small>
                  </span>
                </label>
                <label className="level-choice">
                  <input
                    id={IDEAS_PUBLIC_CONTROL_ID}
                    type="radio"
                    name={`visibility-${exchange.id}`}
                    checked={ideasPublic}
                    onChange={() => setIdeasPublic(true)}
                  />
                  <span>
                    <strong>Todo el grupo</strong>
                    <small>Cada persona aprobada ve los deseos que las demás compartieron en este intercambio, también los que ya están compartidos. Las marcas de «Ya elegí este regalo» siguen siendo privadas.</small>
                  </span>
                </label>
              </fieldset>
            ) : (
              <div className="workshop-field">
                <label htmlFor={noteId}>¿Dónde se comparten los deseos? (opcional)</label>
                <input
                  id={noteId}
                  type="text"
                  maxLength={IDEAS_NOTE_MAX}
                  value={ideasNote}
                  disabled={pending}
                  onChange={(e) => setIdeasNote(e.target.value)}
                  placeholder="Por ejemplo: por el WhatsApp del grupo"
                />
              </div>
            )}
            <p className="field-help">
              Apagar una parte la oculta; no borra nada. Si la volvés a encender, vuelve a aparecer lo que la gente ya había compartido.
              {drawn && " El sorteo ya se hizo: el grupo verá un aviso con lo que cambiaste."}
            </p>
            {!real && <p className="field-help">En la demo, el cambio queda en este navegador.</p>}
            {error && (
              <p className="workshop-error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="workshop-success saved-pulse" role="status" key={saves}>
                {message}
              </p>
            )}
            <button className="paper-button" disabled={pending || !changed}>
              {pending ? "Guardando…" : "Guardar funciones"}
            </button>
          </form>
        )}
    </>
  );
  if (embedded) return <div className="exchange-settings-editor">{content}</div>;
  return (
    <section className="workshop-sheet exchange-settings">
      <details>
        <summary>Cómo funciona este intercambio · {levelTitle}</summary>
        {content}
      </details>
    </section>
  );
}
