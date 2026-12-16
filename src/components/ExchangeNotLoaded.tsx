"use client";

import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { useOnline } from "@/lib/use-online";
import { LoadingSkeleton } from "./LoadingSkeleton";

/**
 * What an exchange's screens show while the exchange is not in hand: a
 * placeholder the first time it is on its way, then why it cannot be shown
 * (no connection, an error, no access) and how to try again.
 */
export function ExchangeNotLoaded() {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const online = useOnline();
  const navigate = real?.navigateTo ?? demo?.navigateTo;
  const firstLoad = !!real && (real.isRefreshing || (real.isLoading && !real.lastSyncedAt));
  if (firstLoad) {
    return (
      <div className="workshop-page">
        <LoadingSkeleton kind="detail" label="Abriendo tu intercambio…" />
      </div>
    );
  }
  const problem = !real
    ? null
    : !online
      ? { title: "Sin conexión.", text: "Este intercambio se carga cuando vuelva la conexión. Lo que ya tenías abierto sigue en tu copia de lectura, si la guardaste." }
      : real.errorMessage
        ? { title: "No pudimos abrir este intercambio.", text: real.errorMessage }
        : null;
  return (
    <div className="workshop-page compact-page">
      <div className="workshop-sheet">
        <h1>{problem?.title ?? "Este intercambio no está disponible para tu cuenta."}</h1>
        <p role={problem ? "alert" : "status"}>
          {problem?.text ?? "Puede que lo hayan eliminado o que ya no participes en él."}
        </p>
        <div className="workshop-actions">
          {real && problem && (
            <button className="paper-button" disabled={real.isRefreshing || !online} onClick={() => void real.refreshNow()}>
              Intentar de nuevo
            </button>
          )}
          <button className={problem ? "paper-text-button" : "paper-button"} onClick={() => navigate?.("intercambios_lista")}>
            Volver a mis intercambios
          </button>
        </div>
      </div>
    </div>
  );
}
