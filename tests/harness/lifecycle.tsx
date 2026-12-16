// Component harness: «Cerrar o eliminar» as an organizer with an account sees it,
// with a fictitious exchange and a fake account. Bundled only by tests/ui.spec.ts
// and served from a fictitious origin; it is never part of the app.
import { createRoot } from "react-dom/client";
import { ExchangeLifecycleControls } from "@/components/ExchangeLifecycleControls";
import type { Exchange } from "@/types";

const exchange = {
  id: "exc-ficticio",
  name: "Intercambio ficticio de prueba",
  description: "",
  eventDate: "2099-12-24",
  registrationDeadline: "2099-12-10",
  timezone: "America/Costa_Rica",
  budgetAmount: 10000,
  currency: "CRC",
  status: "sorteado",
  suggestedTheme: "navidad",
  selectedTheme: "navidad",
  organizerName: "Persona ficticia A",
  isCurrentUserOrganizer: true,
  inviteCode: "",
  requiresApproval: true,
  minParticipants: 3,
  participants: ["A", "B", "C"].map((letter, index) => ({
    id: `usr-ficticio-${letter}`,
    alias: `Persona ficticia ${letter}`,
    avatarColor: "#7043A2",
    isOrganizer: index === 0,
    isReady: true,
    joinedAt: "2099-01-01",
    status: "approved",
  })),
} as unknown as Exchange;

const embedded = new URLSearchParams(window.location.search).get("embebido") !== "no";
createRoot(document.getElementById("root")!).render(<ExchangeLifecycleControls exchange={exchange} embedded={embedded} />);
