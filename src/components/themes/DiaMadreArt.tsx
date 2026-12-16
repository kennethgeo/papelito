import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function GuariaBlossom({ cx, cy, petal = "#B04276", lip = "#8B2246", center = "#F2C14E", scale = 1 }: { cx: number; cy: number; petal?: string; lip?: string; center?: string; scale?: number }) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      <ellipse cx="0" cy="-12" rx="6" ry="10" fill={petal} stroke="#46245D" strokeWidth="1.4" />
      <ellipse cx="-11" cy="-2" rx="10" ry="6" transform="rotate(-18 -11 -2)" fill={petal} stroke="#46245D" strokeWidth="1.4" />
      <ellipse cx="11" cy="-2" rx="10" ry="6" transform="rotate(18 11 -2)" fill={petal} stroke="#46245D" strokeWidth="1.4" />
      <ellipse cx="-8" cy="10" rx="5.5" ry="9" transform="rotate(24 -8 10)" fill={petal} stroke="#46245D" strokeWidth="1.4" />
      <ellipse cx="8" cy="10" rx="5.5" ry="9" transform="rotate(-24 8 10)" fill={petal} stroke="#46245D" strokeWidth="1.4" />
      <ellipse cx="0" cy="4" rx="6.5" ry="8" fill={lip} stroke="#46245D" strokeWidth="1.4" />
      <circle cx="0" cy="3" r="3.4" fill={center} />
    </g>
  );
}

