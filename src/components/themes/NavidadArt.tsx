import type { ThemeArtModule, ThemeArtProps, ThemeCornerProps } from "./types";

function CypressSprig({ stroke = "#1E5338", berry = "#A12323", gold = "#D99B26" }: { stroke?: string; berry?: string; gold?: string }) {
  return (
    <g>
      <path d="M2 30 Q20 18 42 8" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M9 25 L5 13 M17 20 L14 8 M26 15 L24 4 M34 11 L35 1" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12 25 L23 26 M20 20 L32 20 M28 15 L41 14" stroke="#2D6E4C" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="16" cy="21" r="2.6" fill={berry} />
      <circle cx="29" cy="14" r="2.4" fill={gold} />
      <circle cx="21" cy="24" r="2.2" fill={berry} />
    </g>
  );
}

function LightsGarland() {
  return (
    <g>
      <path d="M16 20 Q92 48 168 20 Q244 46 320 22 Q355 32 384 18" fill="none" stroke="#1E5338" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="48" cy="31" r="5" fill="#A12323" stroke="#46245D" strokeWidth="1.4" />
      <circle cx="96" cy="35" r="5" fill="#E5A01D" stroke="#46245D" strokeWidth="1.4" />
      <circle cx="144" cy="26" r="5" fill="#1E5338" stroke="#46245D" strokeWidth="1.4" />
      <circle cx="198" cy="30" r="5" fill="#D65D7A" stroke="#46245D" strokeWidth="1.4" />
      <circle cx="252" cy="34" r="5" fill="#E5A01D" stroke="#46245D" strokeWidth="1.4" />
      <circle cx="304" cy="26" r="5" fill="#A12323" stroke="#46245D" strokeWidth="1.4" />
      <circle cx="352" cy="25" r="5" fill="#1E5338" stroke="#46245D" strokeWidth="1.4" />
    </g>
  );
}

