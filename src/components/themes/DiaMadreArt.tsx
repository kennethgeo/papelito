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

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <rect x="9" y="8" width="46" height="24" rx="3" fill="#FFFEFC" stroke={spec.ribbon} strokeWidth="1.2" />
      <line x1="9" y1="21" x2="55" y2="21" stroke={spec.ribbon} strokeWidth="4" />
      <circle cx="32" cy="21" r="5" fill={spec.seal} />
      <circle cx="14" cy="12" r="2.2" fill="#B04276" />
      <circle cx="17" cy="14" r="2.2" fill="#2C5E44" />
      <circle cx="50" cy="28" r="2.4" fill={spec.detail} />
    </svg>
  );
}

export const DiaMadreArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
