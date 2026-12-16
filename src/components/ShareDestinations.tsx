"use client";

import { useId, useState } from "react";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import {
  chosenDestinations,
  destinationSummary,
  eligibleDestinations,
  initialChoice,
  publicNotice,
  type DestinationChoice,
} from "@/lib/wish-destinations";
import type { Exchange } from "@/types";

/**
 * The groups a new wish goes to. The selection starts once, when the groups
 * are known: every eligible one ticked. Later changes in membership or
 * settings never tick a group by themselves (it shows unticked); a group that
 * stops taking ideas drops out of what is saved.
 */
export function useWishDestinations() {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const all = real?.exchanges ?? demo?.exchanges ?? [];
  const ready = real ? !real.isLoading : !!demo?.isHydrated;
  const eligible = eligibleDestinations(all);
  const [choice, setChoice] = useState<DestinationChoice | null>(null);
  if (choice === null && ready) setChoice(initialChoice(eligible));
  const current = choice ?? {};
  return {
    eligible,
    chosen: chosenDestinations(eligible, current),
    toggle: (exchangeId: string, on: boolean) => setChoice((prev) => ({ ...(prev ?? {}), [exchangeId]: on })),
    /** For the next wish: every eligible group, ticked again. */
    reset: () => setChoice(initialChoice(eligible)),
  };
}

/**
 * The notice before saving, compact: where it will be shared, who sees it, and
 * the groups to untick right there. One group is a single checkbox.
 */
export function ShareDestinations({
  eligible,
  chosen,
  onToggle,
  currentId,
  disabled = false,
}: {
  eligible: Exchange[];
  chosen: Exchange[];
  onToggle: (exchangeId: string, on: boolean) => void;
  currentId?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const chosenIds = new Set(chosen.map((ex) => ex.id));
  const notice = publicNotice(chosen);
  // The group the person is in goes first.
  const ordered = currentId ? [...eligible].sort((a, b) => Number(b.id === currentId) - Number(a.id === currentId)) : eligible;

  if (eligible.length === 1) {
    const only = eligible[0];
    return (
      <div className="share-destinations is-single">
        <label className="share-single">
          <input type="checkbox" checked={chosenIds.has(only.id)} disabled={disabled} onChange={(e) => onToggle(only.id, e.target.checked)} />
          <span>Compartir en {only.name}</span>
        </label>
        <p className="share-public" aria-live="polite">
          {chosenIds.has(only.id)
            ? only.settings?.ideasPublic
              ? "Ahí la ve todo el grupo."
              : "La ve quien te regala."
            : "Quedará solo en Mis deseos."}
        </p>
      </div>
    );
  }
  return (
    <div className="share-destinations" role="group" aria-labelledby={`${id}-summary`}>
      <p id={`${id}-summary`} className="share-summary" aria-live="polite">
        {destinationSummary(chosen, eligible)}
      </p>
      {notice && <p className="share-public">{notice}</p>}
      {eligible.length > 0 && (
        <button
          type="button"
          className="paper-text-button share-edit"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          disabled={disabled}
          onClick={() => setOpen(!open)}
        >
          {open ? `Ocultar intercambios · ${chosen.length} de ${eligible.length}` : `Elegir intercambios · ${chosen.length} de ${eligible.length}`}
        </button>
      )}
      {open && (
        <ul id={`${id}-list`} className="share-choices">
          {ordered.map((ex) => {
            const notes = [ex.id === currentId ? "Este intercambio" : "", ex.settings?.ideasPublic ? "Todo el grupo ve las ideas" : ""].filter(Boolean);
            return (
              <li key={ex.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={chosenIds.has(ex.id)}
                    disabled={disabled}
                    aria-describedby={notes.length ? `${id}-${ex.id}` : undefined}
                    onChange={(e) => onToggle(ex.id, e.target.checked)}
                  />
                  <span>{ex.name}</span>
                </label>
                {notes.length > 0 && <small id={`${id}-${ex.id}`}>{notes.join(" · ")}</small>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
