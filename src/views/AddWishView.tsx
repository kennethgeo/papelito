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
import type { Currency } from "@/types";

type Extra = "link" | "price" | "photo" | "description";
const EXTRAS: Array<{ key: Extra; label: string }> = [
  { key: "link", label: "Enlace" },
  { key: "price", label: "Precio" },
  { key: "photo", label: "Foto" },
  { key: "description", label: "Descripción" },
];

/**
 * Where the three steps stand. Each one that already worked is never
 * repeated: a failed share retries only the share, a failed photo only the
 * photo, and saving again after a lost answer reuses the same attempt id.
 */
type Flow =
  | { step: "form"; error?: string }
  | { step: "saving" }
  | { step: "sharing"; wishId: string }
  | { step: "photo"; wishId: string }
  | { step: "share_failed"; wishId: string; error: string }
  | { step: "photo_failed"; wishId: string; error: string }
  | { step: "done"; wishId: string; withPhoto: boolean };

/**
 * «Agregar un deseo» from inside an exchange: one required field, «Guardar y
 * compartir», and the wish lands in this exchange without choosing it again.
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
  const savedTitle = useRef("");

  // A result (done or a step that failed) takes the focus, so it is announced and acted on next.
  useEffect(() => {
    if (flow.step === "done" || flow.step === "share_failed" || flow.step === "photo_failed") resultRef.current?.focus();
  }, [flow.step]);

  if (!exchange) return <ExchangeNotLoaded />;
  const ex = exchange;
  const settings = ex.settings ?? DEFAULT_EXCHANGE_SETTINGS;
  const closed = ["finalizado", "cancelado"].includes(ex.status);
  const approved = (ex.currentUserMemberStatus ?? "approved") === "approved";
  const eligible = approved && settings.ideas && !closed;
  const backToGroup = () => goBack?.("intercambio_detalle", ex.id);
  const who = settings.ideasPublic ? "Lo ve todo el grupo." : "Lo ve la persona que te regala.";
  const working = flow.step === "saving" || flow.step === "sharing" || flow.step === "photo";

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
          <button className="paper-button" onClick={backToGroup}>
            Volver al intercambio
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

  async function share(wishId: string) {
    setFlow({ step: "sharing", wishId });
    const shared = real ? await real.shareWish(ex.id, wishId, true) : demo ? await demo.shareWish(ex.id, wishId, true) : { success: false };
    if (!shared.success) {
      setFlow({ step: "share_failed", wishId, error: shared.error || "No pudimos confirmar el cambio." });
      return;
    }
    if (photo) await uploadPhoto(wishId);
    else setFlow({ step: "done", wishId, withPhoto: false });
  }
  async function uploadPhoto(wishId: string) {
    if (!photo) return;
    setFlow({ step: "photo", wishId });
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
      setFlow({ step: "done", wishId, withPhoto: true });
    } catch (error) {
      setFlow({ step: "photo_failed", wishId, error: error instanceof Error && error.message ? error.message : "No pudimos subir la foto." });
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
    void once(async () => {
      const data = fields();
      // The same content keeps its attempt id, so a retry after a lost answer finds the same wish.
      const fingerprint = JSON.stringify(data);
      if (attemptFor.current !== fingerprint) {
        attempt.current = newRequestId() ?? null;
        attemptFor.current = fingerprint;
      }
      savedTitle.current = data.title;
      setFlow({ step: "saving" });
      const saved = real
        ? await real.createWish({ ...data, clientRequestId: attempt.current ?? undefined })
        : demo
          ? await demo.createWish({ ...data, clientRequestId: attempt.current ?? undefined })
          : { success: false as const };
      if (!saved.success || !saved.data) {
        setFlow({ step: "form", error: `${saved.error || "No pudimos guardar tu deseo."} Conservamos lo que escribiste.` });
        return;
      }
      await share(saved.data.wishId);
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
    setFlow({ step: "form" });
    requestAnimationFrame(() => titleRef.current?.focus());
  }
  function openExtra(key: Extra) {
    setExtras((prev) => [...prev, key]);
    requestAnimationFrame(() => document.getElementById(`${ids}-${key === "link" ? "url" : key}`)?.focus());
  }

  const shownTitle = savedTitle.current || title.trim();
  const result =
    flow.step === "done" ? (
      <section className="workshop-success wish-result" aria-labelledby={`${ids}-result`}>
        <h2 id={`${ids}-result`} ref={resultRef} tabIndex={-1}>
          Listo: tu deseo quedó en {ex.name}.
        </h2>
        <p>
          «{shownTitle}» se compartió en {ex.name}{flow.withPhoto ? ", con su foto" : ""}. {who} También quedó en Mis deseos.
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
    ) : flow.step === "share_failed" ? (
      <section className="workshop-error wish-result" role="alert" aria-labelledby={`${ids}-result`}>
        <h2 id={`${ids}-result`} ref={resultRef} tabIndex={-1}>
          Guardamos tu deseo, pero falta compartirlo.
        </h2>
        <p>
          «{shownTitle}» ya está en Mis deseos. No pudimos compartirlo en {ex.name}: {flow.error}
        </p>
        <div className="workshop-actions">
          <button className="paper-button" onClick={() => void once(() => share(flow.wishId))}>
            Reintentar compartir
          </button>
          <button className="paper-text-button" onClick={backToGroup}>
            Dejarlo solo en Mis deseos
          </button>
        </div>
      </section>
    ) : flow.step === "photo_failed" ? (
      <section className="workshop-error wish-result" role="alert" aria-labelledby={`${ids}-result`}>
        <h2 id={`${ids}-result`} ref={resultRef} tabIndex={-1}>
          Tu deseo quedó compartido, pero sin la foto.
        </h2>
        <p>
          «{shownTitle}» ya está en {ex.name}. La foto no se pudo subir: {flow.error}
        </p>
        <div className="workshop-actions">
          <button className="paper-button" onClick={() => void once(() => uploadPhoto(flow.wishId))}>
            Reintentar la foto
          </button>
          <button className="paper-text-button" onClick={() => setFlow({ step: "done", wishId: flow.wishId, withPhoto: false })}>
            Seguir sin foto
          </button>
        </div>
      </section>
    ) : null;

  const formHidden = flow.step === "done" || flow.step === "share_failed" || flow.step === "photo_failed";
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
                <small id={`${ids}-name-help`}>Es lo único obligatorio. {who}</small>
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
            {extras.length < EXTRAS.length && (
              <div className="wish-extras" role="group" aria-label="Agregar detalles opcionales">
                {EXTRAS.filter((item) => !extras.includes(item.key)).map((item) => (
                  <button key={item.key} type="button" className="wish-extra" disabled={working} aria-label={`Agregar ${item.label.toLowerCase()}`} onClick={() => openExtra(item.key)}>
                    <span aria-hidden="true">+</span> {item.label}
                  </button>
                ))}
              </div>
            )}
            {flow.step === "form" && flow.error && (
              <p className="workshop-error" role="alert">
                {flow.error}
              </p>
            )}
            <div className="workshop-actions">
              <button className="paper-button" disabled={working} aria-busy={working}>
                {flow.step === "saving" ? "Guardando…" : flow.step === "sharing" ? "Compartiendo…" : flow.step === "photo" ? "Subiendo la foto…" : "Guardar y compartir"}
              </button>
              <button type="button" className="paper-text-button" disabled={working} onClick={backToGroup}>
                Cancelar
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
