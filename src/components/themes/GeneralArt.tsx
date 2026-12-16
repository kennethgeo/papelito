import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function Sparkle({ x, y, size = 14, color = "#7043A2" }: { x: number; y: number; size?: number; color?: string }) {
  const half = size / 2;
  return (
    <path
      transform={`translate(${x}, ${y})`}
      d={`M${half} 0 V${size} M0 ${half} H${size}`}
      stroke={color}
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  );
}

function FoldedSlip({ x, y, rotate, fill, accent }: { x: number; y: number; rotate: number; fill: string; accent: string }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate})`}>
      <rect x="0" y="0" width="38" height="28" rx="3" fill={fill} stroke="#46245D" strokeWidth="1.8" />
      <line x1="7" y1="10" x2="31" y2="10" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="7" y1="17" x2="24" y2="17" stroke="#B8A4C7" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function EnvelopeOverlay({ variant, spec }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <Sparkle x={332} y={24} size={22} color={spec.ribbon} />
          <Sparkle x={30} y={178} size={18} color={spec.ribbonAlt} />
          <path d="M55 45 L66 58 M34 68 L51 71 M358 262 L372 269" stroke={spec.ribbon} strokeWidth="2.8" strokeLinecap="round" />
          <FoldedSlip x={20} y={226} rotate={-12} fill="#FFFEFC" accent={spec.ribbon} />
        </>
      )}
      {variant === 1 && (
        <>
          <FoldedSlip x={324} y={26} rotate={10} fill="#FFFEFC" accent={spec.detail} />
          <FoldedSlip x={22} y={214} rotate={-8} fill={spec.paperAlt} accent={spec.ribbon} />
          <Sparkle x={38} y={36} size={18} color={spec.detail} />
          <Sparkle x={344} y={232} size={20} color={spec.ribbon} />
        </>
      )}
      {variant === 2 && (
        <>
          <circle cx="348" cy="48" r="16" fill="#E6F0DF" stroke="#46245D" strokeWidth="2" />
          <Sparkle x={341} y={41} size={14} color="#46245D" />
          <FoldedSlip x={20} y={42} rotate={-10} fill="#FFFEFC" accent="#46245D" />
          <Sparkle x={34} y={232} size={18} color={spec.ribbonAlt} />
          <path d="M336 250 L368 238 M344 264 L366 256" stroke={spec.detail} strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--general theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 80 60" aria-hidden="true">
            <Sparkle x={14} y={12} size={16} color="#7043A2" />
            <circle cx="48" cy="18" r="3" fill="#E6B830" />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 88 64" aria-hidden="true">
            <FoldedSlip x={26} y={18} rotate={-8} fill="#FFFEFC" accent="#5A317A" />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 44" preserveAspectRatio="none" aria-hidden="true">
            <Sparkle x={32} y={12} size={14} color="#7043A2" />
            <line x1="80" y1="18" x2="140" y2="18" stroke="#D8C8EC" strokeWidth="2" strokeDasharray="5 5" />
            <circle cx="332" cy="20" r="4" fill="#C5A059" />
            <Sparkle x={356} y={10} size={16} color="#46245D" />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 80 56" aria-hidden="true">
            <FoldedSlip x={14} y={14} rotate={6} fill="#EDE5F5" accent="#46245D" />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 88 64" aria-hidden="true">
            <circle cx="56" cy="28" r="14" fill="#E6F0DF" stroke="#46245D" strokeWidth="1.6" />
            <Sparkle x={50} y={22} size={12} color="#46245D" />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 84 60" aria-hidden="true">
            <Sparkle x={18} y={26} size={16} color="#5A317A" />
            <circle cx="48" cy="36" r="3.5" fill="#E6B830" />
          </svg>
        </>
      )}
    </div>
  );
}

function CardMotif({ variant, spec }: ThemeArtProps) {
  return (
    <svg className="theme-card-motif" viewBox="0 0 72 64" aria-hidden="true">
      {variant === 0 && (
        <>
          <FoldedSlip x={20} y={14} rotate={-8} fill="#FFFEFC" accent={spec.ribbon} />
          <Sparkle x={10} y={40} size={12} color={spec.detail} />
        </>
      )}
      {variant === 1 && (
        <>
          <Sparkle x={36} y={14} size={16} color={spec.ribbon} />
          <circle cx="24" cy="40" r="4" fill={spec.detail} />
        </>
      )}
      {variant === 2 && (
        <>
          <circle cx="42" cy="28" r="13" fill="#E6F0DF" stroke="#46245D" strokeWidth="1.6" />
          <Sparkle x={37} y={23} size={10} color="#46245D" />
        </>
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M5 10 C8 6.5 10.5 6.5 12 10 C13.5 6.5 16 6.5 19 10" stroke={ink} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M9 15.5 H15" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <rect x="9" y="8" width="46" height="24" rx="3" fill="#F7D85B" stroke="#46245D" strokeWidth="1.2" />
      <path d="M9 10 L32 23 L55 10" fill="#FFE78C" stroke="#46245D" strokeWidth="1.2" />
      <line x1="9" y1="22" x2="55" y2="22" stroke={spec.ribbon} strokeWidth="4" />
      <circle cx="32" cy="22" r="5" fill={spec.seal} />
    </svg>
  );
}

export const GeneralArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
