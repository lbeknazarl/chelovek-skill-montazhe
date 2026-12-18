import React from "react";
import { loadFont } from "@remotion/google-fonts/Oswald";
import { AbsoluteFill } from "remotion";

// Стиль «Бумага»: слои вырезанной бумаги с тенями. Фон — в цветах аккаунта (кремовый, жёлто-оранжевый, чёрный),
// предметы (Земля, техника, мебель, человек) — в своих природных цветах. Всё рисуется кодом (SVG).

export const HEAD = loadFont("normal", { weights: ["700"], subsets: ["latin", "cyrillic"] }).fontFamily;

export const PP = {
  bg: "#FBEBCB",
  bgLight: "#FFF4DC",
  orange: "#FFAA1E",
  orange2: "#FF9612",
  ink: "#1B1B20",
  white: "#FFFDF7",
};

/** Фильтры бумаги. Вставляется один раз в начало <svg>. */
export const PaperDefs: React.FC = () => (
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="42%" r="75%">
      <stop offset="0%" stopColor={PP.bgLight} />
      <stop offset="100%" stopColor={PP.bgLight} stopOpacity={0} />
    </radialGradient>
    {/* тень слоя: плотная у края + мягкая подальше — как бумага, приподнятая над фоном */}
    <filter id="psh" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#3A2400" floodOpacity="0.3" />
      <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#3A2400" floodOpacity="0.22" />
    </filter>
    <filter id="pshS" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#2A1A00" floodOpacity="0.32" />
      <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#2A1A00" floodOpacity="0.18" />
    </filter>
    <filter id="pshXS" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="1.5" stdDeviation="1.2" floodColor="#1A1000" floodOpacity="0.4" />
    </filter>
    {/* зерно бумаги: серый шум вокруг 50% — накладывается режимом overlay и не меняет цвета */}
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" />
      <feColorMatrix type="matrix" values="1.1 0 0 0 -0.05  1.1 0 0 0 -0.05  1.1 0 0 0 -0.05  0 0 0 0 1" />
    </filter>
    <filter id="fibre" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.006 0.02" numOctaves="3" seed="11" />
      <feColorMatrix type="matrix" values="0.9 0 0 0 0.05  0.9 0 0 0 0.05  0.9 0 0 0 0.05  0 0 0 0 1" />
    </filter>
  </defs>
);

/** Волнистая бумажная кромка: от y вниз до низа кадра. */
export const wave = (y: number, amp: number, n: number, phase = 0, w = 1080, h = 1920) => {
  const step = w / n;
  let d = `M${-step} ${h} L${-step} ${y}`;
  for (let i = 0; i <= n + 1; i++) {
    const x0 = -step + i * step + phase;
    d += ` Q${x0 + step / 2} ${y - amp * (i % 2 ? -1 : 1)} ${x0 + step} ${y}`;
  }
  return `${d} L${w + step} ${h} Z`;
};

/** Кадр «Бумаги»: кремовый фон, внизу — оранжевый и чёрный бумажные слои, сверху — зерно. */
export const PaperStage: React.FC<{ children: React.ReactNode; hills?: boolean; hillY?: number }> = ({
  children,
  hills = true,
  hillY = 1640,
}) => (
  <AbsoluteFill style={{ background: PP.bg }}>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
      <PaperDefs />
      <rect width={1080} height={1920} fill={PP.bg} />
      <rect width={1080} height={1920} fill="url(#bgGlow)" />
      <rect width={1080} height={1920} filter="url(#fibre)" style={{ mixBlendMode: "soft-light" }} opacity={0.45} />
      {hills && (
        <>
          <path d={wave(hillY, 34, 4, -40)} fill={PP.orange} filter="url(#psh)" />
          <path d={wave(hillY + 120, 26, 3, 90)} fill={PP.orange2} filter="url(#psh)" />
          <path d={wave(hillY + 215, 22, 5, -20)} fill={PP.ink} filter="url(#psh)" />
        </>
      )}
      {children}
      <rect width={1080} height={1920} filter="url(#grain)" style={{ mixBlendMode: "overlay" }} opacity={0.3} />
    </svg>
  </AbsoluteFill>
);

