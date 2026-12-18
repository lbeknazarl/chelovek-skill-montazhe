import React from "react";
import { loadFont as loadCondensed } from "@remotion/google-fonts/Oswald";
import { loadFont as loadHand } from "@remotion/google-fonts/Caveat";

// Мультяшный герой и общие элементы стиля «Мульт» — как обложки профиля:
// тёплый золотой свет на тёмном, жёлтые заголовки Oswald с обводкой, рисованные подписи Caveat.

const subsets: ("latin" | "cyrillic")[] = ["latin", "cyrillic"];
export const HEAD = loadCondensed("normal", { weights: ["700"], subsets }).fontFamily;
export const HAND = loadHand("normal", { weights: ["700"], subsets }).fontFamily;

export const P = {
  Y: "#FFC21A", // жёлто-оранжевый, как заголовки обложек
  O: "#FF9500",
  INK: "#1A130C",
  W: "#FFFFFF",
  CREAM: "#FFF3D6",
  RED: "#FF4438",
  TEAR: "#7FD6FF",
  BG: "#120C06",
};

export type Look = {
  skin: string;
  skinShade: string;
  hair: string;
  coat: string;
  coatShade: string;
  inner: string;
  pants: string;
  hairStyle: "buzz" | "quiff" | "textured";
  stubble?: boolean;
  jacket?: "parka" | "leather";
};

// Автор: чёрный ёжик, оливковая парка, чёрная водолазка
export const ME: Look = {
  skin: "#EDB48C",
  skinShade: "#D3966E",
  hair: "#16110D",
  coat: "#5E6E3C",
  coatShade: "#475330",
  inner: "#151515",
  pants: "#24211D",
  hairStyle: "buzz",
  jacket: "parka",
};

// Харизматичный рассказчик: укладка, щетина, кожанка, белая футболка
export const STAR: Look = {
  skin: "#DDA27A",
  skinShade: "#C0855E",
  hair: "#2B1A10",
  coat: "#232323",
  coatShade: "#151515",
  inner: "#F4F1EA",
  pants: "#1C2433",
  hairStyle: "quiff",
  stubble: true,
  jacket: "leather",
};

export type Face = "neutral" | "talk" | "sad" | "cry" | "happy" | "shock" | "tired" | "cool" | "wink" | "angry" | "smirk";
// Рука: углы плеча и предплечья в градусах (0 — вниз, + — вправо по экрану)
export type Arm = [number, number];

const SW = 5; // толщина контура
const rad = (d: number) => (d * Math.PI) / 180;

const ArmShape: React.FC<{ sx: number; sy: number; arm: Arm; look: Look; fist?: boolean }> = ({ sx, sy, arm, look, fist }) => {
  const ex = sx + 58 * Math.sin(rad(arm[0]));
  const ey = sy + 58 * Math.cos(rad(arm[0]));
  const hx = ex + 52 * Math.sin(rad(arm[1]));
  const hy = ey + 52 * Math.cos(rad(arm[1]));
  const d = `M${sx} ${sy} L${ex} ${ey} L${hx} ${hy}`;
  return (
    <g>
      <path d={d} stroke={P.INK} strokeWidth={36} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} stroke={look.coat} strokeWidth={26} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={hx} cy={hy} r={fist ? 16 : 14} fill={look.skin} stroke={P.INK} strokeWidth={SW} />
      {fist && <path d={`M${hx - 8} ${hy - 4} h12 M${hx - 8} ${hy + 3} h12`} stroke={P.INK} strokeWidth={3} />}
    </g>
  );
};

const Eye: React.FC<{ x: number; y: number; look: number; lid?: number }> = ({ x, y, look, lid = 0 }) => (
  <g>
    <path d={`M${x - 13} ${y} C${x - 7} ${y - 9} ${x + 7} ${y - 9} ${x + 13} ${y} C${x + 7} ${y + 6} ${x - 7} ${y + 6} ${x - 13} ${y} Z`} fill={P.W} stroke={P.INK} strokeWidth={3.5} />
    <circle cx={x + look * 5} cy={y - 0.5} r={5.2} fill={P.INK} />
    <circle cx={x + look * 5 + 1.8} cy={y - 2.5} r={1.6} fill={P.W} />
    {lid > 0 && <path d={`M${x - 14} ${y - 1} C${x - 7} ${y - 10} ${x + 7} ${y - 10} ${x + 14} ${y - 1} L${x + 14} ${y - 9 + lid * 9} L${x - 14} ${y - 9 + lid * 9} Z`} fill="#D3966E" stroke={P.INK} strokeWidth={3} />}
  </g>
);

