"use client";

import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useSyncExternalStore,
} from "react";
import {
  Assignment,
  Exchange,
  OwnPaperState,
  UserProfile,
  Wish,
  ActiveTab,
  AppView,
  ThemeKey,
} from "@/types";
import {
  INITIAL_EXCHANGES,
  INITIAL_USER_PROFILE,
  INITIAL_USER_WISHES,
} from "@/lib/demo-data";
import { inferThemeFromDate } from "@/lib/theme";
import { detailsChangeNotice, type ExchangeDetails } from "@/lib/exchange-details";
import {
  DEFAULT_EXCHANGE_SETTINGS,
  LEVEL_PRESETS,
  describeChanges,
  parseSettingsInput,
  type ExchangeSettings,
} from "@/lib/exchange-settings";
import { goBackOr, pushView, readViewFromUrl, replaceView, type AdminSection } from "@/lib/view-history";
import { prefersReducedMotion } from "@/lib/reveal-control";
import type { ActionResult } from "@/lib/data/server-actions";
import type { WishInput } from "@/context/RealDataContext";
import type { GroupIdeas, GroupIdeasReadResult } from "@/lib/repositories/exchange-settings";
import { shareInEach, type ShareOutcome } from "@/lib/wish-destinations";

interface DemoDataContextType {
  exchanges: Exchange[];
  currentExchange: Exchange | null;
  currentExchangeId: string | null;
  userProfile: UserProfile;
  userWishes: Wish[];
  activeTab: ActiveTab;
  activeView: AppView;
  isHydrated: boolean;
  // Actions
  /** `section` opens one part of «Administrar intercambio». */
  navigateTo: (view: AppView, exchangeId?: string, section?: AdminSection) => void;
  goBack: (fallback: AppView, exchangeId?: string) => void;
  switchTab: (tab: ActiveTab) => void;
  setCurrentExchangeId: (id: string | null) => void;
  createExchange: (data: {
    name: string;
    description: string;
    eventDate: string;
    registrationDeadline: string;
    budgetAmount: number;
    currency: "CRC" | "USD";
    requiresApproval: boolean;
    manualThemeOverride?: ThemeKey;
    level?: "solo_sorteo" | "con_ideas" | "completo";
  }) => string;
  updateExchangeTheme: (id: string, theme: ThemeKey) => void;
  /** Saves the exchange settings in this browser; returns the group notice when one applies. */
  updateExchangeSettings: (id: string, input: unknown) => string | null;
  renameExchange: (id: string, name: string) => void;
  updateExchangeDetails: (id: string, details: ExchangeDetails) => void;
  revealAssignment: (exchangeId: string) => void;
  toggleWishPurchased: (exchangeId: string, wishId: string) => void;
  addUserWish: (wish: Omit<Wish, "id" | "createdAt">) => void;
  updateUserWish: (id: string, updates: Partial<Wish>) => void;
  deleteUserWish: (id: string) => void;
  toggleWishInExchange: (
    exchangeId: string,
    wishId: string,
    selected: boolean,
  ) => void;
  updateProfileAlias: (alias: string) => void;
  resetDemoData: () => void;
  /**
   * «Ideas de todo el grupo» with fictitious people, plus the demo person's own
   * shared wishes. Read over the network like the real list, so the page waits,
   * fails and refreshes the same way.
   */
  readGroupIdeas: (exchangeId: string) => Promise<ActionResult<GroupIdeasReadResult>>;
  /** Same contract as the real app: see RealDataContext.createWish. */
  createWish: (wish: WishInput, options?: { refresh?: boolean }) => Promise<ActionResult<{ wishId: string }>>;
  /** Same contract and rules as the real app: see RealDataContext.shareWish. */
  shareWish: (exchangeId: string, wishId: string, selected: boolean) => Promise<ActionResult>;
  /** Same contract as the real app: see RealDataContext.shareWishIn. */
  shareWishIn: (wishId: string, exchangeIds: string[]) => Promise<ShareOutcome>;
  /** Draw restrictions of a demo exchange, kept with it. */
  saveExclusions: (exchangeId: string, rules: Array<{ giverUserId: string; excludedReceiverUserId: string }>) => Promise<boolean>;
  /** Photos added in the demo, for this visit only. */
  wishPhotos: Record<string, string>;
  setWishPhoto: (wishId: string, dataUrl: string | null) => void;
}

