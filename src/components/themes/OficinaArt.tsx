import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function CoffeeMug({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <path d="M10 4 Q8 0 12 -3 M20 5 Q18 1 22 -2" fill="none" stroke="#7A3E12" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4" y="8" width="24" height="22" rx="4" fill="#FFFEFC" stroke="#46245D" strokeWidth="1.8" />
      <path d="M28 13 H33 C36 13 36 23 33 23 H28" fill="none" stroke="#46245D" strokeWidth="1.8" />
      <rect x="4" y="16" width="24" height="6" fill="#7A3E12" opacity="0.22" />
    </g>
  );
}

function StickyNote({ x, y, rotate = -8, fill = "#F7D85B" }: { x: number; y: number; rotate?: number; fill?: string }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate})`}>
      <rect x="0" y="0" width="32" height="30" rx="3" fill={fill} stroke="#46245D" strokeWidth="1.8" />
      <line x1="6" y1="10" x2="25" y2="10" stroke="#46245D" strokeWidth="2" strokeLinecap="round" />
      <line x1="6" y1="17" x2="20" y2="17" stroke="#1B4D5C" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

function PaperClip({ x, y, rotate = 18 }: { x: number; y: number; rotate?: number }) {
  return (
    <path
      transform={`translate(${x}, ${y}) rotate(${rotate})`}
      d="M8 24 V8 A5 5 0 0 1 18 8 V26 A3.2 3.2 0 0 1 11.6 26 V11"
      fill="none"
      stroke="#1B4D5C"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  );
}

function EnvelopeOverlay({ variant }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <CoffeeMug x={332} y={34} scale={1.15} />
          <StickyNote x={24} y={40} rotate={-10} />
          <PaperClip x={28} y={222} rotate={24} />
          <circle cx="348" cy="244" r="5" fill="#D69A1E" />
        </>
      )}
      {variant === 1 && (
        <>
          <StickyNote x={328} y={36} rotate={8} fill="#FFE8C2" />
          <PaperClip x={30} y={36} rotate={-18} />
          <CoffeeMug x={20} y={222} scale={1.15} />
          <circle cx="352" cy="242" r="5" fill="#1B4D5C" />
        </>
      )}
      {variant === 2 && (
        <>
          <CoffeeMug x={26} y={38} scale={1.1} />
          <PaperClip x={342} y={34} rotate={22} />
          <StickyNote x={326} y={222} rotate={-6} fill="#DDECEF" />
          <circle cx="48" cy="242" r="5" fill="#7A3E12" />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--oficina theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 88 78" aria-hidden="true">
            <CoffeeMug x={32} y={22} scale={1.05} />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 88 72" aria-hidden="true">
            <StickyNote x={14} y={22} rotate={-8} />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 88 72" aria-hidden="true">
            <PaperClip x={20} y={14} rotate={20} />
            <StickyNote x={36} y={18} rotate={7} fill="#FFE8C2" />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 88 76" aria-hidden="true">
            <CoffeeMug x={28} y={24} scale={1.05} />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 48" preserveAspectRatio="none" aria-hidden="true">
            <PaperClip x={28} y={8} rotate={18} />
            <line x1="70" y1="20" x2="310" y2="20" stroke="#7BA4AF" strokeWidth="1.6" strokeDasharray="6 6" />
            <CoffeeMug x={342} y={10} scale={0.8} />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 84 68" aria-hidden="true">
            <StickyNote x={16} y={18} rotate={-6} fill="#DDECEF" />
          </svg>
        </>
      )}
    </div>
  );
}

function CardMotif({ variant }: ThemeArtProps) {
  return (
    <svg className="theme-card-motif" viewBox="0 0 72 64" aria-hidden="true">
      {variant === 1 ? (
        <StickyNote x={22} y={14} rotate={6} fill="#FFE8C2" />
      ) : variant === 2 ? (
        <PaperClip x={30} y={14} rotate={20} />
      ) : (
        <CoffeeMug x={20} y={18} scale={0.95} />
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="6" y="8" width="10" height="10" rx="2" fill={ink} />
      <path d="M16 10 H18.5 C20 10 20 15 18.5 15 H16" fill="none" stroke={ink} strokeWidth="2" />
      <path d="M9 5.5 Q10 4 11 5.5 M13 5.5 Q14 4 15 5.5" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function HeaderBand({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 640 36" className="theme-header-band-svg" aria-hidden="true">
      <line x1="20" y1="20" x2="620" y2="20" stroke="#1B4D5C" strokeWidth="1.8" strokeDasharray="4 6" opacity="0.5" />
      <g transform="translate(194, 4) scale(0.95)"><StickyNote x={0} y={0} rotate={-6} fill="#F7D85B" /></g>
      <g transform="translate(248, 4)"><PaperClip x={0} y={0} rotate={18} /></g>
      <g transform="translate(300, 4) scale(0.95)"><CoffeeMug x={0} y={1} /></g>
      <g transform="translate(362, 4)"><PaperClip x={0} y={0} rotate={-16} /></g>
      <g transform="translate(406, 4) scale(0.95)"><StickyNote x={0} y={0} rotate={5} fill={variant === 1 ? "#DDECEF" : "#FFE8C2"} /></g>
      {/* Desktop wings */}
      <g transform="translate(64, 4) scale(0.9)"><CoffeeMug x={0} y={1} /></g>
      <g transform="translate(132, 4) scale(0.9)"><StickyNote x={0} y={0} rotate={6} fill="#FFE8C2" /></g>
      <g transform="translate(476, 4) scale(0.9)"><StickyNote x={0} y={0} rotate={-5} fill="#F7D85B" /></g>
      <g transform="translate(536, 4) scale(0.9)"><CoffeeMug x={0} y={1} /></g>
    </svg>
  );
}

function RevealObject({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 286 184" className="reveal-object-svg" aria-hidden="true">
      <g transform="translate(210, 114) scale(1.12)"><CoffeeMug x={0} y={0} /></g>
      <StickyNote x={34} y={122} rotate={-7} fill={variant === 2 ? "#DDECEF" : "#F7D85B"} />
      <PaperClip x={228} y={22} rotate={20} />
      <StickyNote x={24} y={20} rotate={6} fill="#FFE8C2" />
    </svg>
  );
}

function SecretOrnament({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 240 34" className="paper-secret-ornament-svg" aria-hidden="true">
      <line x1="18" y1="17" x2="72" y2="17" stroke="#1B4D5C" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />
      <line x1="168" y1="17" x2="222" y2="17" stroke="#1B4D5C" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />
      <PaperClip x={78} y={3} rotate={18} />
      {variant === 1 ? (
        <StickyNote x={105} y={3} rotate={-4} fill="#F7D85B" />
      ) : (
        <g transform="translate(103, 3) scale(0.92)"><CoffeeMug x={0} y={1} /></g>
      )}
      <PaperClip x={144} y={3} rotate={-16} />
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      {/* Steaming coffee mug + yellow sticky note */}
      <g transform="translate(8, 8) scale(0.84)"><CoffeeMug x={0} y={0} /></g>
      <g transform="translate(38, 9) rotate(6) scale(0.54)"><StickyNote x={0} y={0} rotate={0} fill="#F7D85B" /></g>
    </svg>
  );
}

export const OficinaArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  HeaderBand,
  RevealObject,
  SecretOrnament,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