const Brows: React.FC<{ face: Face; hair: string }> = ({ face, hair }) => {
  // [внешний край, внутренний край] — смещение по y
  const tilt: Record<string, [number, number]> = { sad: [4, -6], cry: [6, -8], angry: [-6, 6], shock: [-6, -6], tired: [2, -2], happy: [-3, -3] };
  const [o, i] = tilt[face] ?? [0, 0];
  return (
    <g fill={hair}>
      <path d={`M60 ${84 + o} L90 ${82 + i} L90 ${89 + i} L60 ${90 + o} Z`} />
      <path d={`M140 ${84 + o} L110 ${82 + i} L110 ${89 + i} L140 ${90 + o} Z`} />
    </g>
  );
};

const Mouth: React.FC<{ face: Face; t: number }> = ({ face, t }) => {
  const ink = { stroke: P.INK, strokeWidth: 4, fill: "none", strokeLinecap: "round" as const };
  switch (face) {
    case "talk": {
      const o = [2, 9, 5, 11, 3][Math.floor(t * 9) % 5];
      return <ellipse cx={100} cy={139} rx={11} ry={o} fill="#6B1F1A" stroke={P.INK} strokeWidth={3.5} />;
    }
    case "sad":
      return <path d="M86 143 Q100 133 114 143" {...ink} />;
    case "cry": {
      const w = Math.floor(t * 10) % 2 ? 3 : 0;
      return (
        <g>
          <path d={`M78 130 Q100 ${120 - w} 122 130 Q120 ${160 + w} 100 ${162 + w} Q80 ${160 + w} 78 130 Z`} fill="#6B1F1A" stroke={P.INK} strokeWidth={4} />
          <path d={`M88 ${152 + w} Q100 ${142 + w} 112 ${152 + w} Q100 ${160 + w} 88 ${152 + w} Z`} fill="#FF7A80" />
        </g>
      );
    }
    case "happy":
      return (
        <g>
          <path d="M80 130 Q100 158 120 130 Z" fill="#6B1F1A" stroke={P.INK} strokeWidth={4} strokeLinejoin="round" />
          <path d="M84 131 L116 131 L113 137 L87 137 Z" fill={P.W} />
        </g>
      );
    case "shock":
      return <ellipse cx={100} cy={142} rx={9} ry={12} fill="#6B1F1A" stroke={P.INK} strokeWidth={4} />;
    case "angry":
      return (
        <g>
          <rect x={84} y={134} width={32} height={10} rx={3} fill={P.W} stroke={P.INK} strokeWidth={3.5} />
          <path d="M92 134 v10 M100 134 v10 M108 134 v10" stroke={P.INK} strokeWidth={2} />
        </g>
      );
    case "cool":
    case "smirk":
    case "wink":
      return <path d="M86 138 Q102 146 116 133" {...ink} />;
    case "tired":
      return <path d="M88 140 L112 140" {...ink} />;
    default:
      return <path d="M88 137 Q100 143 112 137" {...ink} />;
  }
};

// Слёзы-фонтаны как в мультиках
export const TearFountain: React.FC<{ t: number; power?: number }> = ({ t, power = 1 }) => (
  <g>
    {[-1, 1].map((dir) =>
      new Array(8).fill(0).map((_, k) => {
        const q = (t * 2.4 + k / 8) % 1;
        const x0 = dir < 0 ? 66 : 134;
        const x = x0 + dir * q * 95 * power;
        const y = 100 - Math.sin(q * Math.PI * 0.85) * 45 * power + q * q * 110;
        const r = 7 * (1 - q * 0.4);
        return (
          <path
            key={`${dir}${k}`}
            d={`M${x} ${y - r * 1.6} Q${x + r} ${y} ${x} ${y + r} Q${x - r} ${y} ${x} ${y - r * 1.6} Z`}
            fill={P.TEAR}
            stroke={P.INK}
            strokeWidth={2}
          />
        );
      }),
    )}
    <path d="M70 104 Q66 125 70 150" stroke={P.TEAR} strokeWidth={6} fill="none" strokeLinecap="round" />
    <path d="M130 104 Q134 125 130 150" stroke={P.TEAR} strokeWidth={6} fill="none" strokeLinecap="round" />
  </g>
);