/**
 * The demo has no server. Before saving or sharing a wish it makes one round
 * trip, so it fails like the real app when there is no connection.
 */
const DEMO_CONNECTION_URL = "/demo-data/conexion.json";
export async function demoRoundTrip(): Promise<string | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return "Estás sin conexión. El cambio no se envió; podés volver a intentarlo cuando regresés a internet.";
  try {
    const response = await fetch(DEMO_CONNECTION_URL, { cache: "no-store" });
    return response.ok ? null : "No pudimos confirmar el cambio. Revisá el estado antes de repetirlo.";
  } catch {
    return "No pudimos confirmar el cambio. Revisá el estado antes de repetirlo.";
  }
}
const DEMO_IDEAS_OFF = "Quien organiza eligió que las ideas de regalo de este intercambio se compartan por otro lado.";

/** Fictitious ideas of the demo's other people, by exchange. */
const DEMO_GROUP_IDEAS_URL = "/demo-data/ideas-del-grupo.json";

const DemoDataContext = createContext<DemoDataContextType | undefined>(
  undefined,
);

const STORAGE_KEYS = {
  EXCHANGES: "el_lazo_demo_exchanges_v1",
  PROFILE: "el_lazo_demo_profile_v1",
  WISHES: "el_lazo_demo_wishes_v1",
};

function getStoredOrDefault<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue;
  try {
    const item = window.localStorage.getItem(key);
    return item ? (JSON.parse(item) as T) : defaultValue;
  } catch {
    return defaultValue;
  }
}

const emptySubscribe = () => () => {};


/** What the giver sees, with the parts the organizer turned off hidden (as on the server). */
function withSettings(assignment: Assignment, settings?: ExchangeSettings): Assignment {
  const current = settings ?? DEFAULT_EXCHANGE_SETTINGS;
  return {
    ...assignment,
    wishes: current.ideas ? assignment.wishes : [],
    receiverPreferences: current.tastes ? assignment.receiverPreferences : undefined,
    ideasEnabled: current.ideas,
    ideasNote: current.ideas ? "" : current.ideasNote,
  };
}

/** The facts `getMyExchanges` computes on the server, derived from the demo's own data. */
function demoDashboardFacts(ex: Exchange, userId: string, wishes: Wish[]) {
  const ownPaperState: OwnPaperState = ex.status === 'sorteado' && ex.assignment
    ? (ex.assignment.revealed ? 'abierto' : 'sin_abrir')
    : 'sin_asignacion';
  return {
    participantCount: ex.participants.filter((p) => (p.status ?? 'approved') === 'approved').length,
    pendingRequestCount: ex.isCurrentUserOrganizer ? ex.participants.filter((p) => p.status === 'pending').length : 0,
    myWishCount: wishes.filter((w) => (w.selectedInExchanges ?? (w.exchangeId ? [w.exchangeId] : [])).includes(ex.id)).length,
    ownPaperState,
    currentUserMemberStatus: ex.participants.find((p) => p.id === userId)?.status ?? ('approved' as const),
  };
}

