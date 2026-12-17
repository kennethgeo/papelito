import React, { cache, Suspense } from "react";
import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { JoinInvitationCard } from "@/components/JoinInvitationCard";
import { isDatabaseConfigured } from "@/lib/db/client";
import { getSessionState } from "@/lib/auth/server";
import { isNeonAuthConfigured } from "@/lib/auth/config";
import {
  readInvitationPreviewSafe,
  resolveInvitationThemeFromRead,
} from "@/lib/invitations/preview";
import { normalizeThemeKey } from "@/lib/theme";
import { logError } from "@/lib/observability/log";
import { SessionUnavailable } from "@/components/SessionUnavailable";
import {
  getLatestConsentStatus,
  getOrCreateProfile,
} from "@/lib/repositories/profiles";
import { GoogleJoinButton } from "@/components/GoogleJoinButton";
import { JoinExchangeClientAction } from "@/components/JoinExchangeClientAction";
import { invitationPageMetadata } from "@/lib/site";

// Per-request cached invitation lookup so generateMetadata and UnirseContent
// share a single lightweight database query.
const getCachedInvitationPreview = cache((rawToken: string) =>
  readInvitationPreviewSafe(rawToken, unstable_rethrow),
);

// Only the theme artwork changes in social previews; copy never leaks group
// name, people, dates, budget, or the invitation token.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  if (!isDatabaseConfigured()) {
    return invitationPageMetadata("general");
  }
  await connection();
  const read = await getCachedInvitationPreview(token);
  return invitationPageMetadata(resolveInvitationThemeFromRead(read));
}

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
    const cached = await getCachedInvitationPreview(token);
    if (cached.status === "error") {
      // An outage is not an invalid invitation: never show driver messages.
      logError("join.preview_failed", cached.error);
      return <SessionUnavailable context="invitación" retryHref={retryHref} />;
    }
    if (cached.status === "ok") {
      const result = cached.result;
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
