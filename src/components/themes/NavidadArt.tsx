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

function MiniPreview({ spec }: ThemeArtProps) {
  return (
    <svg viewBox="0 0 64 40" className="theme-mini-svg" aria-hidden="true">
      <rect x="2" y="2" width="60" height="36" rx="5" fill={spec.paper} stroke="#46245D" strokeWidth="1.4" />
      <rect x="9" y="8" width="46" height="24" rx="3" fill="#FFFEFC" stroke={spec.ribbonAlt} strokeWidth="1.2" />
      <path d="M9 10 L32 23 L55 10" fill="none" stroke={spec.ribbonAlt} strokeWidth="1.4" />
      <line x1="9" y1="22" x2="55" y2="22" stroke={spec.ribbon} strokeWidth="4" />
      <circle cx="32" cy="22" r="5" fill={spec.seal} />
      <circle cx="15" cy="11" r="2.4" fill={spec.detail} />
      <path d="M46 29 Q51 25 56 27" stroke="#1E5338" strokeWidth="1.9" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export const NavidadArt: ThemeArtModule = {
  EnvelopeOverlay,
  CornerMotifs,
  CardMotif,
  SealEmblem,
  MiniPreview,
};
