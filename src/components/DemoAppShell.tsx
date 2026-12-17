"use client";

import React from "react";
import { useDemoData } from "@/context/DemoDataContext";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { DemoHeader } from "@/components/DemoHeader";
import { NavigationBottom } from "@/components/NavigationBottom";
import { WelcomeView } from "@/views/WelcomeView";
import { ExchangesListView } from "@/views/ExchangesListView";
import { CreateExchangeWizard } from "@/views/CreateExchangeWizard";
import { ExchangeDetailView } from "@/views/ExchangeDetailView";
import { ExchangeAdminView } from "@/views/ExchangeAdminView";
import { AddWishView } from "@/views/AddWishView";
import { RibbonReveal } from "@/components/RibbonReveal";
import { WishesListView } from "@/views/WishesListView";
import { AccountView } from "@/views/AccountView";
import { ConnectionStatus } from "@/components/ConnectionStatus";
import { ContextualGuide } from './ContextualGuide';
import { useViewFocus } from "@/lib/use-view-focus";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";
import { VIEW_TITLES } from "@/lib/view-history";
import { InstallWelcome } from './InstallWelcome';

export function DemoAppShell() {
  const {
    activeView,
    activeTab,
    switchTab,
    navigateTo,
    goBack,
    currentExchange,
    revealAssignment,
    toggleWishPurchased,
    isHydrated,
  } = useDemoData();
  useKeyboardInset();
  useViewFocus(activeView, activeView === "intercambio_detalle" && currentExchange ? currentExchange.name : activeView === "bienvenida" ? "Demo" : VIEW_TITLES[activeView]);

  // The browser keeps the demo's data: until it is read, a placeholder the
  // size of the list (also what the server sends before the page runs).
  if (!isHydrated) {
    return (
      <div style={{ minHeight: "100vh", backgroundColor: "var(--bg-app)" }}>
        <DemoHeader onLogoClick={() => undefined} showNav={false} />
        <LoadingSkeleton kind="list" label="Cargando la demostración…" />
      </div>
    );
  }

  if (activeView === "bienvenida") {
    return (
      <main style={{ minHeight: "100vh", backgroundColor: "var(--bg-app)" }}>
        <WelcomeView />
      </main>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "var(--bg-app)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <a className="skip-link" href="#app-content">
        Ir al contenido
      </a>
      <DemoHeader onLogoClick={() => navigateTo("intercambios_lista")} />
      <ConnectionStatus />

      <main id="app-content" style={{ flex: 1 }}>
        <ContextualGuide view={activeView} role="organizer" />
        {activeView === "intercambios_lista" && <ExchangesListView />}
        {activeView === "intercambio_crear" && <CreateExchangeWizard />}
        {activeView === "intercambio_detalle" && <ExchangeDetailView />}
        {activeView === "intercambio_administrar" && <ExchangeAdminView />}
        {activeView === "intercambio_deseo" && <AddWishView />}
        {activeView === "asignacion_revelar" &&
          currentExchange &&
          currentExchange.assignment && (
            <div className="reveal-shell">
              <RibbonReveal
                assignment={currentExchange.assignment}
                exchangeName={currentExchange.name}
                theme={currentExchange.selectedTheme}
                exchangeId={currentExchange.id}
                onReveal={() => revealAssignment(currentExchange.id)}
                onTogglePurchased={(wishId) =>
                  toggleWishPurchased(currentExchange.id, wishId)
                }
                onBack={() =>
                  goBack("intercambio_detalle", currentExchange.id)
                }
              />
            </div>
          )}
        {activeView === "deseos_lista" && <WishesListView />}
        {activeView === "cuenta_perfil" && <AccountView />}
      </main>

      <InstallWelcome eligible={isHydrated} demo />
      <NavigationBottom activeTab={activeTab} onTabChange={switchTab} />
    </div>
  );
}