function EightPointStar({ x, y, scale = 1, fill = "#D99B26" }: { x: number; y: number; scale?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x}, ${y}) scale(${scale})`}
      d="M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9 Z"
      fill={fill}
      stroke="#46245D"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  );
}

function HangingSphere({ x, y, fill, stripe }: { x: number; y: number; fill: string; stripe: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <line x1="14" y1="-16" x2="14" y2="2" stroke="#46245D" strokeWidth="1.8" />
      <rect x="10" y="0" width="8" height="4.5" rx="1.2" fill="#D99B26" stroke="#46245D" strokeWidth="1.2" />
      <circle cx="14" cy="18" r="14" fill={fill} stroke="#46245D" strokeWidth="2.2" />
      <path d="M4 17 Q14 23 24 17" fill="none" stroke={stripe} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="10" cy="13" r="2.2" fill="#FFFEFC" opacity="0.7" />
    </g>
  );
}

function EnvelopeOverlay({ variant, spec }: ThemeArtProps) {
  return (
    <g aria-hidden="true">
      {variant === 0 && (
        <>
          <g transform="translate(320, 26) scale(1.25)">
            <CypressSprig />
          </g>
          <g transform="translate(68, 286) rotate(172) scale(1.15)">
            <CypressSprig />
          </g>
          <HangingSphere x={334} y={48} fill={spec.ribbon} stripe="#F7D85B" />
          <EightPointStar x={24} y={56} scale={1.15} fill={spec.detail} />
          <EightPointStar x={352} y={248} scale={0.95} fill={spec.detail} />
        </>
      )}
      {variant === 1 && (
        <>
          <LightsGarland />
          <g transform="translate(18, 224) rotate(-14) scale(1.25)">
            <CypressSprig />
          </g>
          <g transform="translate(376, 262) rotate(150) scale(1.2)">
            <CypressSprig />
          </g>
          <HangingSphere x={32} y={42} fill="#1E5338" stripe="#F7D85B" />
          <EightPointStar x={346} y={76} scale={1.1} fill="#E5A01D" />
        </>
      )}
      {variant === 2 && (
        <>
          <g transform="translate(18, 24) scale(1.2)">
            <CypressSprig berry="#B97D10" gold="#A12323" />
          </g>
          <g transform="translate(382, 288) rotate(180) scale(1.25)">
            <CypressSprig />
          </g>
          <HangingSphere x={332} y={24} fill="#D99B26" stripe="#FFFEFC" />
          <HangingSphere x={18} y={196} fill="#921D1D" stripe="#F7D85B" />
          <EightPointStar x={336} y={214} scale={1.25} fill="#E5A01D" />
          <EightPointStar x={306} y={32} scale={0.8} fill="#A12323" />
        </>
      )}
    </g>
  );
}

function CornerMotifs({ variant }: ThemeCornerProps) {
  return (
    <div className={`theme-motifs theme-motifs--navidad theme-motifs--v${variant}`} aria-hidden="true">
      {variant === 0 && (
        <>
          <svg className="theme-motif theme-motif--tr" viewBox="0 0 110 88" aria-hidden="true">
            <g transform="translate(16, 10) scale(1.35)"><CypressSprig /></g>
            <HangingSphere x={62} y={24} fill="#A12323" stripe="#F7D85B" />
          </svg>
          <svg className="theme-motif theme-motif--bl" viewBox="0 0 96 72" aria-hidden="true">
            <g transform="translate(6, 26) scale(1.25)"><CypressSprig /></g>
            <EightPointStar x={58} y={32} scale={0.95} fill="#D99B26" />
          </svg>
        </>
      )}
      {variant === 1 && (
        <>
          <svg className="theme-motif theme-motif--top-band" viewBox="0 0 400 54" preserveAspectRatio="none" aria-hidden="true">
            <LightsGarland />
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 84 68" aria-hidden="true">
            <g transform="translate(14, 18) scale(1.25)"><CypressSprig /></g>
            <EightPointStar x={46} y={28} scale={0.95} fill="#E5A01D" />
          </svg>
        </>
      )}
      {variant === 2 && (
        <>
          <svg className="theme-motif theme-motif--tl" viewBox="0 0 96 72" aria-hidden="true">
            <EightPointStar x={10} y={10} scale={1.1} fill="#D99B26" />
            <g transform="translate(30, 8) scale(1.2)"><CypressSprig /></g>
          </svg>
          <svg className="theme-motif theme-motif--br" viewBox="0 0 104 82" aria-hidden="true">
            <HangingSphere x={18} y={20} fill="#1E5338" stripe="#F7D85B" />
            <HangingSphere x={56} y={28} fill="#921D1D" stripe="#F7D85B" />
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
          <g transform="translate(22, 6) scale(0.95)"><CypressSprig /></g>
          <EightPointStar x={42} y={34} scale={0.85} fill={spec.detail} />
        </>
      )}
      {variant === 1 && (
        <g>
          <path d="M8 14 Q36 28 66 12" fill="none" stroke="#1E5338" strokeWidth="2" />
          <circle cx="20" cy="20" r="4.2" fill="#A12323" />
          <circle cx="38" cy="22" r="4.2" fill="#E5A01D" />
          <circle cx="54" cy="17" r="4.2" fill="#1E5338" />
          <g transform="translate(20, 28) scale(0.85)"><CypressSprig /></g>
        </g>
      )}
      {variant === 2 && (
        <g>
          <HangingSphere x={32} y={12} fill={spec.ribbon} stripe="#F7D85B" />
          <EightPointStar x={12} y={26} scale={0.9} fill="#D99B26" />
        </g>
      )}
    </svg>
  );
}

function SealEmblem({ ink = "#FFFEFC" }: { ink?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill={ink} />
    </svg>
  );
}

function HeaderBand({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 640 36" className="theme-header-band-svg" aria-hidden="true">
      <path d="M12 10 Q90 26 170 10 Q245 26 320 11 Q395 26 470 10 Q550 26 628 10" fill="none" stroke="#1E5338" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M24 14 Q95 6 168 15 M472 15 Q545 6 616 14" fill="none" stroke="#2D6E4C" strokeWidth="2" strokeLinecap="round" />
      {/* Ornaments centered in x=190..450 so 320px/390px phones see full 30-34px elements */}
      {variant !== 1 ? (
        <>
          <g transform="translate(194, 4)"><HangingSphere x={0} y={1} fill="#A12323" stripe="#F7D85B" /></g>
          <EightPointStar x={246} y={6} scale={1.15} fill="#E5A01D" />
          <circle cx="290" cy="20" r="6" fill="#A12323" stroke="#46245D" strokeWidth="1.6" />
          <g transform="translate(306, 2) scale(0.95)"><CypressSprig /></g>
          <circle cx="356" cy="20" r="6" fill="#E5A01D" stroke="#46245D" strokeWidth="1.6" />
          <EightPointStar x={378} y={6} scale={1.15} fill={spec.detail} />
          <g transform="translate(418, 4)"><HangingSphere x={0} y={1} fill="#1E5338" stripe="#F7D85B" /></g>
        </>
      ) : (
        <>
          <EightPointStar x={198} y={6} scale={1.15} fill="#E5A01D" />
          <circle cx="242" cy="18" r="6.5" fill="#A12323" stroke="#46245D" strokeWidth="1.6" />
          <circle cx="274" cy="22" r="6.5" fill="#1E5338" stroke="#46245D" strokeWidth="1.6" />
          <g transform="translate(306, 4)"><HangingSphere x={0} y={1} fill={spec.ribbon} stripe="#FFFEFC" /></g>
          <circle cx="356" cy="22" r="6.5" fill="#E5A01D" stroke="#46245D" strokeWidth="1.6" />
          <circle cx="388" cy="18" r="6.5" fill="#A12323" stroke="#46245D" strokeWidth="1.6" />
          <EightPointStar x={418} y={6} scale={1.15} fill="#1E5338" />
        </>
      )}
      {/* Wide desktop wings */}
      <circle cx="48" cy="18" r="5.5" fill="#A12323" stroke="#46245D" strokeWidth="1.5" />
      <EightPointStar x={86} y={7} scale={1.0} fill="#E5A01D" />
      <circle cx="140" cy="17" r="5.5" fill="#1E5338" stroke="#46245D" strokeWidth="1.5" />
      <circle cx="500" cy="17" r="5.5" fill="#1E5338" stroke="#46245D" strokeWidth="1.5" />
      <EightPointStar x={534} y={7} scale={1.0} fill="#E5A01D" />
      <circle cx="590" cy="18" r="5.5" fill="#A12323" stroke="#46245D" strokeWidth="1.5" />
    </svg>
  );
}

function RevealObject({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 286 184" className="reveal-object-svg" aria-hidden="true">
      {/* Cypress wreath framing the central ribbon cross & seal without obscuring cx=143 cy=99 */}
      <circle cx="143" cy="99" r="34" fill="none" stroke="#1E5338" strokeWidth="8" strokeDasharray="7 5" opacity="0.9" />
      <circle cx="143" cy="99" r="34" fill="none" stroke="#2D6E4C" strokeWidth="3.2" />
      <circle cx="114" cy="80" r="3.6" fill="#A12323" stroke="#46245D" strokeWidth="1.1" />
      <circle cx="172" cy="80" r="3.6" fill="#E5A01D" stroke="#46245D" strokeWidth="1.1" />
      <circle cx="115" cy="120" r="3.6" fill="#E5A01D" stroke="#46245D" strokeWidth="1.1" />
      <circle cx="172" cy="120" r="3.6" fill="#A12323" stroke="#46245D" strokeWidth="1.1" />
      {variant !== 2 ? (
        <>
          <g transform="translate(220, 114)"><HangingSphere x={0} y={14} fill={spec.ribbon} stripe="#F7D85B" /></g>
          <g transform="translate(18, 128) scale(1.05)"><CypressSprig /></g>
          <EightPointStar x={24} y={24} scale={0.95} fill="#E5A01D" />
          <EightPointStar x={236} y={24} scale={0.95} fill={spec.detail} />
        </>
      ) : (
        <>
          <g transform="translate(24, 116)"><HangingSphere x={0} y={12} fill="#1E5338" stripe="#F7D85B" /></g>
          <g transform="translate(216, 124) scale(1.05)"><CypressSprig /></g>
          <EightPointStar x={234} y={24} scale={1} fill="#A12323" />
          <EightPointStar x={26} y={26} scale={0.9} fill="#E5A01D" />
        </>
      )}
    </svg>
  );
}

function SecretOrnament({ variant, spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 240 34" className="paper-secret-ornament-svg" aria-hidden="true">
      <line x1="16" y1="17" x2="76" y2="17" stroke={spec.ribbon} strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
      <line x1="164" y1="17" x2="224" y2="17" stroke={spec.ribbon} strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
      <circle cx="88" cy="17" r="4.5" fill="#1E5338" />
      <circle cx="152" cy="17" r="4.5" fill="#A12323" />
      {variant === 1 ? (
        <circle cx="120" cy="17" r="9" fill="#A12323" stroke="#46245D" strokeWidth="1.6" />
      ) : (
        <EightPointStar x={108} y={5} scale={1} fill="#E5A01D" />
      )}
    </svg>
  );
}

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <path d="M2 8 Q18 14 32 8 Q46 14 62 8" fill="none" stroke="#1E5338" strokeWidth="1.8" />
      <circle cx="16" cy="11" r="2.2" fill="#A12323" />
      <circle cx="32" cy="11" r="2.2" fill="#E5A01D" />
      <circle cx="48" cy="11" r="2.2" fill="#1E5338" />
      {/* Hero cypress wreath & bauble */}
      <circle cx="24" cy="23" r="9.5" fill="none" stroke="#1E5338" strokeWidth="4" strokeDasharray="3.5 2" />
      <circle cx="24" cy="23" r="4" fill="#A12323" stroke="#46245D" strokeWidth="1" />
      <circle cx="46" cy="23" r="6.5" fill={spec.ribbon} stroke="#46245D" strokeWidth="1.2" />
      <path d="M40.5 23 Q46 26 51.5 23" fill="none" stroke="#F7D85B" strokeWidth="1.4" />
      <rect x="44" y="14.5" width="4" height="2.2" fill="#E5A01D" stroke="#46245D" strokeWidth="0.9" />
    </svg>
  );
}

export const NavidadArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  HeaderBand,
  RevealObject,
  SecretOrnament,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
