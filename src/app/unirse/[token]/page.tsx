import React, { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { JoinInvitationCard } from "@/components/JoinInvitationCard";
import { isDatabaseConfigured } from "@/lib/db/client";
import { getSessionState } from "@/lib/auth/server";
import { isNeonAuthConfigured } from "@/lib/auth/config";
import { getInvitationPreview } from "@/lib/repositories/exchanges";
import { normalizeThemeKey } from "@/lib/theme";
import { logError } from "@/lib/observability/log";
import { SessionUnavailable } from "@/components/SessionUnavailable";
import {
  getLatestConsentStatus,
  getOrCreateProfile,
} from "@/lib/repositories/profiles";
import { GoogleJoinButton } from "@/components/GoogleJoinButton";
import { JoinExchangeClientAction } from "@/components/JoinExchangeClientAction";
import { privatePageMetadata } from "@/lib/site";

// The same words for every invitation: a link preview must not reveal the
// group's name, its people or the token.
export const metadata = privatePageMetadata({
  title: "Invitación a un intercambio — Papelito",
  description: "Te invitaron a un intercambio de amigo secreto en Papelito. Abrí el enlace para ver la invitación.",
});

interface PreviewState {
  valid: boolean;
  exchangeId?: string;
  name?: string;
  description?: string;
  eventDate?: string;
  budgetAmount?: number;
  currency?: string;
  requiresApproval?: boolean;
  organizerAlias?: string;
  theme?: string;
  reason?: string;
}

async function UnirseContent({
  tokenPromise,
}: {
  tokenPromise: Promise<{ token: string }>;
}) {
  // Invitation expiry and membership must be evaluated for the incoming request.
  await connection();
  const { token } = await tokenPromise;
  const retryHref = `/unirse/${encodeURIComponent(token)}`;

  let preview: PreviewState = {
    valid: false,
    reason: "Las invitaciones no están disponibles en este entorno.",
  };

  if (isDatabaseConfigured()) {
    try {
      const result = await getInvitationPreview(token.trim());
      preview = result.valid
        ? {
            valid: true,
            exchangeId: result.exchangeId,
            name: result.name,
            description: result.description || "",
            eventDate: result.eventDate,
            budgetAmount: Number(result.budgetAmount),
            currency: result.currency || "CRC",
            requiresApproval: result.requiresApproval || false,
            organizerAlias: result.organizerAlias || "Organizador",
            theme: result.theme,
          }
        : { valid: false, reason: result.reason };
    } catch (err) {
      unstable_rethrow(err);
      // An outage is not an invalid invitation: never show driver messages.
      logError("join.preview_failed", err);
      return <SessionUnavailable context="invitación" retryHref={retryHref} />;
    }
  }

  const session = isNeonAuthConfigured() ? await getSessionState() : { status: "anonymous" as const };
  if (session.status === "unavailable") return <SessionUnavailable retryHref={retryHref} />;
  const currentUser = session.status === "authenticated" ? session.user : null;
  let initialHasConsented = false;
  let visibleName = currentUser?.name || "";

  if (currentUser && isDatabaseConfigured()) {
    try {
      const profile = await getOrCreateProfile(
        currentUser.id,
        currentUser.email,
        currentUser.name,
        currentUser.avatarColor || "#46245D",
      );
      visibleName = profile.alias;
      const consentStatus = await getLatestConsentStatus(currentUser.id);
      initialHasConsented = consentStatus.hasCurrentConsent;
    } catch (err) {
      unstable_rethrow(err);
      logError("join.account_state_failed", err);
      return <SessionUnavailable retryHref={retryHref} />;
    }
  }

  const theme = normalizeThemeKey(preview.theme);
  return (
    <JoinInvitationCard
      theme={theme}
      exchangeId={preview.exchangeId}
      valid={preview.valid}
      reason={preview.reason}
      name={preview.name}
      organizerAlias={preview.organizerAlias}
      eventDate={preview.eventDate}
      budgetAmount={preview.budgetAmount}
      currency={preview.currency}
      description={preview.description}
      requiresApproval={preview.requiresApproval}
      isLoggedIn={Boolean(currentUser)}
      hasConsented={initialHasConsented}
      actionSlot={
        currentUser ? (
          <JoinExchangeClientAction
            token={token}
            userEmail={currentUser.email || currentUser.name || "tu cuenta"}
            visibleName={visibleName}
            requiresApproval={!!preview.requiresApproval}
            initialHasConsented={initialHasConsented}
          />
        ) : (
          <GoogleJoinButton nextUrl={`/unirse/${token}`} />
        )
      }
    />
  );
}

export default function UnirsePage(props: {
  params: Promise<{ token: string }>;
}) {
  return (
    <main className="join-page">
      <Suspense fallback={<p className="paper-loading" role="status">Abriendo la invitación…</p>}>
        <UnirseContent tokenPromise={props.params} />
      </Suspense>
    </main>
  );
}