/** Бумажная бирка с подписью. */
export const Tag: React.FC<{
  x: number;
  y: number;
  text: string;
  size?: number;
  bg?: string;
  color?: string;
  rotate?: number;
}> = ({ x, y, text, size = 64, bg = PP.white, color = PP.ink, rotate = 0 }) => {
  const w = text.length * size * 0.52 + size * 1.1;
  const h = size * 1.55;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`} filter="url(#pshS)">
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h * 0.22} fill={bg} />
      <text
        x={0}
        y={size * 0.36}
        textAnchor="middle"
        fontFamily={HEAD}
        fontWeight={700}
        fontSize={size}
        fill={color}
        style={{ letterSpacing: "0.01em" }}
      >
        {text}
      </text>
    </g>
  );
};

/** Бумажное Солнце с лучами. */
export const Sun: React.FC<{ x: number; y: number; r: number; spin?: number }> = ({ x, y, r, spin = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <g transform={`rotate(${spin})`} filter="url(#pshS)">
      {Array.from({ length: 12 }, (_, i) => (
        <rect
          key={i}
          x={-r * 0.085}
          y={-r * 1.62}
          width={r * 0.17}
          height={r * 0.42}
          rx={r * 0.085}
          fill={i % 2 ? "#FFB52E" : "#FF9A14"}
          transform={`rotate(${i * 30})`}
        />
      ))}
    </g>
    <circle r={r} fill="#FF9F16" filter="url(#psh)" />
    <circle r={r * 0.78} fill="#FFB52E" filter="url(#pshS)" />
    <circle r={r * 0.54} fill="#FFCF57" filter="url(#pshS)" />
  </g>
);

// ───────────── движение ─────────────
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ease = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0→1 между a и b секундами, плавно */
export const ramp = (t: number, a: number, b: number) => ease((t - a) / (b - a));
/** значение по ключам [время, значение] с плавным переходом */
export const kf = (t: number, keys: [number, number][]) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], ease((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
  }
  return keys[keys.length - 1][1];
};
/** «бумажка выскочила»: 0 → чуть больше 1 → 1; после out — уходит */
export const popv = (t: number, at: number, out?: number, dur = 0.34) => {
  const x = (t - at) / dur;
  if (x <= 0) return 0;
  let s = 1;
  if (x < 1) {
    const c1 = 1.9;
    const c3 = c1 + 1;
    s = 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
  if (out !== undefined && t > out) s *= 1 - ease((t - out) / 0.2);
  return Math.max(0, s);
};

/** Обёртка: появление/уход слоя бумаги вокруг точки (x, y). */
export const Pop: React.FC<{ t: number; at: number; out?: number; x: number; y: number; rot?: number; children: React.ReactNode }> = ({
  t,
  at,
  out,
  x,
  y,
  rot = 0,
  children,
}) => {
  const s = popv(t, at, out);
  if (s <= 0.002) return null;
  return <g transform={`translate(${x} ${y}) rotate(${rot + (1 - Math.min(1, s)) * -14}) scale(${s})`}>{children}</g>;
};

// ───────────── значки ─────────────
/** Значок времени года на бумажном кружке (центр в 0,0). */
export const Season: React.FC<{ kind: "winter" | "spring" | "summer" | "autumn"; r?: number }> = ({ kind, r = 56 }) => {
  const disc = { winter: "#3F97E0", spring: "#F6B3C6", summer: "#79C56A", autumn: "#F2DDAE" }[kind];
  return (
    <g>
      <circle r={r} fill={disc} filter="url(#pshS)" />
      {kind === "winter" && (
        <g stroke="#FFFFFF" strokeWidth={r * 0.11} strokeLinecap="round" filter="url(#pshXS)">
          {[0, 60, 120].map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <line x1={0} y1={-r * 0.62} x2={0} y2={r * 0.62} />
              <path d={`M${-r * 0.2} ${-r * 0.5} L0 ${-r * 0.32} L${r * 0.2} ${-r * 0.5}`} fill="none" />
              <path d={`M${-r * 0.2} ${r * 0.5} L0 ${r * 0.32} L${r * 0.2} ${r * 0.5}`} fill="none" />
            </g>
          ))}
        </g>
      )}
      {kind === "summer" && (
        <g filter="url(#pshXS)">
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={-r * 0.06} y={-r * 0.72} width={r * 0.12} height={r * 0.22} rx={r * 0.06} fill="#FFD23F" transform={`rotate(${i * 45})`} />
          ))}
          <circle r={r * 0.36} fill="#FFC21A" />
        </g>
      )}
      {kind === "spring" && (
        <g filter="url(#pshXS)">
          {Array.from({ length: 5 }, (_, i) => (
            <ellipse key={i} cx={0} cy={-r * 0.36} rx={r * 0.2} ry={r * 0.3} fill="#FFFFFF" transform={`rotate(${i * 72})`} />
          ))}
          <circle r={r * 0.17} fill="#FFC21A" />
        </g>
      )}
      {kind === "autumn" && (
        <g filter="url(#pshXS)" transform="rotate(-25)">
          <path d={`M0 ${-r * 0.62} Q${r * 0.5} ${-r * 0.2} 0 ${r * 0.5} Q${-r * 0.5} ${-r * 0.2} 0 ${-r * 0.62} Z`} fill="#C8522C" />
          <line x1={0} y1={-r * 0.4} x2={0} y2={r * 0.68} stroke="#7A3218" strokeWidth={r * 0.07} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
};

/** Красный бумажный крест «неверно» (центр в 0,0). */
export const Cross: React.FC<{ size: number; w?: number }> = ({ size, w = 0.2 }) => (
  <g filter="url(#pshS)">
    <rect x={-size / 2} y={(-size * w) / 2} width={size} height={size * w} rx={size * w * 0.3} fill="#E0412B" transform="rotate(45)" />
    <rect x={-size / 2} y={(-size * w) / 2} width={size} height={size * w} rx={size * w * 0.3} fill="#EE5A3C" transform="rotate(-45)" />
  </g>
);

/** Бумажное облако (центр в 0,0, ширина ≈ 2,6·s). */
export const Cloud: React.FC<{ s: number }> = ({ s }) => (
  <g filter="url(#pshS)" fill="#FFFFFF">
    <path
      d={`M${-1.3 * s} ${0.4 * s} q${-0.45 * s} ${-0.05 * s} ${-0.35 * s} ${-0.5 * s} q${0.1 * s} ${-0.4 * s} ${0.55 * s} ${-0.32 * s} q${0.2 * s} ${-0.62 * s} ${0.85 * s} ${-0.42 * s} q${0.4 * s} ${-0.5 * s} ${0.9 * s} ${0.02 * s} q${0.62 * s} ${-0.06 * s} ${0.62 * s} ${0.52 * s} q${0.02 * s} ${0.6 * s} ${-0.55 * s} ${0.7 * s} z`}
    />
  </g>
);