function SageLeaves({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate})`}>
      <path d="M2 24 Q16 14 34 6" stroke="#2C5E44" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <ellipse cx="12" cy="15" rx="7" ry="3.5" transform="rotate(-25 12 15)" fill="#8DB596" stroke="#2C5E44" strokeWidth="1.4" />
      <ellipse cx="22" cy="19" rx="7" ry="3.5" transform="rotate(20 22 19)" fill="#8DB596" stroke="#2C5E44" strokeWidth="1.4" />
      <ellipse cx="28" cy="9" rx="6.5" ry="3.2" transform="rotate(-20 28 9)" fill="#6D9B78" stroke="#2C5E44" strokeWidth="1.4" />
    </g>
  );
}

function TiedBow({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <path d="M18 14 C6 4 2 18 16 16" fill={fill} stroke="#46245D" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M22 14 C34 4 38 18 24 16" fill={fill} stroke="#46245D" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M18 16 L11 30 M22 16 L29 30" stroke={fill} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="20" cy="15" r="4" fill="#F2C14E" stroke="#46245D" strokeWidth="1.4" />
    </g>
  );
}

function EnvelopeOverlay({ variant, spec }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <GuariaBlossom cx={346} cy={52} scale={1.15} />
          <SageLeaves x={16} y={24} rotate={-6} />
          <SageLeaves x={26} y={230} rotate={18} />
          <TiedBow x={332} y={238} fill={spec.ribbon} />
        </>
      )}
      {variant === 1 && (
        <>
          <SageLeaves x={24} y={26} rotate={12} />
          <SageLeaves x={368} y={48} rotate={145} />
          <GuariaBlossom cx={46} cy={246} petal="#A8578E" lip="#7B3455" scale={1.15} />
          <GuariaBlossom cx={352} cy={246} petal="#D881A5" lip="#8B2246" scale={1.0} />
          <circle cx="72" cy="40" r="4" fill={spec.detail} />
        </>
      )}
      {variant === 2 && (
        <>
          <GuariaBlossom cx={48} cy={52} petal="#7D9F86" lip="#2C5E44" scale={1.1} />
          <SageLeaves x={324} y={24} rotate={-14} />
          <TiedBow x={24} y={236} fill={spec.ribbon} />
          <GuariaBlossom cx={348} cy={244} petal="#C86D8E" lip="#8B2246" scale={1.15} />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--dia_madre theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 98 84" aria-hidden="true">
            <GuariaBlossom cx={64} cy={32} scale={1.15} />
            <SageLeaves x={14} y={42} rotate={-10} />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 94 72" aria-hidden="true">
            <SageLeaves x={12} y={28} rotate={6} />
            <TiedBow x={44} y={24} fill="#9B2D52" />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 50" preserveAspectRatio="none" aria-hidden="true">
            <SageLeaves x={18} y={10} rotate={4} />
            <GuariaBlossom cx={196} cy={22} petal="#C96F9B" scale={0.78} />
            <SageLeaves x={342} y={12} rotate={160} />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 90 74" aria-hidden="true">
            <GuariaBlossom cx={54} cy={40} scale={1.1} />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 96 74" aria-hidden="true">
            <SageLeaves x={10} y={14} rotate={8} />
            <TiedBow x={44} y={12} fill="#2C5E44" />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 94 76" aria-hidden="true">
            <GuariaBlossom cx={56} cy={42} scale={1.15} />
            <circle cx="24" cy="54" r="3.5" fill="#C58822" />
          </svg>
        </>
      )}
    </div>
  );
}

function CardMotif({ variant, spec }: ThemeArtProps) {
  return (
    <svg className="theme-card-motif" viewBox="0 0 72 64" aria-hidden="true">
      {variant === 1 ? (
        <SageLeaves x={16} y={18} rotate={-10} />
      ) : variant === 2 ? (
        <TiedBow x={18} y={14} fill={spec.ribbon} />
      ) : (
        <GuariaBlossom cx={42} cy={30} scale={1.05} />
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="7" r="3.4" fill={ink} />
      <circle cx="7" cy="11.5" r="3.4" fill={ink} />
      <circle cx="17" cy="11.5" r="3.4" fill={ink} />
      <circle cx="9.5" cy="16.5" r="3.4" fill={ink} />
      <circle cx="14.5" cy="16.5" r="3.4" fill={ink} />
    </svg>
  );
}

function HeaderBand({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 640 36" className="theme-header-band-svg" aria-hidden="true">
      <path d="M18 22 Q160 12 320 20 Q480 12 622 22" fill="none" stroke="#2C5E44" strokeWidth="2.2" strokeLinecap="round" />
      <GuariaBlossom cx={202} cy={18} petal="#B04276" lip="#8B2246" scale={0.78} />
      <SageLeaves x={236} y={4} rotate={-4} />
      <GuariaBlossom cx={320} cy={18} petal={variant === 1 ? "#A8578E" : "#C86D8E"} lip="#7B3455" scale={0.86} />
      <SageLeaves x={368} y={4} rotate={8} />
      <GuariaBlossom cx={438} cy={18} petal="#B04276" lip="#8B2246" scale={0.78} />
      {/* Desktop wings */}
      <GuariaBlossom cx={76} cy={18} petal={spec.detail} lip="#8B2246" scale={0.74} />
      <SageLeaves x={122} y={5} rotate={-8} />
      <SageLeaves x={482} y={5} rotate={8} />
      <GuariaBlossom cx={564} cy={18} petal={spec.detail} lip="#8B2246" scale={0.74} />
    </svg>
  );
}

function RevealObject({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 286 184" className="reveal-object-svg" aria-hidden="true">
      <GuariaBlossom cx={228} cy={132} petal="#B04276" lip="#8B2246" scale={1.25} />
      <SageLeaves x={188} y={136} rotate={-14} />
      <GuariaBlossom cx={54} cy={134} petal={variant === 2 ? "#7D9F86" : "#C86D8E"} lip={variant === 2 ? "#2C5E44" : "#8B2246"} scale={1.08} />
      <TiedBow x={20} y={18} fill={spec.ribbon} />
      <SageLeaves x={224} y={18} rotate={18} />
    </svg>
  );
}

function SecretOrnament({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 240 34" className="paper-secret-ornament-svg" aria-hidden="true">
      <path d="M18 17 Q54 10 82 18 M158 18 Q186 10 222 17" fill="none" stroke="#2C5E44" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="64" cy="14" rx="7" ry="3.2" transform="rotate(-22 64 14)" fill="#8DB596" stroke="#2C5E44" strokeWidth="1.2" />
      <ellipse cx="176" cy="14" rx="7" ry="3.2" transform="rotate(22 176 14)" fill="#8DB596" stroke="#2C5E44" strokeWidth="1.2" />
      <GuariaBlossom cx={120} cy={17} petal={variant === 1 ? "#A8578E" : "#B04276"} lip="#8B2246" scale={0.76} />
      <circle cx="94" cy="17" r="3" fill={spec.detail} />
      <circle cx="146" cy="17" r="3" fill={spec.detail} />
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <path d="M12 29 Q24 23 36 27 M34 26 Q46 21 54 25" stroke="#2C5E44" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="16" cy="24" rx="6" ry="3" transform="rotate(-24 16 24)" fill="#8DB596" stroke="#2C5E44" strokeWidth="1" />
      <ellipse cx="48" cy="23" rx="6" ry="3" transform="rotate(22 48 23)" fill="#8DB596" stroke="#2C5E44" strokeWidth="1" />
      {/* Hero Costa Rican Guaria Morada */}
      <GuariaBlossom cx={32} cy={18} petal="#B04276" lip="#8B2246" center="#F2C14E" scale={0.84} />
    </svg>
  );
}

export const DiaMadreArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  HeaderBand,
  RevealObject,
  SecretOrnament,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
