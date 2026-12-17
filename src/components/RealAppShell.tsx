"use client";

import { useRealData } from "@/context/RealDataContext";
import { NavigationBottom } from "@/components/NavigationBottom";
import { RibbonLogo } from "@/components/RibbonLogo";
import { RibbonReveal } from "@/components/RibbonReveal";
import { CreateExchangeWizard } from "@/views/CreateExchangeWizard";
import { WishesListView } from "@/views/WishesListView";
import { ExchangesListView } from "@/views/ExchangesListView";
import { ExchangeDetailView } from "@/views/ExchangeDetailView";
import { ExchangeAdminView } from "@/views/ExchangeAdminView";
import { AddWishView } from "@/views/AddWishView";
import { AccountView } from "@/views/AccountView";
import { ConsentGateCard } from "@/components/ConsentGateCard";
import { ConnectionStatus } from "@/components/ConnectionStatus";
import { ContextualGuide } from './ContextualGuide';
import { useViewFocus } from "@/lib/use-view-focus";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";
import { VIEW_TITLES } from "@/lib/view-history";
import { InstallWelcome } from './InstallWelcome';
import { LoadingSkeleton } from './LoadingSkeleton';
import { useOnline } from "@/lib/use-online";

export function RealAppShell() {
  const data = useRealData();
  const { user, activeView, currentExchange, navigateTo, switchTab } = data;
  const online = useOnline();
  useKeyboardInset();
  useViewFocus(activeView, activeView === "intercambio_detalle" && currentExchange ? currentExchange.name : VIEW_TITLES[activeView]);
  return (
    <div className="paper-app-shell">
      <a className="skip-link" href="#app-content">
        Ir al contenido
      </a>
      <header className="paper-header">
        <div className="paper-header-inner">
          <button
            className="brand-button"
            aria-label="Papelito, mis intercambios"
            onClick={() => switchTab("intercambios")}
          >
            <RibbonLogo size="sm" />
          </button>
          <NavigationBottom placement="header" activeTab={data.activeTab} onTabChange={switchTab} />
          <button
            className="account-chip"
            onClick={() => switchTab("cuenta")}
            aria-label={`Mi cuenta, ${user?.alias ?? ""}`}
          >
            <span
              className="participant-avatar"
              style={{ background: user?.avatarColor }}
              aria-hidden="true"
            >
              {user?.alias?.slice(0, 1).toUpperCase()}
            </span>
            <span>{user?.alias}</span>
          </button>
        </div>
      </header>
      <ConnectionStatus />
      {data.errorMessage && (
        <div className="shell-notice workshop-error" role="alert">
          {data.errorMessage}
          <button
            className="paper-text-button"
            disabled={data.isRefreshing}
            onClick={() => void data.refreshNow()}
          >
            Actualizar información
          </button>
        </div>
      )}
      <main id="app-content" className="app-content">
        {data.hasConsented && <ContextualGuide view={activeView} role={data.exchanges.length === 0 || data.exchanges.some((e) => e.isCurrentUserOrganizer) ? 'organizer' : 'participant'} />}
        {activeView === "cuenta_perfil" ? (
          <AccountView />
        ) : !data.hasConsented ? (
          !data.isLoading && (
            <div className="consent-shell">
              <ConsentGateCard
                onConfirm={data.confirmConsent}
                onSecondaryAction={() => switchTab("cuenta")}
              />
            </div>
          )
        ) : (
          <>
            {activeView === "intercambios_lista" &&
              (data.isLoading && !data.lastSyncedAt ? (
                <LoadingSkeleton kind="list" label="Buscando tus papelitos…" />
              ) : !data.lastSyncedAt && data.errorMessage ? (
                <div className="workshop-page compact-page">
                  <section className="workshop-sheet">
                    <h1>{online ? "Tus intercambios todavía no están disponibles." : "Sin conexión."}</h1>
                    <p>
                      {online
                        ? "No pudimos cargar la lista. Volvé a intentarlo en un momento."
                        : "Tus intercambios se cargan cuando vuelva la conexión."}
                    </p>
                    <button
                      className="paper-button"
                      disabled={data.isRefreshing || !online}
                      onClick={() => void data.refreshNow()}
                    >
                      {data.isRefreshing ? "Cargando…" : "Volver a intentar"}
                    </button>
                  </section>
                </div>
              ) : (
                <ExchangesListView />
              ))}
            {activeView === "intercambio_crear" && <CreateExchangeWizard />}
            {activeView === "intercambio_detalle" && <ExchangeDetailView />}
            {activeView === "intercambio_administrar" && <ExchangeAdminView />}
            {activeView === "intercambio_deseo" && <AddWishView />}
            {activeView === "asignacion_revelar" &&
              (currentExchange?.assignment ? (
                <div className="reveal-shell">
                  <RibbonReveal
                    assignment={currentExchange.assignment}
                    exchangeName={currentExchange.name}
                    theme={currentExchange.selectedTheme}
                    exchangeId={currentExchange.id}
                    onReveal={() => data.revealAssignment(currentExchange.id)}
                    onTogglePurchased={(id) =>
                      data.toggleWishPurchased(currentExchange.id, id)
                    }
                    onBack={() =>
                      data.goBack("intercambio_detalle", currentExchange.id)
                    }
                  />
                </div>
              ) : (
                <div className="workshop-page compact-page">
                  <section className="workshop-sheet">
                    <h1>
                      {data.isRefreshing
                        ? "Buscando tu papelito…"
                        : "Todavía no hay un papelito para abrir."}
                    </h1>
                    <p role="status">
                      {data.isRefreshing
                        ? "Estamos revisando tu asignación."
                        : "Volvé al intercambio para revisar el estado del sorteo."}
                    </p>
                    <button
                      className="paper-text-button back-link"
                      onClick={() => navigateTo("intercambio_detalle")}
                    >
                      <span aria-hidden="true">←</span> Volver al intercambio
                    </button>
                  </section>
                </div>
              ))}
            {activeView === "deseos_lista" && <WishesListView />}
          </>
        )}
      </main>
      <InstallWelcome eligible={data.hasConsented && !data.isLoading && !!data.lastSyncedAt} />
      <NavigationBottom activeTab={data.activeTab} onTabChange={switchTab} />
    </div>
  );
}