export const DemoDataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Officially recommended hydration check via useSyncExternalStore
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [exchanges, setExchanges] = useState<Exchange[]>(() =>
    getStoredOrDefault(STORAGE_KEYS.EXCHANGES, INITIAL_EXCHANGES),
  );
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    getStoredOrDefault(STORAGE_KEYS.PROFILE, INITIAL_USER_PROFILE),
  );
  const [userWishes, setUserWishes] = useState<Wish[]>(() =>
    getStoredOrDefault(STORAGE_KEYS.WISHES, INITIAL_USER_WISHES),
  );
  const [currentExchangeId, setCurrentExchangeId] = useState<string | null>(
    "exc-navidad-2026",
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("intercambios");
  const [activeView, setActiveView] = useState<AppView>("intercambios_lista");

  // Save to localStorage when state changes
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.EXCHANGES, JSON.stringify(exchanges));
    } catch {}
  }, [exchanges, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(userProfile));
    } catch {}
  }, [userProfile, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.WISHES, JSON.stringify(userWishes));
    } catch {}
  }, [userWishes, isHydrated]);

  const visibleExchanges = exchanges.map((ex) => ({
    ...ex,
    ...demoDashboardFacts(ex, userProfile.id, userWishes),
    assignment: ex.assignment ? withSettings(ex.assignment, ex.settings) : undefined,
    participants: ex.participants.map((p) => {
      if (p.id !== userProfile.id) return p;
      const count = userWishes.filter((w) =>
        (
          w.selectedInExchanges ?? (w.exchangeId ? [w.exchangeId] : [])
        ).includes(ex.id),
      ).length;
      // The demo person's own «opened» state follows their papelito.
      const opened = typeof p.paperOpened === "boolean" && ex.assignment ? { paperOpened: ex.assignment.revealed } : {};
      return { ...p, wishCount: count, isReady: count > 0, ...opened };
    }),
  }));
  const currentExchange =
    visibleExchanges.find((e) => e.id === currentExchangeId) || null;

  /** Applies a view without touching history (initial load and Back). */
  const showView = (view: AppView, exchangeId?: string) => {
    if (exchangeId) {
      setCurrentExchangeId(exchangeId);
    }
    setActiveView(view);

    // Sync tab
    if (
      view === "intercambios_lista" ||
      view === "intercambio_crear" ||
      view === "intercambio_detalle" ||
      view === "intercambio_administrar" ||
      view === "intercambio_deseo" ||
      view === "asignacion_revelar"
    ) {
      setActiveTab("intercambios");
    } else if (view === "deseos_lista") {
      setActiveTab("deseos");
    } else if (view === "cuenta_perfil") {
      setActiveTab("cuenta");
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
  };

  const navigateTo = (view: AppView, exchangeId?: string, section?: AdminSection) => {
    showView(view, exchangeId);
    if (view !== "bienvenida") pushView(view, exchangeId ?? currentExchangeId, section ?? null);
  };

  const switchTab = (tab: ActiveTab) => {
    const view: AppView = tab === "deseos" ? "deseos_lista" : tab === "cuenta" ? "cuenta_perfil" : "intercambios_lista";
    showView(view);
    pushView(view);
  };

  const goBack = (fallback: AppView, exchangeId?: string) => {
    goBackOr(() => {
      showView(fallback, exchangeId);
      if (fallback !== "bienvenida") replaceView(fallback, exchangeId ?? currentExchangeId);
    });
  };

  // Restore the view from the URL and follow the browser's Back/Forward.
  useEffect(() => {
    const initial = readViewFromUrl(window.location.search);
    queueMicrotask(() => showView(initial.view, initial.exchangeId ?? undefined));
    replaceView(initial.view, initial.exchangeId, initial.section);
    const onPopState = () => {
      const target = readViewFromUrl(window.location.search);
      showView(target.view, target.exchangeId ?? undefined);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const createExchange = (data: {
    name: string;
    description: string;
    eventDate: string;
    registrationDeadline: string;
    budgetAmount: number;
    currency: "CRC" | "USD";
    requiresApproval: boolean;
    manualThemeOverride?: ThemeKey;
    level?: "solo_sorteo" | "con_ideas" | "completo";
  }): string => {
    const newId = `exc-custom-${Date.now()}`;
    const suggested = inferThemeFromDate(data.eventDate, { extraThemesEnabled: true }).theme;
    const finalTheme = data.manualThemeOverride || suggested;

    const newExchange: Exchange = {
      id: newId,
      name: data.name,
      description: data.description,
      eventDate: data.eventDate,
      registrationDeadline: data.registrationDeadline,
      timezone: "America/Costa_Rica",
      budgetAmount: data.budgetAmount,
      currency: data.currency,
      status: "inscripcion_abierta",
      suggestedTheme: suggested,
      selectedTheme: finalTheme,
      manualThemeOverride: data.manualThemeOverride,
      organizerName: userProfile.alias,
      isCurrentUserOrganizer: true,
      inviteCode: `LAZO-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      requiresApproval: data.requiresApproval,
      minParticipants: 3,
      settings: data.level && data.level !== "completo"
        ? { ...DEFAULT_EXCHANGE_SETTINGS, level: data.level, ...LEVEL_PRESETS[data.level] }
        : undefined,
      participants: [
        {
          id: userProfile.id,
          alias: userProfile.alias,
          avatarColor: userProfile.avatarColor,
          isOrganizer: true,
          isReady: true,
          joinedAt: new Date().toISOString().split("T")[0],
          wishCount: userWishes.length,
        },
      ],
    };

    setExchanges((prev) => [newExchange, ...prev]);
    setCurrentExchangeId(newId);
    return newId;
  };

  const updateExchangeTheme = (id: string, theme: ThemeKey) => {
    setExchanges((prev) =>
      prev.map((exc) => {
        if (exc.id === id) {
          return {
            ...exc,
            selectedTheme: theme,
            manualThemeOverride: theme,
          };
        }
        return exc;
      }),
    );
  };

  const updateExchangeSettings = (id: string, input: unknown): string | null => {
    const exchange = exchanges.find((item) => item.id === id);
    if (!exchange) throw new Error("No encontramos este intercambio.");
    if (!exchange.isCurrentUserOrganizer) throw new Error("Solo quien organiza puede cambiar cómo funciona el intercambio.");
    if (["finalizado", "cancelado"].includes(exchange.status)) throw new Error("Este intercambio ya cerró; su configuración no cambia.");
    const parsed = parseSettingsInput(input);
    const before = exchange.settings ?? DEFAULT_EXCHANGE_SETTINGS;
    if (before.revision !== parsed.revision) throw new Error("Alguien cambió la configuración mientras la editabas. Actualizá el intercambio y revisala de nuevo.");
    const changes = describeChanges(before, parsed);
    const notice = exchange.status === "sorteado" && changes.length ? `Quien organiza cambió el intercambio. ${changes.join(" ")}` : null;
    setExchanges((prev) => prev.map((item) => item.id === id ? {
      ...item,
      settings: { ...parsed, revision: before.revision + 1 },
      settingsNotice: notice ?? item.settingsNotice ?? null,
    } : item));
    return notice;
  };

  const revealAssignment = (exchangeId: string) => {
    setExchanges((prev) =>
      prev.map((exc) => {
        if (exc.id === exchangeId && exc.assignment) {
          return {
            ...exc,
            assignment: {
              ...exc.assignment,
              revealed: true,
              revealedAt: new Date().toISOString(),
            },
          };
        }
        return exc;
      }),
    );
  };

  const toggleWishPurchased = (exchangeId: string, wishId: string) => {
    setExchanges((prev) =>
      prev.map((exc) => {
        if (exc.id === exchangeId && exc.assignment) {
          return {
            ...exc,
            assignment: {
              ...exc.assignment,
              wishes: exc.assignment.wishes.map((w) =>
                w.id === wishId
                  ? { ...w, isPurchasedByGiver: !w.isPurchasedByGiver }
                  : w,
              ),
            },
          };
        }
        return exc;
      }),
    );
  };

  const addUserWish = (wishData: Omit<Wish, "id" | "createdAt">) => {
    const newWish: Wish = {
      ...wishData,
      id: `wish-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setUserWishes((prev) => [newWish, ...prev]);
  };

  const updateUserWish = (id: string, updates: Partial<Wish>) => {
    setUserWishes((prev) =>
      prev.map((w) => (w.id === id ? { ...w, ...updates } : w)),
    );
  };

  const deleteUserWish = (id: string) => {
    setUserWishes((prev) => prev.filter((w) => w.id !== id));
  };

  const toggleWishInExchange = (
    exchangeId: string,
    wishId: string,
    selected: boolean,
  ) => {
    setUserWishes((prev) =>
      prev.map((w) => {
        if (w.id !== wishId) return w;
        const groups =
          w.selectedInExchanges ?? (w.exchangeId ? [w.exchangeId] : []);
        return {
          ...w,
          selectedInExchanges: selected
            ? [...new Set([...groups, exchangeId])]
            : groups.filter((id) => id !== exchangeId),
        };
      }),
    );
  };

  const updateProfileAlias = (alias: string) => {
    setUserProfile((prev) => ({ ...prev, alias }));
    setExchanges((prev) =>
      prev.map((exc) => ({
        ...exc,
        organizerName: exc.isCurrentUserOrganizer ? alias : exc.organizerName,
        participants: exc.participants.map((p) =>
          p.id === userProfile.id ? { ...p, alias } : p,
        ),
      })),
    );
  };

  // Same attempt, same wish: a retried save never adds a second one.
  const demoAttempts = useRef(new Map<string, string>());
  const [wishPhotos, setWishPhotos] = useState<Record<string, string>>({});
  const createWish = async (wish: WishInput): Promise<ActionResult<{ wishId: string }>> => {
    const problem = await demoRoundTrip();
    if (problem) return { success: false, error: problem };
    const fields = {
      title: wish.title,
      description: wish.description ?? "",
      url: wish.url ?? "",
      approximatePrice: wish.approximatePrice,
      currency: wish.currency ?? "CRC",
      priority: wish.priority ?? "media",
    };
    if (wish.id) {
      updateUserWish(wish.id, fields);
      return { success: true, data: { wishId: wish.id } };
    }
    const earlier = wish.clientRequestId ? demoAttempts.current.get(wish.clientRequestId) : undefined;
    if (earlier) return { success: true, data: { wishId: earlier } };
    const id = `wish-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    if (wish.clientRequestId) demoAttempts.current.set(wish.clientRequestId, id);
    setUserWishes((prev) => [{ ...fields, id, selectedInExchanges: [], createdAt: new Date().toISOString() }, ...prev]);
    return { success: true, data: { wishId: id } };
  };
  const shareWish = async (exchangeId: string, wishId: string, selected: boolean): Promise<ActionResult> => {
    const problem = await demoRoundTrip();
    if (problem) return { success: false, error: problem };
    const ex = exchanges.find((e) => e.id === exchangeId);
    const approved = ex && (ex.participants.find((p) => p.id === userProfile.id)?.status ?? "approved") === "approved";
    if (!ex || !approved) return { success: false, error: "Para compartir deseos tenés que estar aprobado en el intercambio." };
    if (selected && ["finalizado", "cancelado"].includes(ex.status)) return { success: false, error: "Este intercambio ya cerró; no podés compartir nuevas ideas." };
    if (selected && ex.settings?.ideas === false) return { success: false, error: DEMO_IDEAS_OFF };
    toggleWishInExchange(exchangeId, wishId, selected);
    return { success: true };
  };
  // Each group goes through its own round trip and rules, like the server.
  const shareWishIn = (wishId: string, exchangeIds: string[]) => shareInEach(exchangeIds, (exchangeId) => shareWish(exchangeId, wishId, true));
  const saveExclusions = async (exchangeId: string, rules: Array<{ giverUserId: string; excludedReceiverUserId: string }>) => {
    setExchanges((prev) => prev.map((e) => e.id === exchangeId ? { ...e, exclusions: rules.map((r) => ({ giverId: r.giverUserId, receiverId: r.excludedReceiverUserId })) } : e));
    return true;
  };
  // Like an account: the wish itself says it has a photo, so every view shows it at once.
  const setWishPhoto = (wishId: string, dataUrl: string | null) => {
    setWishPhotos((prev) => {
      const next = { ...prev };
      if (dataUrl) next[wishId] = dataUrl;
      else delete next[wishId];
      return next;
    });
    setUserWishes((prev) => prev.map((w) => (w.id === wishId ? { ...w, hasPhoto: !!dataUrl } : w)));
  };

  const readGroupIdeas = async (exchangeId: string): Promise<ActionResult<GroupIdeasReadResult>> => {
    let others: GroupIdeas;
    try {
      const response = await fetch(DEMO_GROUP_IDEAS_URL, { cache: "no-store" });
      if (response.status === 403 || response.status === 404) return { success: true, data: { state: "sin_acceso" } };
      if (!response.ok) return { success: false, error: "No pudimos cargar las ideas del grupo. Revisá la conexión e intentá de nuevo." };
      const all = (await response.json()) as Record<string, unknown>;
      others = Array.isArray(all?.[exchangeId]) ? (all[exchangeId] as GroupIdeas) : [];
    } catch {
      return { success: false, error: "No pudimos cargar las ideas del grupo. Revisá la conexión e intentá de nuevo." };
    }
    const own = userWishes
      .filter((w) => (w.selectedInExchanges ?? (w.exchangeId ? [w.exchangeId] : [])).includes(exchangeId))
      .map((w) => ({
        id: w.id,
        title: w.title,
        description: w.description ?? "",
        url: w.url ?? "",
        approximatePrice: w.approximatePrice,
        currency: w.currency,
        priority: w.priority,
        hasPhoto: false,
      }));
    const people = [...others];
    if (own.length) people.push({ userId: userProfile.id, alias: userProfile.alias, ideas: own });
    if (!people.length) return { success: true, data: { state: "sin_deseos_compartidos" } };
    people.sort((a, b) => a.alias.localeCompare(b.alias, "es"));
    return { success: true, data: { state: "disponible", people } };
  };

  const resetDemoData = () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.EXCHANGES);
      localStorage.removeItem(STORAGE_KEYS.PROFILE);
      localStorage.removeItem(STORAGE_KEYS.WISHES);
    } catch {}
    setExchanges(INITIAL_EXCHANGES);
    setUserProfile(INITIAL_USER_PROFILE);
    setUserWishes(INITIAL_USER_WISHES);
    setCurrentExchangeId("exc-navidad-2026");
    setActiveTab("intercambios");
    setActiveView("intercambios_lista");
  };

  return (
    <DemoDataContext.Provider
      value={{
        exchanges: visibleExchanges,
        currentExchange,
        currentExchangeId,
        userProfile,
        userWishes,
        activeTab,
        activeView,
        isHydrated,
        navigateTo,
        goBack,
        switchTab,
        setCurrentExchangeId,
        createExchange,
        updateExchangeTheme,
        updateExchangeSettings,
        renameExchange: (id, name) => setExchanges(previous => previous.map(exchange => exchange.id === id ? { ...exchange, name } : exchange)),
        updateExchangeDetails: (id, details) => setExchanges(previous => previous.map(exchange => exchange.id === id ? {
          ...exchange,
          ...details,
          settingsNotice: detailsChangeNotice(exchange, details),
          assignment: exchange.assignment ? { ...exchange.assignment, budgetAmount: details.budgetAmount } : undefined,
        } : exchange)),
        revealAssignment,
        toggleWishPurchased,
        addUserWish,
        updateUserWish,
        deleteUserWish,
        toggleWishInExchange,
        updateProfileAlias,
        resetDemoData,
        readGroupIdeas,
        createWish,
        shareWish,
        shareWishIn,
        saveExclusions,
        wishPhotos,
        setWishPhoto,
      }}
    >
      {children}
    </DemoDataContext.Provider>
  );
};

export const useDemoData = () => {
  const context = useContext(DemoDataContext);
  if (!context) {
    throw new Error("useDemoData must be used within a DemoDataProvider");
  }
  return context;
};

export const useOptionalDemoData = () => {
  return useContext(DemoDataContext);
};
