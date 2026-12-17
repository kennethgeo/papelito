"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useOptionalDemoData, demoRoundTrip } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { ExchangeNotLoaded } from "@/components/ExchangeNotLoaded";
import { LinkPreview } from "@/components/LinkPreview";
import { DEFAULT_EXCHANGE_SETTINGS, ideasElsewhere } from "@/lib/exchange-settings";
import { newRequestId } from "@/lib/request-id";
import { callServerAction } from "@/lib/client-actions";
import { uploadWishPhotoAction } from "@/lib/data/photo-actions";
import { prepareWishPhoto } from "@/lib/images/prepare-photo";
import { ShareDestinations, useWishDestinations } from "@/components/ShareDestinations";
import { namesList, saveLabel, type ShareOutcome } from "@/lib/wish-destinations";
import type { Currency } from "@/types";

type Extra = "link" | "price" | "photo" | "description";
const EXTRAS: Array<{ key: Extra; label: string }> = [
  { key: "link", label: "Enlace" },
  { key: "price", label: "Precio" },
  { key: "photo", label: "Foto" },
  { key: "description", label: "Descripción" },
];

/**
 * Where a saved wish stands. It is created once (the same attempt id finds it
 * again after a lost answer); then it is shared in each chosen group, and the
 * photo goes up once. A retry repeats only what is still pending: the groups
 * that failed and the photo if it failed, never the wish itself.
 */
type Progress = {
  wishId: string;
  title: string;
  /** The groups chosen when saving; later changes in the lists never add one. */
  targets: string[];
  shared: string[];
  failed: ShareOutcome["failed"];
  photo: "none" | "pending" | "done" | "failed";
  photoError?: string;
};
type Flow =
  | { step: "form"; error?: string }
  | { step: "saving" }
  | { step: "working"; progress: Progress; doing: "sharing" | "photo" }
  | { step: "result"; progress: Progress };

/**
 * «Agregar un deseo» from inside an exchange: one required field and one tap.
 * Every group that takes ideas starts chosen (this one included); the person
 * sees them before saving and can untick any in the same form.
 */
