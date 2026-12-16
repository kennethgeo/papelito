"use client";

import { useId, useRef, useState } from "react";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { newRequestId } from "@/lib/request-id";
import { revealSoon } from "@/lib/pending-focus";
import { formatMoney } from "@/lib/event-dates";
import { ideasElsewhere } from "@/lib/exchange-settings";
import type { Currency, Exchange, Wish } from "@/types";
import { WishPhoto } from "@/components/WishPhoto";
import { LinkPreview } from "@/components/LinkPreview";

const emptyDraft = {
  title: "",
  description: "",
  url: "",
  price: "",
  currency: "CRC" as Currency,
  priority: "media" as Wish["priority"],
};
type Extra = "link" | "price" | "description" | "priority";
const EXTRAS: Array<{ key: Extra; label: string }> = [
  { key: "link", label: "Enlace" },
  { key: "price", label: "Precio" },
  { key: "description", label: "Descripción" },
  { key: "priority", label: "Cuánto te gusta" },
];

function selectedGroups(wish: Wish) {
  return wish.selectedInExchanges ?? (wish.exchangeId ? [wish.exchangeId] : []);
}
/** Why a group does not take new ideas right now, or null when it does. */
function notAccepting(ex: Exchange): string | null {
  if (ex.status === "finalizado" || ex.status === "cancelado") return "El intercambio cerró y ya no acepta ideas nuevas.";
  if (ex.settings?.ideas === false) return ex.settings.ideasNote ? ideasElsewhere(ex.settings.ideasNote) : "Quien organiza eligió compartir las ideas fuera de Papelito.";
  return null;
}

/**
 * «Mis deseos»: ideas are saved in the personal list first («Guardar idea»)
 * and shared later on purpose («Compartir en un intercambio»). Each idea says
 * where it is shared and can be withdrawn from one group at a time, also from
 * a group that closed or turned ideas off; those groups take no new ones.
 */
