import type { Metadata } from "next";
import { isDatabaseConfigured } from "@/lib/db/client";
import { getInvitationPreview } from "@/lib/repositories/exchanges";
import { normalizeThemeKey } from "@/lib/theme";
import { invitationPageMetadata } from "@/lib/site";
import type { ThemeKey } from "@/types";

export type InvitationPreviewResult = Awaited<ReturnType<typeof getInvitationPreview>>;

export type CachedInvitationRead =
  | { status: "unconfigured" }
  | { status: "ok"; result: InvitationPreviewResult }
  | { status: "error"; error: unknown };

export function resolveInvitationThemeFromRead(read: CachedInvitationRead): ThemeKey {
  if (read.status === "ok" && read.result.valid) {
    return normalizeThemeKey(read.result.theme);
  }
  return "general";
}

export async function readInvitationPreviewSafe(
  rawToken: string,
  rethrow?: (error: unknown) => void,
): Promise<CachedInvitationRead> {
  if (!isDatabaseConfigured()) {
    return { status: "unconfigured" };
  }
  try {
    const result = await getInvitationPreview(rawToken.trim());
    return { status: "ok", result };
  } catch (error) {
    if (rethrow) rethrow(error);
    return { status: "error", error };
  }
}

export async function resolveInvitationMetadata(rawToken: string): Promise<Metadata> {
  const read = await readInvitationPreviewSafe(rawToken);
  return invitationPageMetadata(resolveInvitationThemeFromRead(read));
}
