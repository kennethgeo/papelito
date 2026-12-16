import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function PaperFlower({ cx, cy, petal, center = "#F7D85B", scale = 1 }: { cx: number; cy: number; petal: string; center?: string; scale?: number }) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      <circle cx="0" cy="-7" r="5" fill={petal} stroke="#46245D" strokeWidth="1.2" />
      <circle cx="7" cy="-2" r="5" fill={petal} stroke="#46245D" strokeWidth="1.2" />
      <circle cx="4.5" cy="6" r="5" fill={petal} stroke="#46245D" strokeWidth="1.2" />
      <circle cx="-4.5" cy="6" r="5" fill={petal} stroke="#46245D" strokeWidth="1.2" />
      <circle cx="-7" cy="-2" r="5" fill={petal} stroke="#46245D" strokeWidth="1.2" />
      <circle cx="0" cy="0" r="3.8" fill={center} stroke="#46245D" strokeWidth="1.1" />
    </g>
  );
}

function PaperHeart({ x, y, scale = 1, fill, rotate = 0 }: { x: number; y: number; scale?: number; fill: string; rotate?: number }) {
  return (
    <path
      transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scale})`}
      d="M12 21 C12 21 2 14.4 2 8 C2 4.6 4.7 2 8 2 C10 2 11.4 3.1 12 4.7 C12.6 3.1 14 2 16 2 C19.3 2 22 4.6 22 8 C22 14.4 12 21 12 21 Z"
      fill={fill}
      stroke="#46245D"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  );
}

function CrossedMiniEnvelope({ x, y, rotate, flapColor }: { x: number; y: number; rotate: number; flapColor: string }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate})`}>
      <rect x="0" y="0" width="46" height="31" rx="4" fill="#FFFEFC" stroke="#46245D" strokeWidth="2" />
      <path d="M2 3 L23 18 L44 3" fill="none" stroke={flapColor} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="23" cy="18" r="4" fill={flapColor} />
    </g>
  );
}