export function WishesListView() {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const ids = useId();
  const wishes = real?.myWishes ?? demo?.userWishes ?? [];
  const exchanges = (real?.exchanges ?? demo?.exchanges ?? []).filter(
    (ex) => (ex.currentUserMemberStatus ?? "approved") === "approved",
  );
  const [draft, setDraft] = useState(emptyDraft);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const attempt = useRef<string | null>(null);
  const attemptFor = useRef("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);
  // Sharing: which idea shows its destinations, what is on its way, and the last result per idea.
  const [choosing, setChoosing] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState<string | null>(null);
  const shareLock = useRef(false);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ wishId: string; text: string; error: boolean; retry?: { exchangeId: string; selected: boolean } } | null>(null);

  function cancelEdit() {
    setEditing(null);
    setDraft(emptyDraft);
    setExtras([]);
    setError("");
  }
  function edit(wish: Wish) {
    setEditing(wish.id);
    setDraft({
      title: wish.title,
      description: wish.description ?? "",
      url: wish.url ?? "",
      price: wish.approximatePrice === undefined ? "" : String(wish.approximatePrice),
      currency: wish.currency,
      priority: wish.priority,
    });
    setExtras([
      ...(wish.url ? (["link"] as const) : []),
      ...(wish.approximatePrice !== undefined ? (["price"] as const) : []),
      ...(wish.description ? (["description"] as const) : []),
      ...(wish.priority !== "media" ? (["priority"] as const) : []),
    ]);
    setError("");
    setMessage("");
    titleRef.current?.focus();
    titleRef.current?.scrollIntoView({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reducedMotion === "true" ? "auto" : "smooth" });
  }
  function openExtra(key: Extra) {
    setExtras((prev) => [...prev, key]);
    requestAnimationFrame(() => document.getElementById(`${ids}-${key}`)?.focus());
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError("");
    setMessage("");
    if (!draft.title.trim() || draft.title.trim().length > 150) {
      setError("Escribí una idea de regalo de hasta 150 caracteres.");
      titleRef.current?.focus();
      return;
    }
    if (draft.url.trim()) {
      try {
        const url = new URL(draft.url.trim());
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        setError("El enlace debe empezar con https:// o http://.");
        return;
      }
    }
    const price = draft.price.trim() === "" ? undefined : Number(draft.price);
    if (price !== undefined && (!Number.isFinite(price) || price < 0 || price > 100_000_000)) {
      setError("Revisá el precio: usá un número entre 0 y 100 millones.");
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const data = {
        title: draft.title.trim(),
        description: draft.description.trim(),
        url: draft.url.trim(),
        approximatePrice: price,
        currency: draft.currency,
        priority: draft.priority,
      };
      // New ideas carry an attempt id so retrying the same content after a
      // lost response does not duplicate it; different content is a new attempt.
      const fingerprint = JSON.stringify(data);
      if (!editing && attemptFor.current !== fingerprint) {
        attempt.current = newRequestId() ?? null;
        attemptFor.current = fingerprint;
      }
      const input = { ...data, id: editing ?? undefined, clientRequestId: editing ? undefined : attempt.current ?? undefined };
      const result = real ? await real.createWish(input) : demo ? await demo.createWish(input) : { success: false as const };
      if (!result.success || !result.data) {
        setError(`${result.error || "No se guardó la idea."} Conservamos lo que escribiste.`);
        return;
      }
      setMessage(editing ? "Cambios guardados." : "Idea guardada en tu lista. Solo vos la ves hasta que la compartás en un intercambio.");
      const savedId = result.data.wishId;
      attempt.current = null;
      cancelEdit();
      if (!editing) {
        // The next step, if wanted: sharing this idea.
        setChoosing(null);
        revealSoon(`compartir-${savedId}`);
      } else titleRef.current?.focus();
    } catch {
      setError("Se perdió la conexión. Revisá tu lista antes de volver a guardar. Conservamos tu idea.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (lock.current || shareLock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (real) {
        if (!(await real.deleteWish(id))) {
          setError("No se pudo borrar la idea. Intentá de nuevo.");
          return;
        }
      } else demo?.deleteUserWish(id);
      if (editing === id) cancelEdit();
      setDeleting(null);
      setMessage("Idea eliminada de tu lista y de los intercambios donde la compartiste.");
    } catch {
      setError("Revisá tu conexión y la lista antes de intentar borrar otra vez.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  /** Shares or withdraws one idea in one group; a second tap waits, a failure can be retried as is. */
  async function share(wish: Wish, ex: Exchange, selected: boolean) {
    if (shareLock.current || lock.current) return;
    shareLock.current = true;
    setInFlight(`${wish.id}:${ex.id}`);
    setOutcome(null);
    try {
      const result = real ? await real.shareWish(ex.id, wish.id, selected) : demo ? await demo.shareWish(ex.id, wish.id, selected) : { success: false };
      if (result.success) {
        setOutcome({
          wishId: wish.id,
          error: false,
          text: selected ? `Compartida en ${ex.name}.` : `Retirada de ${ex.name}. Sigue en tu lista personal.`,
        });
        setWithdrawing(null);
        if (selected) setChoosing(null);
      } else {
        setOutcome({
          wishId: wish.id,
          error: true,
          text: `${selected ? `No pudimos compartirla en ${ex.name}` : `No pudimos retirarla de ${ex.name}`}: ${result.error || "revisá la conexión."}`,
          retry: { exchangeId: ex.id, selected },
        });
      }
    } finally {
      shareLock.current = false;
      setInFlight(null);
    }
  }

  return (
    <div className="workshop-page wishes-workshop">
      <div className="workshop-heading">
        <div>
          <p className="workshop-step">Una ayudita para quien te regala</p>
          <h1>Regalos que te harían ilusión.</h1>
          <p>Guardá tus ideas acá. Después elegí en qué intercambios compartir cada una.</p>
        </div>
        <span className="wish-doodle" aria-hidden="true">
          ✳
        </span>
      </div>
      <div className="wishes-layout">
        <section className="workshop-sheet wish-composer" aria-labelledby="wish-form-title">
          <span className="paper-tape" aria-hidden="true" />
          <h2 id="wish-form-title">{editing ? "Afinemos esta idea." : "¿Qué te haría ilusión?"}</h2>
          <form onSubmit={save} noValidate aria-busy={busy}>
            <label className="workshop-field" htmlFor="wish-title">
              Idea de regalo
              <input
                id="wish-title"
                ref={titleRef}
                maxLength={150}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Un libro, una plantita, algo hecho a mano…"
                disabled={busy}
              />
            </label>
            {extras.includes("link") && (
              <>
                <label className="workshop-field" htmlFor={`${ids}-link`}>
                  Enlace al regalo <span>(opcional)</span>
                  <input
                    id={`${ids}-link`}
                    type="url"
                    inputMode="url"
                    value={draft.url}
                    onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                    placeholder="https://"
                    maxLength={2000}
                    disabled={busy}
                  />
                </label>
                <LinkPreview url={draft.url} demo={!real} onTitle={(title) => setDraft({ ...draft, title })} />
              </>
            )}
            {extras.includes("price") && (
              <div className="workshop-fields-row">
                <label className="workshop-field" htmlFor={`${ids}-price`}>
                  Precio aproximado
                  <input
                    id={`${ids}-price`}
                    type="number"
                    min="0"
                    max="100000000"
                    step="0.01"
                    inputMode="decimal"
                    value={draft.price}
                    onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                    disabled={busy}
                  />
                </label>
                <label className="workshop-field" htmlFor={`${ids}-currency`}>
                  Moneda
                  <select
                    id={`${ids}-currency`}
                    value={draft.currency}
                    onChange={(e) => setDraft({ ...draft, currency: e.target.value as Currency })}
                    disabled={busy}
                  >
                    <option value="CRC">Colones ₡</option>
                    <option value="USD">Dólares $</option>
                  </select>
                </label>
              </div>
            )}
            {extras.includes("description") && (
              <label className="workshop-field" htmlFor={`${ids}-description`}>
                Detalles que ayudan
                <textarea
                  id={`${ids}-description`}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  maxLength={500}
                  rows={3}
                  disabled={busy}
                  placeholder="Talla, color, sabor favorito…"
                />
              </label>
            )}
            {extras.includes("priority") && (
              <label className="workshop-field" htmlFor={`${ids}-priority`}>
                ¿Cuánto te gusta esta idea?
                <select
                  id={`${ids}-priority`}
                  value={draft.priority}
                  onChange={(e) => setDraft({ ...draft, priority: e.target.value as Wish["priority"] })}
                  disabled={busy}
                >
                  <option value="media">Me encantaría</option>
                  <option value="alta">Es mi favorita</option>
                  <option value="baja">También me gustaría</option>
                </select>
              </label>
            )}
            {extras.length < EXTRAS.length && (
              <div className="wish-extras" role="group" aria-label="Agregar detalles opcionales">
                {EXTRAS.filter((item) => !extras.includes(item.key)).map((item) => (
                  <button key={item.key} type="button" className="wish-extra" disabled={busy} aria-label={`Agregar ${item.label.toLowerCase()}`} onClick={() => openExtra(item.key)}>
                    <span aria-hidden="true">+</span> {item.label}
                  </button>
                ))}
              </div>
            )}
            {error && (
              <p role="alert" className="workshop-error">
                {error}
              </p>
            )}
            <div className="workshop-actions">
              <button className="paper-button" disabled={busy}>
                {busy ? "Guardando…" : editing ? "Guardar cambios" : "Guardar idea"}
              </button>
              {editing && (
                <button className="paper-text-button" type="button" disabled={busy} onClick={cancelEdit}>
                  Cancelar edición
                </button>
              )}
            </div>
          </form>
          <p className="field-help">El nombre del regalo es suficiente. Se guarda solo en tu lista hasta que lo compartás.</p>
        </section>
        <section className="wish-pool" aria-label="Mis ideas de regalo">
          <div className="section-heading">
            <h2>Tu lista de ilusiones</h2>
            <span className="count-stamp">{wishes.length}</span>
          </div>
          <p className="field-help wish-photo-note">
            Podés sumar una foto por idea: se comprime, se guarda sin metadatos y la ve quien te regala, o todo el grupo si quien organiza eligió compartir las ideas con todos. Hasta 20 por cuenta durante el piloto.
          </p>
          <div aria-live="polite" aria-atomic="true">
            {message && <p className="workshop-success">{message}</p>}
          </div>
          {!wishes.length && (
            <div className="empty-wish-note">
              <p className="workshop-step">El primer papelito está en blanco.</p>
              <h3>Algo pequeño también cuenta.</h3>
              <p>Tu café favorito, un color que te encanta o una experiencia juntos. Contale qué te gusta a quien te regala.</p>
              <button className="paper-text-button" onClick={() => titleRef.current?.focus()}>
                Escribir mi primera idea ↑
              </button>
            </div>
          )}
          <ul className="wish-list">
            {wishes.map((wish, index) => {
              const sharedIds = selectedGroups(wish);
              const sharedIn = exchanges.filter((ex) => sharedIds.includes(ex.id));
              const others = exchanges.filter((ex) => !sharedIds.includes(ex.id));
              const accepting = others.filter((ex) => !notAccepting(ex));
              const blocked = others.filter((ex) => notAccepting(ex));
              const showing = choosing === wish.id;
              const result = outcome?.wishId === wish.id ? outcome : null;
              return (
                <li key={wish.id} className="wish-note">
                  <article aria-labelledby={`wish-${wish.id}`}>
                    <div className="wish-note-heading">
                      <span className="wish-number" aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 id={`wish-${wish.id}`}>{wish.title}</h3>
                      {wish.priority === "alta" && <span className="favorite-stamp">Favorita</span>}
                    </div>
                    {wish.description && <p>{wish.description}</p>}
                    <WishPhoto wishId={wish.id} hasPhoto={wish.hasPhoto} editable demo={!real} />
                    <div className="wish-meta">
                      {wish.approximatePrice !== undefined && <span>{formatMoney(wish.approximatePrice, wish.currency)}</span>}
                      {wish.url && /^https?:\/\//i.test(wish.url) && (
                        <a href={wish.url} target="_blank" rel="noopener noreferrer nofollow">
                          Ver regalo ↗
                        </a>
                      )}
                    </div>
                    <div className="wish-shares">
                      {sharedIn.length ? (
                        <>
                          <p className="wish-shares-label">Compartida en</p>
                          <ul className="wish-share-chips">
                            {sharedIn.map((ex) => {
                              const reason = notAccepting(ex);
                              const key = `${wish.id}:${ex.id}`;
                              return (
                                <li key={ex.id} className="wish-share-chip">
                                  <span>
                                    {ex.name}
                                    {reason && <small>{ex.status === "finalizado" || ex.status === "cancelado" ? "Cerró" : "Ideas apagadas"}</small>}
                                  </span>
                                  {withdrawing === key ? (
                                    <span className="wish-share-confirm" role="group" aria-label={`Confirmar retiro de ${ex.name}`}>
                                      <span>Si la retirás no vas a poder volver a compartirla ahí.</span>
                                      <button className="paper-outline-button" disabled={!!inFlight} onClick={() => void share(wish, ex, false)}>
                                        Sí, retirar
                                      </button>
                                      <button className="paper-text-button" onClick={() => setWithdrawing(null)}>
                                        Conservar
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      className="paper-text-button"
                                      disabled={!!inFlight || busy}
                                      aria-label={`Retirar «${wish.title}» de ${ex.name}`}
                                      onClick={() => (reason ? setWithdrawing(key) : void share(wish, ex, false))}
                                    >
                                      {inFlight === key ? "Retirando…" : "Retirar"}
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      ) : (
                        <p className="wish-shares-label">Solo en tu lista. Nadie más la ve.</p>
                      )}
                      <button
                        id={`compartir-${wish.id}`}
                        className="paper-outline-button share-toggle"
                        aria-expanded={showing}
                        aria-controls={`destinos-${wish.id}`}
                        disabled={busy}
                        onClick={() => setChoosing(showing ? null : wish.id)}
                      >
                        Compartir en un intercambio
                      </button>
                      {showing && (
                        <div id={`destinos-${wish.id}`} className="share-picker" role="group" aria-label={`Dónde compartir «${wish.title}»`}>
                          {accepting.length ? (
                            <>
                              <p className="field-help">La verá quien te regale en ese intercambio, o todo el grupo si quien organiza lo eligió.</p>
                              {accepting.map((ex) => (
                                <button key={ex.id} className="share-destination" disabled={!!inFlight || busy} onClick={() => void share(wish, ex, true)}>
                                  <span>{inFlight === `${wish.id}:${ex.id}` ? "Compartiendo…" : `Compartir en ${ex.name}`}</span>
                                  {ex.settings?.ideasPublic && <small>Todo el grupo ve las ideas de este intercambio.</small>}
                                </button>
                              ))}
                            </>
                          ) : (
                            <p>{exchanges.length ? "No hay otros intercambios que acepten ideas nuevas ahora." : "Primero creá un intercambio o esperá a que aprueben tu ingreso."}</p>
                          )}
                          {blocked.length > 0 && (
                            <ul className="share-blocked">
                              {blocked.map((ex) => (
                                <li key={ex.id}>
                                  <strong>{ex.name}</strong>: {notAccepting(ex)}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                      {result && (
                        <div className={result.error ? "workshop-error" : "workshop-success"} role={result.error ? "alert" : "status"}>
                          {result.text}
                          {result.retry && (
                            <button
                              className="paper-text-button"
                              disabled={!!inFlight}
                              onClick={() => {
                                const target = exchanges.find((ex) => ex.id === result.retry!.exchangeId);
                                if (target) void share(wish, target, result.retry!.selected);
                              }}
                            >
                              Reintentar
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {deleting === wish.id ? (
                      <div className="confirmation-note">
                        <p>¿Borrar «{wish.title}»? También se quitará de los intercambios donde la compartiste.</p>
                        <div className="workshop-actions">
                          <button className="paper-outline-button danger-button" disabled={busy || !!inFlight} onClick={() => void remove(wish.id)}>
                            Sí, borrar idea
                          </button>
                          <button className="paper-text-button" disabled={busy} onClick={() => setDeleting(null)}>
                            Conservar idea
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="wish-note-actions">
                        <button className="paper-text-button" aria-label={`Editar ${wish.title}`} disabled={busy} onClick={() => edit(wish)}>
                          Editar
                        </button>
                        <button className="paper-text-button" aria-label={`Borrar ${wish.title}`} disabled={busy} onClick={() => setDeleting(wish.id)}>
                          Borrar
                        </button>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
