"use client";
import { useRef, useState } from "react";
import type { Assignment } from "@/types";
import { formatMoney as money } from "@/lib/event-dates";
import { endSentence } from "@/lib/exchange-settings";
import { GIFT_FIELDS } from "@/lib/gift-preferences";
import { WishPhoto } from "./WishPhoto";

/**
 * Tastes and gift ideas of the person you give to, with your private
 * purchase marks. Shared by the opened papelito and the shortcut in the
 * exchange, so both behave the same.
 */
export function PaperIdeas({
  assignment,
  onTogglePurchased,
}: {
  assignment: Assignment;
  onTogglePurchased: (wishId: string) => void | Promise<boolean>;
}) {
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const name = assignment.receiverAlias || assignment.receiverName;
  const ideasOff = assignment.ideasEnabled === false;
  const tastes = assignment.receiverPreferences;
  async function purchase(id: string, selected: boolean) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending({ [id]: selected });
    setError("");
    try {
      if ((await onTogglePurchased(id)) === false)
        setError("No se pudo guardar la marca. Conservamos su estado anterior.");
    } catch {
      setError("No pudimos confirmar la marca. Revisá el estado antes de repetir el cambio.");
    } finally {
      inFlight.current = false;
      setPending({});
    }
  }
  return (
    <>
      {error && (
        <p className="workshop-error" role="alert">
          {error}
        </p>
      )}
      <div className="paper-wish-heading">
        {tastes && GIFT_FIELDS.some(([key]) => tastes[key]) && (
          <section className="receiver-tastes">
            <h2>Sus gustos y preferencias.</h2>
            <dl>
              {GIFT_FIELDS.map(([key, label]) =>
                tastes[key] ? (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{tastes[key]}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </section>
        )}
        {ideasOff ? (
          <>
            <h2>Las ideas van por otro lado.</h2>
            <p>
              {assignment.ideasNote
                ? `Quien organiza indicó dónde se comparten: ${endSentence(assignment.ideasNote)}`
                : "Quien organiza eligió que las ideas de regalo de este intercambio se compartan fuera de Papelito."}
            </p>
          </>
        ) : (
          <>
            <h2>Ideas para su regalo.</h2>
            <p>Las ideas que {name} compartió para este intercambio.</p>
          </>
        )}
      </div>
      {!ideasOff && (
        <>
          <div className="paper-wish-notes">
            {assignment.wishes.map((wish) => (
              <article
                className={`paper-wish-note ${wish.isPurchasedByGiver ? "is-chosen" : ""}`}
                key={wish.id}
              >
                <span className="paper-wish-priority" data-priority={wish.priority}>
                  {wish.priority === "alta"
                    ? "Le hace mucha ilusión"
                    : wish.priority === "media"
                      ? "Una buena idea"
                      : "Otra idea"}
                </span>
                <h3>{wish.title}</h3>
                <WishPhoto wishId={wish.id} hasPhoto={wish.hasPhoto} />
                {wish.description && <p>{wish.description}</p>}
                {typeof wish.approximatePrice === "number" && (
                  <span className="paper-wish-price">
                    Precio orientativo: {money(wish.approximatePrice, wish.currency)}
                  </span>
                )}
                {wish.url && /^https?:\/\//i.test(wish.url) && (
                  <a href={wish.url} target="_blank" rel="noopener noreferrer">
                    Ver referencia
                  </a>
                )}
                <label className="paper-wish-check">
                  <input
                    type="checkbox"
                    checked={pending[wish.id] ?? !!wish.isPurchasedByGiver}
                    disabled={Object.keys(pending).length > 0}
                    onChange={(e) => void purchase(wish.id, e.target.checked)}
                  />
                  <span>
                    {wish.id in pending
                      ? "Guardando marca…"
                      : wish.isPurchasedByGiver
                        ? "Ya elegí este regalo"
                        : "Marcar como elegido"}
                  </span>
                </label>
              </article>
            ))}
            {assignment.wishes.length === 0 && (
              <p className="paper-empty">
                Todavía no hay ideas de regalo. Podés volver a revisar más adelante.
              </p>
            )}
          </div>
          <p className="paper-private-note">
            Tus marcas de regalo son privadas. La otra persona no las ve.
          </p>
        </>
      )}
    </>
  );
}
