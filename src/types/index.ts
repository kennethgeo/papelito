export type ThemeKey =
  | 'navidad'
  | 'amistad'
  | 'cumpleanos'
  | 'general'
  | 'dia_madre'
  | 'fiestas_patrias'
  | 'oficina'
  | 'ano_nuevo';

export type ExchangeStatus =
  | 'borrador'
  | 'inscripcion_abierta'
  | 'inscripcion_cerrada'
  | 'sorteado'
  | 'finalizado'
  | 'cancelado';

export type Currency = 'CRC' | 'USD';

/** The caller's own paper in the current draw. Nothing about other people's papers. */
export type OwnPaperState = 'sin_asignacion' | 'sin_abrir' | 'abierto';

export interface Participant {
  id: string;
  alias: string;
  avatarColor: string;
  isOrganizer: boolean;
  isReady: boolean;
  joinedAt: string;
  wishCount: number;
  status?: 'approved' | 'pending' | 'rejected';
  /** Participates through an adult's account; cannot organize. */
  represented?: boolean;
  /** After the draw: this person opened their own papelito. The group sees it, never whom it names. */
  paperOpened?: boolean;
}

export interface Wish {
  hasPhoto?: boolean;
  id: string;
  exchangeId?: string; // Optional if wish is in user's global pool or specific exchange
  title: string;
  description?: string;
  url?: string;
  approximatePrice?: number;
  currency: Currency;
  priority: 'alta' | 'media' | 'baja';
  isPurchasedByGiver?: boolean; // Only visible to the secret giver!
  isPurchased?: boolean;
  selectedInExchanges?: string[];
  createdAt: string;
}

export interface Assignment {
  receiverPreferences?: import('@/lib/gift-preferences').GiftPreferences;
  id?: string;
  exchangeId: string;
  giverId: string;
  receiverId: string;
  receiverName: string;
  receiverAlias: string;
  receiverAvatarColor: string;
  budgetAmount: number;
  currency: Currency;
  revealed: boolean;
  revealedAt?: string;
  wishes: Wish[];
  /** False when the organizer chose to share ideas outside Papelito. */
  ideasEnabled?: boolean;
  /** Where ideas are shared instead, when ideas are off. */
  ideasNote?: string;
}

export interface Exchange {
  id: string;
  name: string;
  description: string;
  eventDate: string; // YYYY-MM-DD (fecha del intercambio)
  registrationDeadline: string; // YYYY-MM-DD
  timezone: string; // 'America/Costa_Rica'
  budgetAmount: number;
  currency: Currency;
  status: ExchangeStatus;
  suggestedTheme: ThemeKey;
  selectedTheme: ThemeKey;
  manualThemeOverride?: ThemeKey;
  organizerName: string;
  isCurrentUserOrganizer: boolean;
  inviteCode: string;
  requiresApproval: boolean;
  participants: Participant[];
  participantCount?: number;
  exclusions?: Array<{ id?: string; giverId: string; receiverId: string }>;
  minParticipants: number;
  currentDrawVersion?: number;
  closedAt?: string | null;
  drawNotice?: string | null;
  /** Only for whoever organizes: how many papelitos of the current draw were opened (a count, never who). */
  openedPapers?: number;
  currentUserMemberStatus?: 'approved' | 'pending' | 'rejected';
  assignment?: Assignment;
  /** Dashboard facts; zero for anyone who does not currently organize the group. */
  pendingRequestCount?: number;
  myWishCount?: number;
  ownPaperState?: OwnPaperState;
  /** What the exchange includes; absent means «Completo». */
  settings?: import('@/lib/exchange-settings').ExchangeSettings;
  /** The last change announced to the group since the current draw, if any. */
  settingsNotice?: string | null;
}

export interface UserProfile {
  id: string;
  alias: string;
  fullName: string;
  email: string;
  avatarColor: string;
  isDemoAccount: boolean;
  preferences: {
    defaultCurrency: Currency;
    themePreference?: ThemeKey;
  };
  consents: {
    termsAccepted: boolean;
    dataConsent: boolean;
    acceptedAt: string;
  };
}

export type ActiveTab = 'intercambios' | 'deseos' | 'cuenta';
export type AppView =
  | 'bienvenida'
  | 'intercambios_lista'
  | 'intercambio_crear'
  | 'intercambio_detalle'
  | 'intercambio_administrar'
  | 'intercambio_deseo'
  | 'asignacion_revelar'
  | 'deseos_lista'
  | 'cuenta_perfil';