// blank — лицо без глаз, бровей, носа и рта (просьба автора, шариат); по умолчанию выключено, старые ролики не меняются
export const HeroHead: React.FC<{ look?: Look; face?: Face; t?: number; gaze?: number; blank?: boolean }> = ({ look = ME, face = "neutral", t = 0, gaze = 0, blank = false }) => {
  const closed = face === "cry" || face === "happy";
  return (
    <g>
      {/* уши */}
      <ellipse cx={46} cy={102} rx={10} ry={15} fill={look.skin} stroke={P.INK} strokeWidth={SW} />
      <ellipse cx={154} cy={102} rx={10} ry={15} fill={look.skin} stroke={P.INK} strokeWidth={SW} />
      {/* лицо */}
      <path d="M48 82 C48 40 152 40 152 82 L150 112 C146 142 124 160 100 162 C76 160 54 142 50 112 Z" fill={look.skin} stroke={P.INK} strokeWidth={SW} />
      <path d="M58 128 C66 148 82 156 100 157 C118 156 134 148 142 128 C136 150 120 160 100 161 C80 160 64 150 58 128 Z" fill={look.skinShade} opacity={0.7} />
      {look.stubble && <path d="M60 126 C70 150 86 158 100 158 C114 158 130 150 140 126 C134 140 120 150 100 151 C80 150 66 140 60 126 Z" fill="#3A2A20" opacity={0.35} />}
      {/* волосы */}
      {look.hairStyle === "textured" ? (
        <g>
          {/* его причёска: объёмный текстурный верх, короткие виски */}
          <path d="M47 98 C42 84 44 70 50 62 C46 44 62 26 82 24 C90 14 110 12 122 20 C140 18 160 34 156 58 C160 70 158 84 153 98 C150 82 146 74 140 70 C120 64 80 64 60 70 C54 74 50 84 47 98 Z" fill={look.hair} stroke={P.INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M66 40 Q76 30 88 36 M92 30 Q104 22 116 30 M120 36 Q132 30 142 44 M74 52 Q86 44 98 50 M104 48 Q118 42 130 54" stroke="#3A3028" strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M49 92 C47 84 48 78 52 72 M151 92 C153 84 152 78 148 72" stroke={look.skinShade} strokeWidth={3} fill="none" opacity={0.6} />
        </g>
      ) : look.hairStyle === "buzz" ? (
        <g>
          <path d="M45 96 C38 44 70 26 100 26 C132 26 162 44 155 96 C152 80 148 72 141 67 C120 60 80 60 59 67 C52 72 48 80 45 96 Z" fill={look.hair} stroke={P.INK} strokeWidth={SW} />
          {new Array(10).fill(0).map((_, k) => (
            <circle key={k} cx={64 + k * 8} cy={40 + (k % 3) * 6} r={1.4} fill="#3A3028" />
          ))}
        </g>
      ) : (
        <path d="M44 96 C34 40 62 6 108 8 C150 10 168 40 156 96 C152 78 148 70 140 64 C128 58 106 56 92 60 C80 46 66 50 58 66 C52 72 48 82 44 96 Z" fill={look.hair} stroke={P.INK} strokeWidth={SW} />
      )}
      {!blank && (<>
      <Brows face={face} hair={look.hair} />
      {/* глаза */}
      {face === "cry" && (
        <g stroke={P.INK} strokeWidth={5} fill="none" strokeLinecap="round">
          <path d="M64 96 L80 102 L64 108" />
          <path d="M136 96 L120 102 L136 108" />
        </g>
      )}
      {face === "happy" && (
        <g stroke={P.INK} strokeWidth={5} fill="none" strokeLinecap="round">
          <path d="M64 104 Q76 92 88 104" />
          <path d="M112 104 Q124 92 136 104" />
        </g>
      )}
      {face === "cool" && (
        <g>
          <path d="M56 92 L144 92 L140 112 Q124 118 108 110 L100 100 L92 110 Q76 118 60 112 Z" fill={P.INK} />
          <path d="M66 97 L78 97" stroke="#777" strokeWidth={3} />
          <path d="M112 97 L124 97" stroke="#777" strokeWidth={3} />
        </g>
      )}
      {face === "wink" && (
        <g>
          <Eye x={76} y={101} look={gaze} />
          <path d="M112 102 Q124 94 136 102" stroke={P.INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </g>
      )}
      {face === "shock" && (
        <g>
          <circle cx={76} cy={101} r={12} fill={P.W} stroke={P.INK} strokeWidth={3.5} />
          <circle cx={124} cy={101} r={12} fill={P.W} stroke={P.INK} strokeWidth={3.5} />
          <circle cx={76} cy={101} r={3.5} fill={P.INK} />
          <circle cx={124} cy={101} r={3.5} fill={P.INK} />
        </g>
      )}
      {!closed && face !== "cool" && face !== "wink" && face !== "shock" && (
        <>
          <Eye x={76} y={101} look={gaze} lid={face === "tired" ? 0.55 : face === "sad" ? 0.25 : 0} />
          <Eye x={124} y={101} look={gaze} lid={face === "tired" ? 0.55 : face === "sad" ? 0.25 : 0} />
          {face === "tired" && (
            <g stroke="#9A6A55" strokeWidth={3} fill="none">
              <path d="M64 112 Q76 118 88 112" />
              <path d="M112 112 Q124 118 136 112" />
            </g>
          )}
        </>
      )}
      {/* нос */}
      <path d="M99 108 Q94 122 100 125 Q105 126 107 122" stroke={look.skinShade} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Mouth face={face} t={t} />
      {face === "cry" && <TearFountain t={t} />}
      {face === "angry" && (
        <path d="M150 50 l8 -8 m-2 14 l10 -2 m-14 -10 l2 -10" stroke={P.RED} strokeWidth={4} strokeLinecap="round" />
      )}
      </>)}
    </g>
  );
};

// Герой во весь рост. Коробка 200 × 340, ноги до y≈335. sit — без ног (за столом)
export const Hero: React.FC<{
  x: number;
  y: number;
  s?: number;
  look?: Look;
  face?: Face;
  t?: number;
  gaze?: number;
  armL?: Arm;
  armR?: Arm;
  fistL?: boolean;
  fistR?: boolean;
  legs?: "stand" | "walk" | "none";
  flip?: boolean;
  bob?: number;
  blank?: boolean;
}> = ({ x, y, s = 1, look = ME, face = "neutral", t = 0, gaze = 0, armL = [12, 6], armR = [-12, -6], fistL, fistR, legs = "stand", flip, bob = 0, blank = false }) => {
  const walk = legs === "walk" ? Math.sin(t * Math.PI * 4) * 18 : 0;
  return (
    <g transform={`translate(${x} ${y + bob}) scale(${flip ? -s : s} ${s}) translate(${flip ? -200 : 0} 0)`}>
      {legs !== "none" && (
        <g>
          {[
            [76, walk],
            [124, -walk],
          ].map(([lx, a], k) => (
            <g key={k} transform={`rotate(${a} ${lx} 272)`}>
              <rect x={lx - 20} y={262} width={40} height={60} rx={8} fill={look.pants} stroke={P.INK} strokeWidth={SW} />
              <path d={`M${lx - 24} 334 Q${lx - 24} 316 ${lx} 316 Q${lx + 28} 316 ${lx + 30} 334 Z`} fill="#0E0B08" stroke={P.INK} strokeWidth={SW} />
            </g>
          ))}
        </g>
      )}
      {/* шея */}
      <rect x={86} y={148} width={28} height={26} fill={look.skinShade} stroke={P.INK} strokeWidth={SW} />
      {/* куртка */}
      <path d="M30 278 L34 204 C36 180 56 170 78 166 L122 166 C144 170 164 180 166 204 L170 278 Z" fill={look.coat} stroke={P.INK} strokeWidth={SW} strokeLinejoin="round" />
      {look.jacket === "leather" ? (
        <g>
          <path d="M80 168 L100 236 L120 168 Z" fill={look.inner} stroke={P.INK} strokeWidth={4} />
          <path d="M78 167 L66 196 L88 204 L100 236 Z" fill="#2E2E2E" stroke={P.INK} strokeWidth={4} strokeLinejoin="round" />
          <path d="M122 167 L134 196 L112 204 L100 236 Z" fill="#2E2E2E" stroke={P.INK} strokeWidth={4} strokeLinejoin="round" />
          <path d="M60 210 Q64 240 58 270" stroke="#3A3A3A" strokeWidth={3} fill="none" />
          <circle cx={100} cy={182} r={4} fill={P.Y} />
        </g>
      ) : (
        <g>
          <path d="M66 172 C70 150 130 150 134 172 C128 190 72 190 66 172 Z" fill={look.coatShade} stroke={P.INK} strokeWidth={4} />
          <path d="M84 166 L116 166 L114 184 C106 190 94 190 86 184 Z" fill={look.inner} stroke={P.INK} strokeWidth={3.5} />
          <path d="M100 190 L100 276" stroke={look.coatShade} strokeWidth={5} />
          <path d="M52 228 L76 228 M124 228 L148 228" stroke={look.coatShade} strokeWidth={4} strokeLinecap="round" />
        </g>
      )}
      <ArmShape sx={48} sy={192} arm={armL} look={look} fist={fistL} />
      <ArmShape sx={152} sy={192} arm={armR} look={look} fist={fistR} />
      <HeroHead look={look} face={face} t={t} gaze={gaze} blank={blank} />
    </g>
  );
};

// «Рисованный» дрожащий контур: шум меняется каждые 3 кадра
export const Boil: React.FC<{ id: string; frame: number; scale?: number }> = ({ id, frame, scale = 3 }) => (
  <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency={0.035} numOctaves={2} seed={Math.floor(frame / 3) % 6} />
    <feDisplacementMap in="SourceGraphic" scale={scale} />
  </filter>
);

// Заголовок как на обложках: жёлтый Oswald с чёрной обводкой и тенью, чуть наклонён
export const Headline: React.FC<{ x: number; y: number; size: number; children: React.ReactNode; color?: string; rot?: number; o?: number; s?: number }> = ({
  x,
  y,
  size,
  children,
  color = P.Y,
  rot = -3,
  o = 1,
  s = 1,
}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={o}>
    <text x={6} y={8} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={size} fill="rgba(0,0,0,0.55)" stroke="rgba(0,0,0,0.55)" strokeWidth={size * 0.12} strokeLinejoin="round">
      {children}
    </text>
    <text x={0} y={0} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={size} fill={color} stroke={P.INK} strokeWidth={size * 0.1} strokeLinejoin="round" paintOrder="stroke">
      {children}
    </text>
  </g>
);

// Подпись от руки (Caveat), как пометки на обложках
export const Note: React.FC<{ x: number; y: number; size?: number; children: React.ReactNode; color?: string; rot?: number; o?: number; anchor?: "start" | "middle" | "end" }> = ({
  x,
  y,
  size = 44,
  children,
  color = P.W,
  rot = -4,
  o = 1,
  anchor = "middle",
}) => (
  <text
    x={x}
    y={y}
    transform={`rotate(${rot} ${x} ${y})`}
    textAnchor={anchor}
    fontFamily={HAND}
    fontWeight={700}
    fontSize={size}
    fill={color}
    opacity={o}
    stroke={P.INK}
    strokeWidth={size * 0.12}
    paintOrder="stroke"
    strokeLinejoin="round"
  >
    {children}
  </text>
);

// Рисованная стрелка (рост p 0→1)
export const Arrow: React.FC<{ d: string; p: number; color?: string; len?: number; head: [number, number, number] }> = ({ d, p, color = P.W, len = 300, head }) => (
  <g>
    <path d={d} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
    {p > 0.95 && (
      <g transform={`translate(${head[0]} ${head[1]}) rotate(${head[2]})`}>
        <path d="M-16 -12 L0 0 L-16 12" stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    )}
  </g>
);

export const Sparkle: React.FC<{ x: number; y: number; r: number; color?: string; o?: number }> = ({ x, y, r, color = P.Y, o = 1 }) => (
  <path d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} fill={color} opacity={o} />
);
