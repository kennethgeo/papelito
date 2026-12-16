"use client";

import { useId, useRef, useState } from "react";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { newRequestId } from "@/lib/request-id";
import { revealSoon } from "@/lib/pending-focus";
import { formatMoney } from "@/lib/event-dates";
import { namesList, notAccepting, saveLabel } from "@/lib/wish-destinations";
import type { Currency, Exchange, Wish } from "@/types";
import { WishPhoto } from "@/components/WishPhoto";
import { LinkPreview } from "@/components/LinkPreview";
import { ShareDestinations, useWishDestinations } from "@/components/ShareDestinations";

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
/**
 * «Mis deseos»: a new idea starts chosen for every group that takes ideas;
 * the person sees them before saving, unticks any, or keeps it only here
 * («Guardar solo en Mis deseos»). Existing ideas keep their groups: each says
 * where it is shared, can be shared in one more («Compartir en un
 * intercambio») or withdrawn from one, also from a group that closed or
 * turned ideas off; those groups take no new ones.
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
  const [outcome, setOutcome] = useState<{ wishId: string; text: string; error: boolean; retry?: { exchangeIds: string[]; selected: boolean } } | null>(null);
  // Only a new idea gets destinations here; editing one never changes where it is shared.
  const destinations = useWishDestinations();
  const nameOf = (id: string) => exchanges.find((ex) => ex.id === id)?.name ?? "un intercambio";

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
      // The groups on screen when saving are the ones it goes to; an edit keeps its groups as they are.
      const targets = editing ? [] : destinations.chosen.map((ex) => ex.id);
      const options = { refresh: targets.length === 0 };
      const result = real ? await real.createWish(input, options) : demo ? await demo.createWish(input, options) : { success: false as const };
      if (!result.success || !result.data) {
        setError(`${result.error || "No se guardó la idea."} Conservamos lo que escribiste.`);
        return;
      }
      const savedId = result.data.wishId;
      attempt.current = null;
      cancelEdit();
      setChoosing(null);
      if (editing) {
        setMessage("Cambios guardados.");
        revealSoon("wish-title");
        return;
      }
      destinations.reset();
      if (!targets.length) {
        setMessage("Idea guardada solo en Mis deseos. Nadie más la ve hasta que la compartás.");
        revealSoon("wish-title");
        return;
      }
      const shared = real ? await real.shareWishIn(savedId, targets) : demo ? await demo.shareWishIn(savedId, targets) : { shared: [], failed: targets.map((exchangeId) => ({ exchangeId, error: "No pudimos confirmar el cambio." })) };
      const sharedNames = shared.shared.map(nameOf);
      if (!shared.failed.length) {
        setMessage(`Idea guardada y compartida en ${sharedNames.length === 1 ? sharedNames[0] : `${sharedNames.length} intercambios: ${namesList(sharedNames)}`}.`);
        revealSoon("wish-title");
        return;
      }
      // Saved once; what is pending is retried from the idea itself, without creating another.
      setMessage(`Idea guardada${sharedNames.length ? ` y compartida en ${namesList(sharedNames)}` : ""}. Falta compartirla en ${namesList(shared.failed.map((item) => nameOf(item.exchangeId)))}.`);
      setOutcome({ wishId: savedId, error: true, text: pendingText(shared.failed), retry: { exchangeIds: shared.failed.map((item) => item.exchangeId), selected: true } });
      revealSoon(`reintentar-${savedId}`);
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
  function pendingText(failed: Array<{ exchangeId: string; error: string }>) {
    return `No pudimos compartirla en ${failed.map((item) => `${nameOf(item.exchangeId)} (${item.error})`).join("; ")}.`;
  }
  /** Shares one idea in the groups still pending, without creating it again. */
  async function shareMany(wish: Wish, exchangeIds: string[]) {
    if (shareLock.current || lock.current) return;
    shareLock.current = true;
    setInFlight(`${wish.id}:pending`);
    setOutcome(null);
    try {
      const result = real ? await real.shareWishIn(wish.id, exchangeIds) : demo ? await demo.shareWishIn(wish.id, exchangeIds) : { shared: [], failed: exchangeIds.map((exchangeId) => ({ exchangeId, error: "No pudimos confirmar el cambio." })) };
      if (!result.failed.length) setOutcome({ wishId: wish.id, error: false, text: `Compartida en ${namesList(result.shared.map(nameOf))}.` });
      else
        setOutcome({
          wishId: wish.id,
          error: true,
          text: `${result.shared.length ? `Compartida en ${namesList(result.shared.map(nameOf))}. ` : ""}${pendingText(result.failed)}`,
          retry: { exchangeIds: result.failed.map((item) => item.exchangeId), selected: true },
        });
    } finally {
      shareLock.current = false;
      setInFlight(null);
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
          retry: { exchangeIds: [ex.id], selected },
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
          <p>Cada idea nueva se comparte en tus intercambios disponibles. Antes de guardar ves cuáles y podés quitar los que no querés.</p>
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
            {error && (
              <p role="alert" className="workshop-error">
                {error}
              </p>
            )}
            {!editing && (
              <ShareDestinations eligible={destinations.eligible} chosen={destinations.chosen} onToggle={destinations.toggle} disabled={busy} />
            )}
            <div className="workshop-actions">
              <button className="paper-button" disabled={busy}>
                {busy ? "Guardando…" : editing ? "Guardar cambios" : saveLabel(destinations.chosen.length)}
              </button>
              {editing && (
                <button className="paper-text-button" type="button" disabled={busy} onClick={cancelEdit}>
                  Cancelar edición
                </button>
              )}
            </div>
            {/* Optional details, one tap each, after the button so the short path stays on the first screen. */}
            {extras.length < EXTRAS.length && (
              <div className="wish-extras" role="group" aria-labelledby={`${ids}-extras`}>
                <span id={`${ids}-extras`} className="wish-extras-label">
                  Sumar detalles (opcional)
                </span>
                {EXTRAS.filter((item) => !extras.includes(item.key)).map((item) => (
                  <button key={item.key} type="button" className="wish-extra" disabled={busy} aria-label={`Agregar ${item.label.toLowerCase()}`} onClick={() => openExtra(item.key)}>
                    <span aria-hidden="true">+</span> {item.label}
                  </button>
                ))}
              </div>
            )}
          </form>
          <p className="field-help">El nombre del regalo es suficiente. Editar una idea no cambia dónde está compartida.</p>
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
                              id={`reintentar-${wish.id}`}
                              className="paper-text-button"
                              disabled={!!inFlight}
                              onClick={() => {
                                const retry = result.retry!;
                                if (retry.selected) return void shareMany(wish, retry.exchangeIds);
                                const target = exchanges.find((ex) => ex.id === retry.exchangeIds[0]);
                                if (target) void share(wish, target, false);
                              }}
                            >
                              {result.retry.selected && result.retry.exchangeIds.length > 1
                                ? `Reintentar en los ${result.retry.exchangeIds.length} pendientes`
                                : result.retry.selected
                                  ? `Reintentar en ${nameOf(result.retry.exchangeIds[0])}`
                                  : "Reintentar"}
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
