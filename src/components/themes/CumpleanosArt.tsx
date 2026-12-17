import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function BuntingArch() {
  return (
    <g>
      <path d="M18 22 Q200 54 382 22" fill="none" stroke="#46245D" strokeWidth="2" />
      <polygon points="44,27 64,30 51,48" fill="#B83C1C" stroke="#46245D" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="88,33 108,35 96,54" fill="#E5A01D" stroke="#46245D" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="134,37 154,39 143,57" fill="#205B7A" stroke="#46245D" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="244,39 264,37 255,57" fill="#E5A01D" stroke="#46245D" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="290,35 310,33 302,54" fill="#B83C1C" stroke="#46245D" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="336,30 356,27 349,48" fill="#205B7A" stroke="#46245D" strokeWidth="1.4" strokeLinejoin="round" />
    </g>
  );
}

function LitCandle({ x, y, bodyFill, scale = 1 }: { x: number; y: number; bodyFill: string; scale?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <path d="M8 2 C12 7 12 12 8 15 C4 12 4 7 8 2 Z" fill="#F7D85B" stroke="#46245D" strokeWidth="1.4" />
      <line x1="8" y1="15" x2="8" y2="20" stroke="#46245D" strokeWidth="1.6" />
      <rect x="3" y="20" width="10" height="24" rx="2.5" fill={bodyFill} stroke="#46245D" strokeWidth="1.8" />
      <path d="M3 28 L13 24 M3 36 L13 32" stroke="#FFFEFC" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

function FestiveBalloon({ cx, cy, fill, tilt = 0 }: { cx: number; cy: number; fill: string; tilt?: number }) {
  return (
    <g transform={`translate(${cx}, ${cy}) rotate(${tilt})`}>
      <ellipse cx="0" cy="0" rx="14" ry="18" fill={fill} stroke="#46245D" strokeWidth="2" />
      <path d="M-5 -8 Q-2 -12 3 -10" fill="none" stroke="#FFFEFC" strokeWidth="2" strokeLinecap="round" />
      <polygon points="-3,18 3,18 0,22" fill={fill} stroke="#46245D" strokeWidth="1.2" />
      <path d="M0 22 Q-5 32 3 42 Q8 50 1 58" fill="none" stroke="#46245D" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

function BirthdayCake({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect x="0" y="22" width="46" height="26" rx="4" fill="#F7D85B" stroke="#46245D" strokeWidth="2" />
      <path d="M0 22 C7 31 11 31 16 22 C21 31 25 31 30 22 C36 31 40 31 46 22" fill="#FFFEFC" stroke="#46245D" strokeWidth="2" strokeLinejoin="round" />
      <line x1="23" y1="22" x2="23" y2="10" stroke="#46245D" strokeWidth="2" />
      <path d="M23 0 C28 5 28 10 23 12 C18 10 18 5 23 0 Z" fill="#B83C1C" stroke="#46245D" strokeWidth="1.5" />
    </g>
  );
}

function EnvelopeOverlay({ variant, spec }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <BuntingArch />
          <BirthdayCake x={332} y={42} />
          <LitCandle x={24} y={222} bodyFill={spec.ribbon} scale={1.1} />
          <circle cx="348" cy="248" r="4.5" fill={spec.detail} />
          <rect x="48" y="216" width="8" height="8" rx="1.5" transform="rotate(20 48 216)" fill="#205B7A" />
        </>
      )}
      {variant === 1 && (
        <>
          <FestiveBalloon cx={42} cy={52} fill={spec.ribbon} tilt={-10} />
          <FestiveBalloon cx={354} cy={58} fill="#E5A01D" tilt={12} />
          <path d="M32 246 Q56 230 48 262" fill="none" stroke={spec.ribbonAlt} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M334 252 Q364 236 374 268" fill="none" stroke={spec.ribbon} strokeWidth="2.8" strokeLinecap="round" />
          <rect x="328" y="214" width="9" height="9" rx="2" transform="rotate(28 328 214)" fill="#205B7A" />
          <circle cx="74" cy="246" r="4.5" fill="#E5A01D" />
        </>
      )}
      {variant === 2 && (
        <>
          <LitCandle x={22} y={34} bodyFill={spec.ribbon} scale={1.05} />
          <LitCandle x={46} y={46} bodyFill="#E5A01D" scale={0.95} />
          <FestiveBalloon cx={350} cy={54} fill="#205B7A" tilt={8} />
          <BirthdayCake x={328} y={224} />
          <circle cx="38" cy="240" r="5" fill="#B83C1C" />
          <circle cx="66" cy="252" r="4" fill="#E5A01D" />
          <rect x="316" y="42" width="8" height="8" rx="1.5" transform="rotate(-18 316 42)" fill="#B83C1C" />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--cumpleanos theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 58" preserveAspectRatio="none" aria-hidden="true">
            <BuntingArch />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 84 68" aria-hidden="true">
            <BirthdayCake x={20} y={14} />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 86 78" aria-hidden="true">
            <FestiveBalloon cx={30} cy={26} fill="#B83C1C" tilt={-8} />
            <circle cx="62" cy="22" r="4" fill="#E5A01D" />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 92 78" aria-hidden="true">
            <FestiveBalloon cx={58} cy={28} fill="#E5A01D" tilt={10} />
            <rect x="20" y="42" width="9" height="9" rx="2" transform="rotate(24 20 42)" fill="#9E5306" />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 96 78" aria-hidden="true">
            <LitCandle x={48} y={14} bodyFill="#205B7A" />
            <LitCandle x={68} y={20} bodyFill="#B83C1C" scale={0.9} />
            <circle cx="24" cy="26" r="4" fill="#E5A01D" />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 90 70" aria-hidden="true">
            <circle cx="26" cy="36" r="5" fill="#B83C1C" />
            <circle cx="48" cy="48" r="4" fill="#E5A01D" />
            <rect x="60" y="28" width="9" height="9" rx="2" transform="rotate(20 60 28)" fill="#205B7A" />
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
        <g>
          <path d="M6 14 Q36 28 66 12" fill="none" stroke="#46245D" strokeWidth="1.8" />
          <polygon points="14,17 26,20 19,32" fill="#B83C1C" />
          <polygon points="32,21 44,21 38,34" fill="#E5A01D" />
          <polygon points="50,18 62,15 57,28" fill="#9E5306" />
        </g>
      )}
      {variant === 1 && (
        <>
          <LitCandle x={36} y={10} bodyFill={spec.ribbon} />
          <circle cx="18" cy="36" r="4" fill="#E5A01D" />
        </>
      )}
      {variant === 2 && (
        <>
          <FestiveBalloon cx={42} cy={24} fill={spec.ribbon} tilt={8} />
          <circle cx="18" cy="22" r="3.5" fill="#E5A01D" />
        </>
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 3 C15.5 7 15.5 11 12 13 C8.5 11 8.5 7 12 3 Z" fill={ink} />
      <rect x="9" y="14" width="6" height="7" rx="1.5" fill={ink} />
    </svg>
  );
}

function HeaderBand({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 640 36" className="theme-header-band-svg" aria-hidden="true">
      <path d="M14 6 Q170 16 320 7 Q470 16 626 6" fill="none" stroke="#46245D" strokeWidth="1.8" />
      {/* Bold 28-32px pennants + candle + cake accents centered inside 320/390px view */}
      <polygon points="188,9 212,11 200,33" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="228,11 252,12 240,34" fill="#F7D85B" stroke="#46245D" strokeWidth="1.5" strokeLinejoin="round" />
      {variant === 1 ? (
        <ellipse cx="276" cy="18" rx="9" ry="12" fill="#205B7A" stroke="#46245D" strokeWidth="1.5" />
      ) : (
        <polygon points="268,12 292,12 280,34" fill={spec.ribbonAlt} stroke="#46245D" strokeWidth="1.5" strokeLinejoin="round" />
      )}
      <g transform="translate(310, 1) scale(0.75)"><LitCandle x={0} y={0} bodyFill={spec.ribbon} /></g>
      <polygon points="348,12 372,12 360,34" fill="#F7D85B" stroke="#46245D" strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="388,12 412,11 400,34" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="428,11 452,9 440,33" fill={spec.ribbonAlt} stroke="#46245D" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Desktop wings */}
      <polygon points="46,7 70,9 58,31" fill="#F7D85B" stroke="#46245D" strokeWidth="1.5" />
      <polygon points="94,9 118,11 106,33" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.5" />
      <circle cx="154" cy="20" r="5" fill={spec.ribbonAlt} stroke="#46245D" strokeWidth="1.2" />
      <circle cx="486" cy="20" r="5" fill="#205B7A" stroke="#46245D" strokeWidth="1.2" />
      <polygon points="522,11 546,9 534,33" fill="#F7D85B" stroke="#46245D" strokeWidth="1.5" />
      <polygon points="570,9 594,7 582,31" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.5" />
    </svg>
  );
}

function RevealObject({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 286 184" className="reveal-object-svg" aria-hidden="true">
      {/* Mini bunting on top corners */}
      <polygon points="14,12 34,15 22,33" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.3" />
      <polygon points="42,16 62,19 50,37" fill="#F7D85B" stroke="#46245D" strokeWidth="1.3" />
      <polygon points="224,19 244,16 236,37" fill="#F7D85B" stroke="#46245D" strokeWidth="1.3" />
      <polygon points="252,15 272,12 264,33" fill={spec.ribbonAlt} stroke="#46245D" strokeWidth="1.3" />
      {/* Hero Birthday Cake integrated lower right */}
      <g transform="translate(212, 114) scale(1.05)"><BirthdayCake x={0} y={0} /></g>
      {variant === 1 ? (
        <FestiveBalloon cx={46} cy={132} fill={spec.ribbon} tilt={-8} />
      ) : (
        <LitCandle x={34} y={120} bodyFill={spec.ribbonAlt} scale={1} />
      )}
      <circle cx="88" cy="146" r="4" fill="#F7D85B" stroke="#46245D" strokeWidth="1.1" />
    </svg>
  );
}

function SecretOrnament({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 240 34" className="paper-secret-ornament-svg" aria-hidden="true">
      <line x1="16" y1="16" x2="72" y2="16" stroke={spec.ribbon} strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
      <line x1="168" y1="16" x2="224" y2="16" stroke={spec.ribbon} strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
      <polygon points="82,9 96,9 89,24" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.2" />
      <g transform="translate(110, 4) scale(0.56)"><BirthdayCake x={-6} y={0} /></g>
      <polygon points="144,9 158,9 151,24" fill="#F7D85B" stroke="#46245D" strokeWidth="1.2" />
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      {/* Mini colorful bunting along top + birthday cake hero object */}
      <polygon points="8,4 16,4 12,12" fill={spec.ribbon} stroke="#46245D" strokeWidth="0.9" />
      <polygon points="20,4 28,4 24,12" fill="#F7D85B" stroke="#46245D" strokeWidth="0.9" />
      <polygon points="36,4 44,4 40,12" fill={spec.ribbonAlt} stroke="#46245D" strokeWidth="0.9" />
      <polygon points="48,4 56,4 52,12" fill="#F7D85B" stroke="#46245D" strokeWidth="0.9" />
      <g transform="translate(18, 9) scale(0.58)">
        <rect x="0" y="22" width="46" height="24" rx="4" fill="#F7D85B" stroke="#46245D" strokeWidth="2.4" />
        <path d="M0 22 C7 31 11 31 16 22 C21 31 25 31 30 22 C36 31 40 31 46 22" fill="#FFFEFC" stroke="#46245D" strokeWidth="2.2" />
        <line x1="23" y1="22" x2="23" y2="10" stroke="#46245D" strokeWidth="2.6" />
        <path d="M23 0 C28 5 28 10 23 12 C18 10 18 5 23 0 Z" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

export const CumpleanosArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  HeaderBand,
  RevealObject,
  SecretOrnament,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
