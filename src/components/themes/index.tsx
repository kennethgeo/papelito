import type { ThemeKey } from "@/types";
import { getThemeVariant, normalizeThemeKey, type ThemeVariant } from "@/lib/themes";
import type { MotifSurface, ThemeArtModule } from "./types";
import { NavidadArt } from "./NavidadArt";
import { AmistadArt } from "./AmistadArt";
import { CumpleanosArt } from "./CumpleanosArt";
import { GeneralArt } from "./GeneralArt";
import { DiaMadreArt } from "./DiaMadreArt";
import { FiestasPatriasArt } from "./FiestasPatriasArt";
import { OficinaArt } from "./OficinaArt";
import { AnoNuevoArt } from "./AnoNuevoArt";

const ART_MODULES: Record<ThemeKey, ThemeArtModule> = {
  navidad: NavidadArt,
  amistad: AmistadArt,
  cumpleanos: CumpleanosArt,
  general: GeneralArt,
  dia_madre: DiaMadreArt,
  fiestas_patrias: FiestasPatriasArt,
  oficina: OficinaArt,
  ano_nuevo: AnoNuevoArt,
};

function resolve(theme: unknown, variant?: ThemeVariant, exchangeId?: string | null) {
  const key = normalizeThemeKey(theme);
  const spec = getThemeVariant(key, exchangeId, variant);
  return {
    mod: ART_MODULES[key] ?? GeneralArt,
    spec,
  };
}

export function ThemeEnvelopeOverlay({
  theme,
  variant,
  exchangeId,
}: {
  theme: ThemeKey;
  variant?: ThemeVariant;
  exchangeId?: string | null;
}) {
  const { mod, spec } = resolve(theme, variant, exchangeId);
  return mod.EnvelopeOverlay({ variant: spec.id, spec });
}

export function ThemeCornerMotifs({
  theme,
  variant,
  exchangeId,
  surface,
}: {
  theme: ThemeKey;
  variant?: ThemeVariant;
  exchangeId?: string | null;
  surface: MotifSurface;
}) {
  const { mod, spec } = resolve(theme, variant, exchangeId);
  return mod.CornerMotifs({ variant: spec.id, spec, surface });
}

export function ThemeCardMotif({
  theme,
  variant,
  exchangeId,
}: {
  theme: ThemeKey;
  variant?: ThemeVariant;
  exchangeId?: string | null;
}) {
  const { mod, spec } = resolve(theme, variant, exchangeId);
  return mod.CardMotif({ variant: spec.id, spec });
}

export function ThemeSealEmblem({
  theme,
  ink,
}: {
  theme: ThemeKey;
  ink?: string;
}) {
  const { mod } = resolve(theme);
  return mod.SealEmblem({ ink });
}

export function ThemeHeaderBand({
  theme,
  variant,
  exchangeId,
}: {
  theme: ThemeKey;
  variant?: ThemeVariant;
  exchangeId?: string | null;
}) {
  const { mod, spec } = resolve(theme, variant, exchangeId);
  return mod.HeaderBand({ variant: spec.id, spec });
}

export function ThemeRevealObject({
  theme,
  variant,
  exchangeId,
}: {
  theme: ThemeKey;
  variant?: ThemeVariant;
  exchangeId?: string | null;
}) {
  const { mod, spec } = resolve(theme, variant, exchangeId);
  return mod.RevealObject({ variant: spec.id, spec });
}

export function ThemeSecretOrnament({
  theme,
  variant,
  exchangeId,
}: {
  theme: ThemeKey;
  variant?: ThemeVariant;
  exchangeId?: string | null;
}) {
  const { mod, spec } = resolve(theme, variant, exchangeId);
  return mod.SecretOrnament({ variant: spec.id, spec });
}

export function ThemeMiniPreview({
  theme,
  variant = 0,
}: {
  theme: ThemeKey;
  variant?: ThemeVariant;
}) {
  const { mod, spec } = resolve(theme, variant);
  return mod.MiniPreview({ variant: spec.id, spec });
}