export function AddWishView() {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const exchange = real ? real.currentExchange : demo?.currentExchange;
  const navigate = real?.navigateTo ?? demo?.navigateTo;
  const goBack = real?.goBack ?? demo?.goBack;
  const ids = useId();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState<Currency | "">("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [fieldError, setFieldError] = useState<{ field: "title" | "url" | "price"; text: string } | null>(null);
  const [flow, setFlow] = useState<Flow>({ step: "form" });
  const lock = useRef(false);
  const attempt = useRef<string | null>(null);
  const attemptFor = useRef("");
  const titleRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const destinations = useWishDestinations();

  // A result (all done or something pending) takes the focus, so it is announced and acted on next.
  const resultKey = flow.step === "result" ? `${flow.progress.shared.length}:${flow.progress.failed.length}:${flow.progress.photo}` : "";
  useEffect(() => {
    if (resultKey) resultRef.current?.focus();
  }, [resultKey]);

  if (!exchange) return <ExchangeNotLoaded />;
  const ex = exchange;
  const settings = ex.settings ?? DEFAULT_EXCHANGE_SETTINGS;
  const closed = ["finalizado", "cancelado"].includes(ex.status);
  const approved = (ex.currentUserMemberStatus ?? "approved") === "approved";
  const eligible = approved && settings.ideas && !closed;
  const backToGroup = () => goBack?.("intercambio_detalle", ex.id);
  const working = flow.step === "saving" || flow.step === "working";
  const nameOf = (id: string) => (real?.exchanges ?? demo?.exchanges ?? []).find((item) => item.id === id)?.name ?? "un intercambio";

  if (!eligible) {
    return (
      <div className={`workshop-page compact-page occasion-${ex.selectedTheme}`}>
        <button className="paper-text-button back-link" onClick={backToGroup}>
          <span aria-hidden="true">←</span> Volver a {ex.name}
        </button>
        <section className="workshop-sheet">
          <p className="wish-for">Para <strong>{ex.name}</strong></p>
          <h1>Agregar un deseo</h1>
          <p role="status">
            {!approved
              ? "Cuando quien organiza apruebe tu ingreso vas a poder compartir deseos en este intercambio."
              : closed
                ? "Este intercambio ya cerró y no acepta deseos nuevos. Los que ya compartiste se pueden retirar desde Mis deseos."
                : settings.ideasNote
                  ? ideasElsewhere(settings.ideasNote)
                  : "Quien organiza eligió que las ideas de regalo de este intercambio se compartan por otro lado."}
          </p>
          <button className="paper-text-button back-link" onClick={backToGroup}>
            <span aria-hidden="true">←</span> Volver al intercambio
          </button>
        </section>
      </div>
    );
  }

  const fields = () => {
    const amount = price.trim() === "" ? undefined : Number(price);
    return {
      title: title.trim(),
      description: description.trim(),
      url: url.trim(),
      approximatePrice: amount,
      currency: (currency || ex.currency) as Currency,
      priority: "media" as const,
    };
  };
  function validate(): boolean {
    const data = fields();
    if (!data.title || data.title.length > 150) {
      setFieldError({ field: "title", text: "Escribí qué te gustaría recibir, en hasta 150 caracteres." });
      titleRef.current?.focus();
      return false;
    }
    if (data.url) {
      try {
        const parsed = new URL(data.url);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      } catch {
        setFieldError({ field: "url", text: "El enlace debe empezar con https:// o http://." });
        document.getElementById(`${ids}-url`)?.focus();
        return false;
      }
    }
    if (data.approximatePrice !== undefined && (!Number.isFinite(data.approximatePrice) || data.approximatePrice < 0 || data.approximatePrice > 100_000_000)) {
      setFieldError({ field: "price", text: "Revisá el precio: usá un número entre 0 y 100 millones." });
      document.getElementById(`${ids}-price`)?.focus();
      return false;
    }
    setFieldError(null);
    return true;
  }

  /** Runs what is still pending for a saved wish: sharing in the groups that lack it, then the photo. */
  async function advance(start: Progress) {
    let progress = start;
    const pending = progress.targets.filter((id) => !progress.shared.includes(id));
    if (pending.length) {
      setFlow({ step: "working", progress, doing: "sharing" });
      const outcome = real
        ? await real.shareWishIn(progress.wishId, pending)
        : demo
          ? await demo.shareWishIn(progress.wishId, pending)
          : { shared: [], failed: pending.map((exchangeId) => ({ exchangeId, error: "No pudimos confirmar el cambio." })) };
      progress = { ...progress, shared: [...progress.shared, ...outcome.shared], failed: outcome.failed };
    }
    if (progress.photo === "pending" || progress.photo === "failed") {
      setFlow({ step: "working", progress, doing: "photo" });
      const problem = await uploadPhoto(progress.wishId);
      progress = { ...progress, photo: problem ? "failed" : "done", photoError: problem ?? undefined };
    }
    setFlow({ step: "result", progress });
  }
  /** Uploads the photo once; returns why it failed, or null. */
  async function uploadPhoto(wishId: string): Promise<string | null> {
    if (!photo) return null;
    try {
      const prepared = await prepareWishPhoto(photo);
      if (real) {
        const form = new FormData();
        form.set("wishId", wishId);
        form.set("photo", prepared.blob, "foto.jpg");
        const result = await callServerAction(() => uploadWishPhotoAction(form));
        if (!result.success) throw new Error(result.error);
        // Stored: Mis deseos shows it right away, without reading the account again.
        real.markWishPhoto(wishId, true);
      } else {
        const problem = await demoRoundTrip();
        if (problem) throw new Error(problem);
        demo?.setWishPhoto(wishId, prepared.dataUrl());
      }
      return null;
    } catch (error) {
      return error instanceof Error && error.message ? error.message : "No pudimos subir la foto.";
    }
  }
  /** Guards every step against a second tap while one is on its way. */
  async function once(step: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    try {
      await step();
    } finally {
      lock.current = false;
    }
  }
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current || !validate()) return;
    // The groups on screen right now are the ones it goes to.
    const targets = destinations.chosen.map((item) => item.id);
    void once(async () => {
      const data = fields();
      // The same content keeps its attempt id, so a retry after a lost answer finds the same wish.
      const fingerprint = JSON.stringify(data);
      if (attemptFor.current !== fingerprint) {
        attempt.current = newRequestId() ?? null;
        attemptFor.current = fingerprint;
      }
      setFlow({ step: "saving" });
      const input = { ...data, clientRequestId: attempt.current ?? undefined };
      // When it is shared next, that step reads the account once for both.
      const options = { refresh: targets.length === 0 };
      const saved = real ? await real.createWish(input, options) : demo ? await demo.createWish(input, options) : { success: false as const };
      if (!saved.success || !saved.data) {
        setFlow({ step: "form", error: `${saved.error || "No pudimos guardar tu deseo."} Conservamos lo que escribiste.` });
        return;
      }
      await advance({ wishId: saved.data.wishId, title: data.title, targets, shared: [], failed: [], photo: photo ? "pending" : "none" });
    });
  }
  function startAnother() {
    setTitle("");
    setDescription("");
    setUrl("");
    setPrice("");
    setCurrency("");
    setPhoto(null);
    setExtras([]);
    setFieldError(null);
    attempt.current = null;
    attemptFor.current = "";
    destinations.reset();
    setFlow({ step: "form" });
    requestAnimationFrame(() => titleRef.current?.focus());
  }
  function openExtra(key: Extra) {
    setExtras((prev) => [...prev, key]);
    requestAnimationFrame(() => document.getElementById(`${ids}-${key === "link" ? "url" : key}`)?.focus());
  }

  const result = renderResult();
  function renderResult() {
    if (flow.step !== "result") return null;
    const progress = flow.progress;
    const shownTitle = progress.title;
    const sharedNames = progress.shared.map(nameOf);
    const where = sharedNames.length === 1 ? sharedNames[0] : `${sharedNames.length} intercambios`;
    const sharesPending = progress.failed.length > 0;
    const photoPending = progress.photo === "failed";
    const withPhoto = progress.photo === "done";
    if (!sharesPending && !photoPending) {
      return (
        <section className="workshop-success wish-result" aria-labelledby={`${ids}-result`}>
          <h2 id={`${ids}-result`} ref={resultRef} tabIndex={-1}>
            {sharedNames.length ? `Listo: tu deseo quedó en ${where}.` : "Listo: tu deseo quedó en Mis deseos."}
          </h2>
          <p>
            {sharedNames.length
              ? `«${shownTitle}» se compartió en ${namesList(sharedNames)}${withPhoto ? ", con su foto" : ""}. También quedó en Mis deseos.`
              : `«${shownTitle}» quedó solo en tu lista${withPhoto ? ", con su foto" : ""}. Nadie más lo ve hasta que lo compartás.`}
          </p>
          <div className="workshop-actions">
            <button className="paper-button" onClick={backToGroup}>
              Volver a {ex.name}
            </button>
            <button className="paper-outline-button" onClick={startAnother}>
              Agregar otro deseo
            </button>
            <button className="paper-text-button" onClick={() => navigate?.("deseos_lista")}>
              Ver Mis deseos
            </button>
          </div>
        </section>
      );
    }
    const retryLabel = sharesPending && photoPending
      ? "Reintentar lo pendiente"
      : photoPending
        ? "Reintentar la foto"
        : progress.failed.length === 1
          ? `Reintentar en ${nameOf(progress.failed[0].exchangeId)}`
          : `Reintentar en los ${progress.failed.length} pendientes`;
    const heading = sharesPending
      ? sharedNames.length
        ? `Tu deseo quedó en ${where}; ${progress.failed.length === 1 ? "falta 1 intercambio" : `faltan ${progress.failed.length}`}.`
        : "Guardamos tu deseo, pero falta compartirlo."
      : sharedNames.length
        ? "Tu deseo quedó compartido, pero sin la foto."
        : "Tu deseo quedó en Mis deseos, pero sin la foto.";
    return (
      <section className="workshop-error wish-result" role="alert" aria-labelledby={`${ids}-result`}>
        <h2 id={`${ids}-result`} ref={resultRef} tabIndex={-1}>
          {heading}
        </h2>
        <p>«{shownTitle}» ya está en Mis deseos{sharedNames.length ? ` y compartido en ${namesList(sharedNames)}` : ""}.</p>
        {sharesPending && (
          <ul className="wish-pending">
            {progress.failed.map((item) => (
              <li key={item.exchangeId}>
                <strong>{nameOf(item.exchangeId)}</strong>: {item.error}
              </li>
            ))}
          </ul>
        )}
        {photoPending && <p>La foto no se pudo subir: {progress.photoError}</p>}
        <div className="workshop-actions">
          <button className="paper-button" onClick={() => void once(() => advance(progress))}>
            {retryLabel}
          </button>
          <button
            className="paper-text-button"
            onClick={() => (sharesPending ? backToGroup() : setFlow({ step: "result", progress: { ...progress, photo: "none" } }))}
          >
            {sharesPending ? "Dejarlo así" : "Seguir sin foto"}
          </button>
        </div>
      </section>
    );
  }

  const formHidden = flow.step === "result";
  const doing = flow.step === "working" ? flow.doing : null;
  return (
    <div className={`workshop-page add-wish-page occasion-${ex.selectedTheme}`}>
      <button className="paper-text-button back-link" onClick={backToGroup}>
        <span aria-hidden="true">←</span> Volver a {ex.name}
      </button>
      <section className="workshop-sheet add-wish-sheet" aria-labelledby={`${ids}-title`}>
        <p className="wish-for">
          Para <strong>{ex.name}</strong>
        </p>
        <h1 id={`${ids}-title`}>Agregar un deseo</h1>
        {result}
        {!formHidden && (
          <form onSubmit={submit} noValidate aria-busy={working}>
            <div className="workshop-field">
              <label htmlFor={`${ids}-name`}>¿Qué te gustaría recibir?</label>
              <input
                id={`${ids}-name`}
                ref={titleRef}
                required
                maxLength={150}
                value={title}
                disabled={working}
                aria-invalid={fieldError?.field === "title" || undefined}
                aria-describedby={fieldError?.field === "title" ? `${ids}-name-error` : `${ids}-name-help`}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Un libro, una plantita, algo hecho a mano…"
              />
              {fieldError?.field === "title" ? (
                <small id={`${ids}-name-error`} className="field-error" role="alert">{fieldError.text}</small>
              ) : (
                <small id={`${ids}-name-help`}>Es lo único obligatorio.</small>
              )}
            </div>
            {extras.includes("link") && (
              <div className="workshop-field">
                <label htmlFor={`${ids}-url`}>Enlace al regalo</label>
                <input
                  id={`${ids}-url`}
                  type="url"
                  inputMode="url"
                  maxLength={2000}
                  value={url}
                  disabled={working}
                  aria-invalid={fieldError?.field === "url" || undefined}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://"
                />
                {fieldError?.field === "url" && <small className="field-error" role="alert">{fieldError.text}</small>}
                <LinkPreview url={url} demo={!real} onTitle={(suggested) => setTitle(suggested)} />
              </div>
            )}
            {extras.includes("price") && (
              <div className="workshop-fields-row">
                <div className="workshop-field">
                  <label htmlFor={`${ids}-price`}>Precio aproximado</label>
                  <input
                    id={`${ids}-price`}
                    type="number"
                    min="0"
                    max="100000000"
                    step="0.01"
                    inputMode="decimal"
                    value={price}
                    disabled={working}
                    aria-invalid={fieldError?.field === "price" || undefined}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                  {fieldError?.field === "price" && <small className="field-error" role="alert">{fieldError.text}</small>}
                </div>
                <div className="workshop-field">
                  <label htmlFor={`${ids}-currency`}>Moneda</label>
                  <select id={`${ids}-currency`} value={currency || ex.currency} disabled={working} onChange={(e) => setCurrency(e.target.value as Currency)}>
                    <option value="CRC">Colones ₡</option>
                    <option value="USD">Dólares $</option>
                  </select>
                </div>
              </div>
            )}
            {extras.includes("photo") && (
              <div className="workshop-field">
                <label htmlFor={`${ids}-photo`}>Foto del regalo</label>
                <input id={`${ids}-photo`} type="file" accept="image/*" disabled={working} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
                <small>La achicamos antes de enviarla y se guarda sin datos de ubicación.{photo ? ` Elegiste «${photo.name}».` : ""}</small>
              </div>
            )}
            {extras.includes("description") && (
              <div className="workshop-field">
                <label htmlFor={`${ids}-description`}>Descripción</label>
                <textarea
                  id={`${ids}-description`}
                  rows={3}
                  maxLength={500}
                  value={description}
                  disabled={working}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Talla, color, sabor favorito…"
                />
              </div>
            )}
            {flow.step === "form" && flow.error && (
              <p className="workshop-error" role="alert">
                {flow.error}
              </p>
            )}
            <ShareDestinations
              eligible={destinations.eligible}
              chosen={destinations.chosen}
              onToggle={destinations.toggle}
              currentId={ex.id}
              disabled={working}
            />
            <div className="workshop-actions">
              <button className="paper-button" disabled={working} aria-busy={working}>
                {flow.step === "saving" ? "Guardando…" : doing === "sharing" ? "Compartiendo…" : doing === "photo" ? "Subiendo la foto…" : saveLabel(destinations.chosen.length)}
              </button>
              <button type="button" className="paper-text-button" disabled={working} onClick={backToGroup}>
                Cancelar
              </button>
            </div>
            {/* Optional details, one tap each, after the button so the short path stays on the first screen. */}
            {extras.length < EXTRAS.length && (
              <div className="wish-extras" role="group" aria-labelledby={`${ids}-extras`}>
                <span id={`${ids}-extras`} className="wish-extras-label">
                  Sumar detalles (opcional)
                </span>
                {EXTRAS.filter((item) => !extras.includes(item.key)).map((item) => (
                  <button key={item.key} type="button" className="wish-extra" disabled={working} aria-label={`Agregar ${item.label.toLowerCase()}`} onClick={() => openExtra(item.key)}>
                    <span aria-hidden="true">+</span> {item.label}
                  </button>
                ))}
              </div>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
