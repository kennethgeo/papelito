import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function FarolTipico({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <path d="M12 0 Q18 -6 24 0" fill="none" stroke="#46245D" strokeWidth="1.8" />
      <polygon points="8,10 28,10 24,4 12,4" fill="#9E1B28" stroke="#46245D" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="8,10 28,10 31,32 5,32" fill="#FFF2BA" stroke="#46245D" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="9" y="18" width="18" height="5" fill="#143B7B" opacity="0.82" />
      <rect x="14" y="16" width="8" height="9" rx="4" fill="#E5A01D" />
      <polygon points="5,32 31,32 26,38 10,38" fill="#143B7B" stroke="#46245D" strokeWidth="1.6" strokeLinejoin="round" />
    </g>
  );
}

function RosetaCarreta({ cx, cy, r = 18 }: { cx: number; cy: number; r?: number }) {
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <circle cx="0" cy="0" r={r} fill="#FFFEFC" stroke="#46245D" strokeWidth="1.8" />
      <circle cx="0" cy="0" r={r * 0.72} fill="#143B7B" />
      <polygon points={`0,-${r * 0.65} 4,-4 ${r * 0.65},0 4,4 0,${r * 0.65} -4,4 -${r * 0.65},0 -4,-4`} fill="#F2C14E" />
      <circle cx="0" cy="0" r={r * 0.24} fill="#9E1B28" />
    </g>
  );
}

function BanderinesPatrios() {
  return (
    <g>
      <path d="M18 18 Q200 48 382 18" fill="none" stroke="#46245D" strokeWidth="1.8" />
      <polygon points="44,23 64,26 52,44" fill="#143B7B" stroke="#46245D" strokeWidth="1.3" />
      <polygon points="88,29 108,32 97,49" fill="#FFFEFC" stroke="#46245D" strokeWidth="1.3" />
      <polygon points="134,34 154,36 143,53" fill="#9E1B28" stroke="#46245D" strokeWidth="1.3" />
      <polygon points="246,36 266,34 256,53" fill="#9E1B28" stroke="#46245D" strokeWidth="1.3" />
      <polygon points="292,32 312,29 302,49" fill="#FFFEFC" stroke="#46245D" strokeWidth="1.3" />
      <polygon points="336,26 356,23 348,44" fill="#143B7B" stroke="#46245D" strokeWidth="1.3" />
    </g>
  );
}

function EnvelopeOverlay({ variant }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <FarolTipico x={24} y={32} scale={1.1} />
          <RosetaCarreta cx={348} cy={52} r={20} />
          <RosetaCarreta cx={42} cy={246} r={16} />
          <FarolTipico x={332} y={224} scale={1.05} />
        </>
      )}
      {variant === 1 && (
        <>
          <BanderinesPatrios />
          <FarolTipico x={24} y={224} scale={1.1} />
          <RosetaCarreta cx={350} cy={244} r={20} />
        </>
      )}
      {variant === 2 && (
        <>
          <RosetaCarreta cx={44} cy={50} r={19} />
          <FarolTipico x={332} y={30} scale={1.1} />
          <path d="M22 254 L76 232 M324 254 L378 232" stroke="#B87A14" strokeWidth="3" strokeLinecap="round" />
          <circle cx="52" cy="224" r="5" fill="#143B7B" />
          <circle cx="348" cy="224" r="5" fill="#9E1B28" />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--fiestas_patrias theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 92 84" aria-hidden="true">
            <RosetaCarreta cx={58} cy={34} r={20} />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 88 80" aria-hidden="true">
            <FarolTipico x={14} y={22} scale={1.1} />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 54" preserveAspectRatio="none" aria-hidden="true">
            <BanderinesPatrios />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 84 74" aria-hidden="true">
            <FarolTipico x={30} y={18} scale={1.05} />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 86 78" aria-hidden="true">
            <FarolTipico x={16} y={14} scale={1.1} />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 86 74" aria-hidden="true">
            <RosetaCarreta cx={52} cy={40} r={19} />
          </svg>
        </>
      )}
    </div>
  );
}

function CardMotif({ variant }: ThemeArtProps) {
  return (
    <svg className="theme-card-motif" viewBox="0 0 72 64" aria-hidden="true">
      {variant === 0 ? (
        <RosetaCarreta cx={42} cy={30} r={18} />
      ) : variant === 1 ? (
        <FarolTipico x={24} y={12} scale={0.95} />
      ) : (
        <g>
          <polygon points="10,16 26,18 17,34" fill="#143B7B" />
          <polygon points="28,19 44,19 36,35" fill="#FFFEFC" stroke="#46245D" strokeWidth="1" />
          <polygon points="46,18 62,16 55,34" fill="#9E1B28" />
        </g>
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke={ink} strokeWidth="2" />
      <polygon points="12,5 14,10 19,12 14,14 12,19 10,14 5,12 10,10" fill={ink} />
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <rect x="4" y="4" width="56" height="5" rx="2" fill="#143B7B" />
      <rect x="9" y="11" width="46" height="22" rx="3" fill="#FFFEFC" stroke={spec.ribbonAlt} strokeWidth="1.2" />
      <line x1="9" y1="22" x2="55" y2="22" stroke="#9E1B28" strokeWidth="4" />
      <circle cx="32" cy="22" r="5" fill={spec.seal} />
      <circle cx="15" cy="15" r="2.5" fill="#B87A14" />
    </svg>
  );
}

export const FiestasPatriasArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
