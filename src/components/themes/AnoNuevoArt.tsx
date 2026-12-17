import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function MidnightClock({ cx, cy, r = 18 }: { cx: number; cy: number; r?: number }) {
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <circle cx="0" cy="0" r={r} fill="#FFFEFC" stroke="#232B66" strokeWidth="2.2" />
      <circle cx="0" cy="0" r={r - 3.5} fill="none" stroke="#D99D1E" strokeWidth="1.4" strokeDasharray="3 3" />
      <line x1="0" y1="0" x2="0" y2={-(r * 0.55)} stroke="#232B66" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="0" y1="0" x2={r * 0.36} y2={-(r * 0.2)} stroke="#704C04" strokeWidth="2" strokeLinecap="round" />
      <circle cx="0" cy="0" r="2.4" fill="#232B66" />
    </g>
  );
}

function ToastFlute({ x, y, tilt = 0 }: { x: number; y: number; tilt?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${tilt})`}>
      <polygon points="0,0 14,0 10,18 4,18" fill="#F4E9CC" stroke="#232B66" strokeWidth="1.6" strokeLinejoin="round" />
      <line x1="7" y1="18" x2="7" y2="30" stroke="#232B66" strokeWidth="1.8" />
      <line x1="2" y1="30" x2="12" y2="30" stroke="#232B66" strokeWidth="2" strokeLinecap="round" />
      <circle cx="6" cy="-5" r="2.2" fill="#D99D1E" />
      <circle cx="11" cy="-9" r="1.8" fill="#5B2B78" />
    </g>
  );
}

function BurstStar({ cx, cy, r = 14, color = "#D99D1E" }: { cx: number; cy: number; r?: number; color?: string }) {
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <line x1="0" y1={-r} x2="0" y2={r} stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      <line x1={-r} y1="0" x2={r} y2="0" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      <line x1={-(r * 0.7)} y1={-(r * 0.7)} x2={r * 0.7} y2={r * 0.7} stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <line x1={-(r * 0.7)} y1={r * 0.7} x2={r * 0.7} y2={-(r * 0.7)} stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="0" cy="0" r="3" fill="#232B66" />
    </g>
  );
}

function EnvelopeOverlay({ variant }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <MidnightClock cx={346} cy={52} r={20} />
          <BurstStar cx={44} cy={50} r={16} />
          <ToastFlute x={26} y={224} tilt={12} />
          <ToastFlute x={46} y={226} tilt={-14} />
          <BurstStar cx={348} cy={246} r={14} color="#5B2B78" />
        </>
      )}
      {variant === 1 && (
        <>
          <BurstStar cx={46} cy={46} r={18} color="#232B66" />
          <BurstStar cx={198} cy={28} r={14} color="#D99D1E" />
          <BurstStar cx={350} cy={48} r={18} color="#5B2B78" />
          <MidnightClock cx={48} cy={244} r={18} />
          <ToastFlute x={338} y={226} tilt={-10} />
        </>
      )}
      {variant === 2 && (
        <>
          <ToastFlute x={28} y={36} tilt={10} />
          <ToastFlute x={48} y={38} tilt={-12} />
          <BurstStar cx={346} cy={52} r={18} />
          <MidnightClock cx={346} cy={242} r={19} />
          <BurstStar cx={44} cy={242} r={15} color="#704C04" />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--ano_nuevo theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 90 80" aria-hidden="true">
            <MidnightClock cx={54} cy={34} r={19} />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 88 76" aria-hidden="true">
            <BurstStar cx={28} cy={42} r={14} />
            <ToastFlute x={48} y={28} tilt={-8} />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 48" preserveAspectRatio="none" aria-hidden="true">
            <BurstStar cx={44} cy={22} r={12} color="#232B66" />
            <BurstStar cx={200} cy={18} r={11} color="#D99D1E" />
            <BurstStar cx={356} cy={22} r={12} color="#5B2B78" />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 84 74" aria-hidden="true">
            <MidnightClock cx={48} cy={38} r={17} />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 84 72" aria-hidden="true">
            <ToastFlute x={16} y={14} tilt={10} />
            <ToastFlute x={34} y={16} tilt={-10} />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 86 72" aria-hidden="true">
            <BurstStar cx={50} cy={38} r={15} />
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
        <BurstStar cx={40} cy={30} r={16} color="#D99D1E" />
      ) : variant === 2 ? (
        <g>
          <ToastFlute x={22} y={14} tilt={10} />
          <ToastFlute x={40} y={16} tilt={-10} />
        </g>
      ) : (
        <MidnightClock cx={40} cy={30} r={16} />
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <polygon points="12,2 14,9 21,7 15,12 21,17 14,15 12,22 10,15 3,17 9,12 3,7 10,9" fill={ink} />
    </svg>
  );
}

function HeaderBand({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 640 36" className="theme-header-band-svg" aria-hidden="true">
      <line x1="20" y1="18" x2="620" y2="18" stroke="#D99D1E" strokeWidth="1.8" strokeDasharray="3 7" />
      <BurstStar cx={206} cy={18} r={14} color="#D99D1E" />
      <g transform="translate(244, 5) scale(0.88)"><ToastFlute x={0} y={0} tilt={8} /><ToastFlute x={16} y={2} tilt={-8} /></g>
      <MidnightClock cx={320} cy={18} r={15} />
      <BurstStar cx={380} cy={18} r={13} color={variant === 1 ? "#232B66" : "#5B2B78"} />
      <MidnightClock cx={432} cy={18} r={14} />
      {/* Desktop wings */}
      <MidnightClock cx={80} cy={18} r={14} />
      <BurstStar cx={142} cy={18} r={12} color="#232B66" />
      <BurstStar cx={498} cy={18} r={12} color="#5B2B78" />
      <g transform="translate(546, 5) scale(0.88)"><ToastFlute x={0} y={0} tilt={8} /><ToastFlute x={16} y={2} tilt={-8} /></g>
    </svg>
  );
}

function RevealObject({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 286 184" className="reveal-object-svg" aria-hidden="true">
      <MidnightClock cx={58} cy={132} r={24} />
      <g transform="translate(212, 114) scale(1.1)">
        <ToastFlute x={0} y={6} tilt={12} />
        <ToastFlute x={22} y={8} tilt={-14} />
      </g>
      <BurstStar cx={242} cy={32} r={15} color={variant === 1 ? "#232B66" : "#D99D1E"} />
      <BurstStar cx={42} cy={32} r={13} color="#D99D1E" />
    </svg>
  );
}

function SecretOrnament({ variant }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 240 34" className="paper-secret-ornament-svg" aria-hidden="true">
      <line x1="18" y1="17" x2="72" y2="17" stroke="#D99D1E" strokeWidth="2" strokeDasharray="3 4" strokeLinecap="round" />
      <line x1="168" y1="17" x2="222" y2="17" stroke="#D99D1E" strokeWidth="2" strokeDasharray="3 4" strokeLinecap="round" />
      <BurstStar cx={88} cy={17} r={10} color="#D99D1E" />
      {variant === 2 ? (
        <g transform="translate(106, 2) scale(0.85)"><ToastFlute x={0} y={4} tilt={8} /><ToastFlute x={18} y={6} tilt={-8} /></g>
      ) : (
        <MidnightClock cx={120} cy={17} r={14} />
      )}
      <BurstStar cx={152} cy={17} r={10} color="#232B66" />
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#232B66" strokeWidth="1.4" />
      {/* Hero midnight clock + clinking flute & gold starburst */}
      <MidnightClock cx={21} cy={20} r={11.5} />
      <g transform="translate(38, 12) scale(0.68)">
        <ToastFlute x={0} y={0} tilt={8} />
        <ToastFlute x={12} y={2} tilt={-10} />
      </g>
      <BurstStar cx={52} cy={10} r={5.5} color="#D99D1E" />
    </svg>
  );
}

export const AnoNuevoArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  HeaderBand,
  RevealObject,
  SecretOrnament,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