function EnvelopeOverlay({ variant, spec }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <CrossedMiniEnvelope x={22} y={208} rotate={-14} flapColor={spec.ribbon} />
          <PaperHeart x={330} y={30} scale={1.15} fill={spec.ribbon} rotate={8} />
          <PaperHeart x={26} y={40} scale={0.85} fill={spec.detail} rotate={-10} />
          <PaperFlower cx={354} cy={246} petal={spec.detail} scale={1.15} />
          <circle cx="72" cy="36" r="4" fill="#E5A01D" />
          <rect x="330" y="198" width="8" height="8" rx="2" transform="rotate(24 330 198)" fill={spec.ribbonAlt} />
        </>
      )}
      {variant === 1 && (
        <>
          <CrossedMiniEnvelope x={316} y={26} rotate={11} flapColor={spec.ribbonAlt} />
          <CrossedMiniEnvelope x={20} y={220} rotate={-9} flapColor={spec.ribbon} />
          <circle cx="52" cy="56" r="18" fill="none" stroke={spec.ribbon} strokeWidth="2" strokeDasharray="4 3" />
          <PaperHeart x={42} y={46} scale={0.8} fill={spec.ribbon} />
          <circle cx="354" cy="242" r="5" fill={spec.detail} />
          <circle cx="340" cy="264" r="4" fill={spec.ribbonAlt} />
          <rect x="364" y="218" width="9" height="9" rx="2" transform="rotate(18 364 218)" fill="#E5A01D" />
        </>
      )}
      {variant === 2 && (
        <>
          <PaperFlower cx={44} cy={52} petal={spec.detail} scale={1.25} />
          <PaperFlower cx={352} cy={244} petal="#E5BDCF" scale={1.3} />
          <PaperHeart x={330} y={26} scale={1.05} fill={spec.ribbon} rotate={12} />
          <PaperHeart x={22} y={226} scale={0.9} fill={spec.detail} rotate={-15} />
          <path d="M294 42 Q314 26 324 44" fill="none" stroke={spec.ribbonAlt} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="76" cy="242" r="4.5" fill={spec.ribbonAlt} />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--amistad theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 110 68" aria-hidden="true">
            <PaperHeart x={10} y={10} scale={1.05} fill="#9C2B5E" rotate={-8} />
            <PaperHeart x={38} y={20} scale={0.75} fill="#D65D7A" rotate={10} />
            <circle cx="68" cy="16" r="3.5" fill="#703087" />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 110 76" aria-hidden="true">
            <CrossedMiniEnvelope x={14} y={22} rotate={-9} flapColor="#9C2B5E" />
            <PaperFlower cx={78} cy={46} petal="#D65D7A" scale={1.05} />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 50" preserveAspectRatio="none" aria-hidden="true">
            <circle cx="46" cy="24" r="14" fill="none" stroke="#703087" strokeWidth="1.8" strokeDasharray="3 3" />
            <PaperHeart x={38} y={16} scale={0.65} fill="#9C2B5E" />
            <circle cx="130" cy="18" r="3.5" fill="#D65D7A" />
            <circle cx="268" cy="16" r="3.5" fill="#E5A01D" />
            <CrossedMiniEnvelope x={332} y={8} rotate={8} flapColor="#703087" />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 88 64" aria-hidden="true">
            <PaperHeart x={14} y={22} scale={1} fill="#703087" rotate={-10} />
            <circle cx="50" cy="40" r="4" fill="#D65D7A" />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 104 78" aria-hidden="true">
            <PaperFlower cx={68} cy={28} petal="#E07A8D" scale={1.2} />
            <PaperHeart x={26} y={16} scale={0.85} fill="#A23B4B" rotate={8} />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 100 74" aria-hidden="true">
            <PaperFlower cx={34} cy={42} petal="#D65D7A" scale={1.1} />
            <circle cx="64" cy="30" r="4" fill="#E5A01D" />
            <circle cx="72" cy="48" r="3" fill="#703087" />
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
          <PaperHeart x={28} y={12} scale={1.05} fill={spec.ribbon} rotate={-6} />
          <PaperHeart x={12} y={32} scale={0.72} fill={spec.detail} rotate={10} />
        </>
      )}
      {variant === 1 && (
        <>
          <CrossedMiniEnvelope x={14} y={18} rotate={-8} flapColor={spec.ribbon} />
          <circle cx="56" cy="14" r="3.5" fill={spec.detail} />
        </>
      )}
      {variant === 2 && (
        <>
          <PaperFlower cx={42} cy={30} petal={spec.detail} scale={1.15} />
          <PaperHeart x={14} y={16} scale={0.68} fill={spec.ribbon} />
        </>
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M12 19.5 C12 19.5 4.5 14.3 4.5 9 C4.5 6.4 6.6 4.5 9 4.5 C10.4 4.5 11.4 5.3 12 6.6 C12.6 5.3 13.6 4.5 15 4.5 C17.4 4.5 19.5 6.4 19.5 9 C19.5 14.3 12 19.5 12 19.5 Z"
        fill={ink}
      />
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <rect x="9" y="8" width="46" height="24" rx="3" fill="#FFFEFC" stroke={spec.ribbon} strokeWidth="1.2" />
      <path d="M9 10 L32 22 L55 10" fill="none" stroke={spec.ribbon} strokeWidth="1.4" />
      <line x1="9" y1="21" x2="55" y2="21" stroke={spec.ribbonAlt} strokeWidth="4" />
      <circle cx="32" cy="21" r="5" fill={spec.seal} />
      <path d="M13 13 C13 11 16 11 16 13 C16 11 19 11 19 13 C19 15.5 16 17.5 16 17.5 C16 17.5 13 15.5 13 13 Z" fill={spec.detail} />
      <circle cx="50" cy="29" r="2.4" fill={spec.detail} />
    </svg>
  );
}

export const AmistadArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
