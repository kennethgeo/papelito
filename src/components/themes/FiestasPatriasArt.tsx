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

function HeaderBand({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 640 36" className="theme-header-band-svg" aria-hidden="true">
      <path d="M14 8 Q170 18 320 9 Q470 18 626 8" fill="none" stroke="#143B7B" strokeWidth="2" />
      <g transform="translate(194, 4) scale(0.78)"><FarolTipico x={0} y={0} /></g>
      <polygon points="236,10 258,12 246,32" fill="#143B7B" stroke="#46245D" strokeWidth="1.4" />
      <polygon points="266,12 288,12 277,32" fill="#FFFEFC" stroke="#46245D" strokeWidth="1.4" />
      {variant !== 1 ? (
        <RosetaCarreta cx={320} cy={19} r={14} />
      ) : (
        <g transform="translate(304, 4) scale(0.8)"><FarolTipico x={0} y={0} /></g>
      )}
      <polygon points="352,12 374,12 363,32" fill="#9E1B28" stroke="#46245D" strokeWidth="1.4" />
      <polygon points="382,12 404,10 394,32" fill="#143B7B" stroke="#46245D" strokeWidth="1.4" />
      <g transform="translate(418, 4) scale(0.78)"><FarolTipico x={0} y={0} /></g>
      {/* Desktop wings */}
      <RosetaCarreta cx={78} cy={19} r={13} />
      <polygon points="122,9 144,11 133,31" fill="#9E1B28" stroke="#46245D" strokeWidth="1.4" />
      <polygon points="496,11 518,9 507,31" fill="#143B7B" stroke="#46245D" strokeWidth="1.4" />
      <RosetaCarreta cx={562} cy={19} r={13} />
    </svg>
  );
}

function RevealObject({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 286 184" className="reveal-object-svg" aria-hidden="true">
      <g transform="translate(216, 114) scale(1.15)"><FarolTipico x={0} y={0} /></g>
      <RosetaCarreta cx={56} cy={136} r={21} />
      {variant === 1 ? (
        <>
          <polygon points="20,16 42,20 29,38" fill="#143B7B" stroke="#46245D" strokeWidth="1.2" />
          <polygon points="244,20 266,16 257,38" fill="#9E1B28" stroke="#46245D" strokeWidth="1.2" />
        </>
      ) : (
        <>
          <circle cx="34" cy="30" r="5" fill="#143B7B" stroke="#46245D" strokeWidth="1.2" />
          <circle cx="252" cy="30" r="5" fill="#9E1B28" stroke="#46245D" strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
}

function SecretOrnament({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 240 34" className="paper-secret-ornament-svg" aria-hidden="true">
      <line x1="16" y1="15" x2="72" y2="15" stroke="#143B7B" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="16" y1="20" x2="72" y2="20" stroke="#9E1B28" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="168" y1="15" x2="224" y2="15" stroke="#143B7B" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="168" y1="20" x2="224" y2="20" stroke="#9E1B28" strokeWidth="2.5" strokeLinecap="round" />
      {variant === 1 ? (
        <g transform="translate(106, 2) scale(0.75)"><FarolTipico x={0} y={0} /></g>
      ) : (
        <RosetaCarreta cx={120} cy={17} r={14} />
      )}
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <rect x="2" y="4" width="60" height="4" fill="#143B7B" />
      <rect x="2" y="8" width="60" height="3" fill="#FFFEFC" />
      <rect x="2" y="11" width="60" height="4" fill="#9E1B28" />
      {/* Hero glowing Costa Rican farol + carreta wheel rosette */}
      <g transform="translate(11, 13) scale(0.62)"><FarolTipico x={0} y={0} /></g>
      <RosetaCarreta cx={44} cy={25} r={9.5} />
    </svg>
  );
}

export const FiestasPatriasArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  HeaderBand,
  RevealObject,
  SecretOrnament,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
