import type { ReactNode } from "react";
import type { ThemeVariant, ThemeVariantSpec } from "@/lib/themes";

export type MotifSurface = "header" | "reveal" | "personal" | "join";

export interface ThemeArtProps {
  variant: ThemeVariant;
  spec: ThemeVariantSpec;
}

export interface ThemeCornerProps extends ThemeArtProps {
  surface: MotifSurface;
}

export interface ThemeArtModule {
  EnvelopeOverlay: (props: ThemeArtProps) => ReactNode;
  CornerMotifs: (props: ThemeCornerProps) => ReactNode;
  HeaderBand: (props: ThemeArtProps) => ReactNode;
  RevealObject: (props: ThemeArtProps) => ReactNode;
  SecretOrnament: (props: ThemeArtProps) => ReactNode;
  CardMotif: (props: ThemeArtProps) => ReactNode;
  SealEmblem: (props: { ink?: string }) => ReactNode;
  MiniPreview: (props: ThemeArtProps) => ReactNode;
}
