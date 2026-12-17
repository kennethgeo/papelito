import "server-only";
import { PublicError } from "@/lib/data/errors";
import { areExtraThemesEnabled } from "@/lib/theme";
import { getMyExchanges, getExchangeDetails } from "./exchanges";
import { getMyWishes } from "./wishes";
import { getMyAssignment } from "./assignments";

export async function readAppSnapshot(
  userId: string,
  consent: { hasCurrentConsent: boolean; latestVersion: string | null },
  exchangeId?: string,
) {
  const extraThemesEnabled = areExtraThemesEnabled();
  if (!consent.hasCurrentConsent)
    return {
      consent,
      extraThemesEnabled,
      exchanges: [],
      wishes: [],
      selected: null,
      detailError: null,
    };
  const selectedWork = exchangeId
    ? (async () => {
        try {
          const [details, assignment] = await Promise.all([
            getExchangeDetails(exchangeId, userId),
            getMyAssignment(exchangeId, userId),
          ]);
          return { selected: { details, assignment }, detailError: null };
        } catch (err) {
          if (err instanceof PublicError) {
            return {
              selected: null,
              detailError:
                "No pudimos abrir ese intercambio. Puede que ya no esté disponible para tu cuenta. Volvé a la lista o intentá actualizar.",
            };
          }
          throw err;
        }
      })()
    : Promise.resolve({ selected: null, detailError: null });
  const [exchanges, wishes, detail] = await Promise.all([
    getMyExchanges(userId),
    getMyWishes(userId),
    selectedWork,
  ]);
  return { consent, extraThemesEnabled, exchanges, wishes, ...detail };
}

export type AppSnapshot = Awaited<ReturnType<typeof readAppSnapshot>>;
