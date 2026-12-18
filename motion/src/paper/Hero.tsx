import React from "react";

// Герой «Бумаги» — автор, собранный из слоёв вырезанной бумаги: короткая стрижка с объёмом и неровной чёлкой,
// короткие виски, чёрная водолазка, чёрные брюки, наушники-вкладыши с белым проводом.
// Обычное телосложение, спокойная поза, рост ≈ 4 головы. Своя система координат 400×900 (ступни на y = 890);
// ставится через x/y/scale: (x, y) — точка между ступнями на земле.

export type PaperPose = {
  /** его правая рука (на экране слева): 0 — опущена, 1 — поднята в приветствии */
  wave?: number;
  /** покачивание кисти при приветствии, радианы */
  wavePhase?: number;
  /** его левая рука (на экране справа): 0 — опущена, 1 — показывает вверх-вправо */
  point?: number;
  /** его левая рука (на экране справа): 0 — опущена, 1 — «класс» (большой палец вверх) у плеча */
  thumb?: number;
  /** 0 — глаза открыты, 1 — закрыты */
  blink?: number;
  /** 0 — улыбка, 1 — рот открыт */
  talk?: number;
  /** наклон головы, градусы */
  tilt?: number;
  /** куда смотрит: −1 влево … 1 вправо */
  look?: number;
  /** C434: съёмка «снайпера» — чёрное худи на молнии, капюшон поднят, чёрная шапка до бровей и маска
   *  на нос и рот (открыта только полоса глаз), без наушников. По умолчанию — обычный вид. */
  masked?: boolean;
  /** ходьба (вид спереди): 0 — стоит, 1 — полный шаг: ноги по очереди приподнимаются, руки чуть качаются в противофазе */
  walk?: number;
  /** фаза шага, радианы */
  walkPhase?: number;
  /** лицо без глаз, бровей, носа и рта (просьба автора, шариат, 2026-12-05); по умолчанию выключено — старые ролики не меняются */
  blank?: boolean;
  /** наушники с белым проводом (деталь автора); у учеников — false */
  earbuds?: boolean;
};

/** цвета героя; ученик меняет одежду под себя: Object.assign(PAPER_C, {knit, knitHi, arm, pants, hair}) */
export const PAPER_C = {
  skin: "#F2C6A0",
  skin2: "#DFA883",
  blush: "#EE9E86",
  hair: "#151417",
  hair2: "#2C2A30",
  fade: "#3F3632",
  knit: "#1E1E22",
  knitHi: "#2E2E35",
  arm: "#242429",
  rim: "#09090B",
  pants: "#2A2B32",
  shoe: "#121214",
  sole: "#F3EEE2",
  wire: "#F6F2E8",
  lip: "#A85542",
};
const C = PAPER_C;
const GROUND = 890;

type P2 = [number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: P2, b: P2, t: number): P2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

// худи для masked: чёрное (автор утвердил чёрный вместо тёмно-зелёного, 2026-11-16); маска темнее капюшона
const HOOD = { knit: "#1E1E23", knitHi: "#2C2C32", arm: "#232328", rim: "#0B0B0D", hood: "#2A2A30", hood2: "#17171B", mask: "#101012", mask2: "#1E1E22" };

const Arm: React.FC<{ s: P2; e: P2; w: P2; finger?: boolean; thumb?: boolean; side: 1 | -1; masked?: boolean }> = ({ s, e, w, finger, thumb, side, masked }) => {
  const d = `M${s[0]} ${s[1]} L${e[0]} ${e[1]} L${w[0]} ${w[1]}`;
  const len = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1;
  const ux = (w[0] - e[0]) / len;
  const uy = (w[1] - e[1]) / len;
  const hx = w[0] + ux * 26;
  const hy = w[1] + uy * 26;
  const ang = (Math.atan2(uy, ux) * 180) / Math.PI;
  return (
    <g filter="url(#pshS)">
      <path d={d} fill="none" stroke={masked ? HOOD.rim : C.rim} strokeWidth={48} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={masked ? HOOD.arm : C.arm} strokeWidth={43} strokeLinecap="round" strokeLinejoin="round" />
      {/* манжета */}
      <line x1={w[0] - ux * 5} y1={w[1] - uy * 5} x2={w[0] + ux * 4} y2={w[1] + uy * 4} stroke={masked ? HOOD.knitHi : C.knitHi} strokeWidth={43} strokeLinecap="round" />
      {/* кисть: ладонь + большой палец (+ указательный) */}
      {thumb && (
        // «класс»: кулак вертикально, четыре пальца поджаты (складки к зрителю), большой палец вверх
        <g transform={`translate(${w[0] + ux * 22} ${w[1] + uy * 22})`}>
          <rect x={-6} y={-62} width={20} height={44} rx={10} fill={C.skin} stroke={C.skin2} strokeWidth={2} transform="rotate(-8 4 -40)" />
          <rect x={-26} y={-24} width={52} height={48} rx={16} fill={C.skin} stroke={C.skin2} strokeWidth={2} />
          {[-10, 2, 14].map((dy, i) => (
            <path key={i} d={`M${-20 * side} ${dy} L${4 * side} ${dy}`} stroke={C.skin2} strokeWidth={2.6} strokeLinecap="round" />
          ))}
        </g>
      )}
      <g transform={`translate(${hx} ${hy}) rotate(${ang})`} opacity={thumb ? 0 : 1}>
        {finger ? (
          // указательный жест: кулак, остальные пальцы поджаты (видны костяшки), указательный вытянут по краю
          // со стороны большого пальца, большой палец прижат сверху — без «среднего пальца»
          <g>
            <rect x={6} y={-19 * side - 8} width={52} height={16} rx={8} fill={C.skin} stroke={C.skin2} strokeWidth={2} />
            <ellipse cx={2} cy={2 * side} rx={26} ry={23} fill={C.skin} stroke={C.skin2} strokeWidth={2} />
            {[-2, 9, 20].map((dy, i) => (
              <circle key={i} cx={22} cy={dy * side} r={7.5} fill={C.skin} stroke={C.skin2} strokeWidth={2} />
            ))}
            <ellipse cx={8} cy={-10 * side} rx={14} ry={7} fill={C.skin} stroke={C.skin2} strokeWidth={2} transform={`rotate(${-8 * side} 8 ${-10 * side})`} />
          </g>
        ) : (
          <>
            <ellipse cx={4} cy={-19 * side} rx={12} ry={8.5} fill={C.skin} stroke={C.skin2} strokeWidth={2} transform={`rotate(${-28 * side} 4 ${-19 * side})`} />
            <ellipse cx={4} cy={0} rx={27} ry={24} fill={C.skin} stroke={C.skin2} strokeWidth={2} />
          </>
        )}
      </g>
    </g>
  );
};

const Eye: React.FC<{ x: number; y: number; blink: number; look: number; side: 1 | -1 }> = ({ x, y, blink, look, side }) =>
  blink > 0.6 ? (
    <path d={`M${x - 12} ${y} Q${x} ${y + 7} ${x + 12} ${y}`} fill="none" stroke={C.hair} strokeWidth={4} strokeLinecap="round" />
  ) : (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={look * 3} cy={0} rx={8.6} ry={8.4 * (1 - 0.55 * blink)} fill="#1D1613" />
      <circle cx={look * 3 + 2.8} cy={-3} r={2.5} fill="#FFFFFF" />
      {/* верхнее веко — тонкая линия, чуть длиннее к виску */}
      <path d={`M${-12 * side} -6 Q0 -13 ${15 * side} -3`} fill="none" stroke={C.hair} strokeWidth={3.4} strokeLinecap="round" />
    </g>
  );

export const PaperHero: React.FC<{ x: number; y: number; scale?: number; pose?: PaperPose; flip?: boolean }> = ({
  x,
  y,
  scale = 1,
  pose = {},
  flip = false,
}) => {
  const { wave = 0, wavePhase = 0, point = 0, thumb = 0, blink = 0, talk = 0, tilt = 0, look = 0, masked = false, walk = 0, walkPhase = 0, blank = false, earbuds = true } = pose;
  const step = Math.sin(walkPhase) * walk;
  const knit = masked ? HOOD.knit : C.knit;
  const knitHi = masked ? HOOD.knitHi : C.knitHi;

  // Руки: плечо → локоть → запястье
  const sR: P2 = [106, 308];
  const eR = mix([92, 428], [44, 378], wave);
  const swing = Math.sin(wavePhase) * 0.22 * wave;
  const wR0 = mix([96, 532], [34, 262], wave);
  const dx = wR0[0] - eR[0];
  const dy = wR0[1] - eR[1];
  const wR1: P2 = [eR[0] + dx * Math.cos(swing) - dy * Math.sin(swing), eR[1] + dx * Math.sin(swing) + dy * Math.cos(swing)];
  // взмах рук при ходьбе — вокруг плеча, в противофазе с ногами
  const rotAbout = (p: P2, c: P2, a: number): P2 => [c[0] + (p[0] - c[0]) * Math.cos(a) - (p[1] - c[1]) * Math.sin(a), c[1] + (p[0] - c[0]) * Math.sin(a) + (p[1] - c[1]) * Math.cos(a)];
  const armSw = 0.09 * step * (1 - Math.max(wave, point, thumb));
  const eRw = rotAbout(eR, sR, armSw);
  const wR: P2 = rotAbout(wR1, sR, armSw);
  const sL: P2 = [294, 308];
  const eL0 = thumb > point ? mix([308, 428], [362, 440], thumb) : mix([308, 428], [352, 356], point);
  const wL0 = thumb > point ? mix([304, 532], [356, 352], thumb) : mix([304, 532], [404, 276], point);
  const eL = rotAbout(eL0, [294, 308], -armSw);
  const wL = rotAbout(wL0, [294, 308], -armSw);

  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale}) translate(-200 ${-GROUND})`}>
      {/* ноги и обувь (при ходьбе — каждая нога качается вокруг бедра) */}
      {[
        // ходьба, вид спереди: нога поднимается (колено вверх) и чуть отходит в сторону шага; другая стоит
        { leg: "M114 552 L196 552 L191 850 L130 850 Z", shoe: 100, hip: 155, lift: Math.max(0, step) * 22, a: 3 * Math.max(0, step) },
        { leg: "M204 552 L286 552 L270 850 L209 850 Z", shoe: 201, hip: 245, lift: Math.max(0, -step) * 22, a: -3 * Math.max(0, -step) },
      ].map((L, i) => (
        <g key={i} transform={`translate(0 ${-L.lift}) rotate(${L.a} ${L.hip} 556)`}>
          <g filter="url(#pshS)">
            <path d={L.leg} fill={C.pants} stroke={C.pants} strokeWidth={10} strokeLinejoin="round" />
          </g>
          <g filter="url(#pshS)">
            <rect x={L.shoe} y={842} width={99} height={48} rx={21} fill={C.shoe} />
            <rect x={L.shoe} y={878} width={99} height={12} rx={6} fill={C.sole} />
          </g>
        </g>
      ))}
      {/* водолазка */}
      <g filter="url(#psh)">
        <path d="M94 322 Q94 276 152 270 L248 270 Q306 276 306 322 L298 556 Q200 572 102 556 Z" fill={knit} />
      </g>
      <path d="M102 540 Q200 556 298 540 L298 558 Q200 574 102 558 Z" fill={knitHi} />
      {masked && (
        <g>
          {/* молния и карман-кенгуру худи */}
          <path d="M200 290 L200 552" stroke="#7C7C84" strokeWidth={3} />
          <path d="M136 452 Q200 440 264 452 L270 520 Q200 530 130 520 Z" fill={HOOD.knitHi} opacity={0.7} />
        </g>
      )}
      {/* шея и ворот */}
      <rect x={174} y={214} width={52} height={58} fill={C.skin2} />
      {!masked && (
        <>
          <g filter="url(#pshS)">
            <rect x={154} y={236} width={92} height={50} rx={18} fill={C.knitHi} />
          </g>
          <path d="M164 262 Q200 273 236 262" fill="none" stroke={C.knit} strokeWidth={3} strokeLinecap="round" />
        </>
      )}
      {/* руки */}
      <Arm s={sR} e={eRw} w={wR} side={-1} masked={masked} />
      <Arm s={sL} e={eL} w={wL} side={1} finger={point > 0.5 && thumb <= point} thumb={thumb > 0.5 && thumb > point} masked={masked} />
      {/* голова (крупнее тела — как у бумажной куклы) */}
      <g transform={`rotate(${tilt} 200 250) translate(200 246) scale(1.2) translate(-200 -246)`}>
        {masked && (
          // капюшон сзади: большой, лежит на плечах
          <g filter="url(#psh)">
            <path d="M96 262 Q78 34 200 24 Q322 34 304 262 Q252 292 200 294 Q148 292 96 262 Z" fill={HOOD.hood} />
          </g>
        )}
        <g filter="url(#psh)">
          {!masked && <ellipse cx={128} cy={166} rx={12} ry={19} fill={C.skin2} />}
          {!masked && <ellipse cx={272} cy={166} rx={12} ry={19} fill={C.skin2} />}
          <path d="M130 122 Q130 58 200 58 Q270 58 270 122 L270 170 Q268 216 236 234 Q200 250 164 234 Q132 216 130 170 Z" fill={C.skin} />
        </g>
        {/* короткие виски */}
        <path d="M126 116 L139 106 L140 148 Q134 157 128 148 Z" fill={C.fade} />
        <path d="M274 116 L261 106 L260 148 Q266 157 272 148 Z" fill={C.fade} />
        {/* лицо */}
        {!blank && (<>
        <circle cx={155} cy={194} r={12} fill={C.blush} opacity={0.36} />
        <circle cx={245} cy={194} r={12} fill={C.blush} opacity={0.36} />
        <path d="M155 137 Q171 130 188 135" fill="none" stroke={C.hair} strokeWidth={7} strokeLinecap="round" />
        <path d="M212 135 Q229 130 245 137" fill="none" stroke={C.hair} strokeWidth={7} strokeLinecap="round" />
        <Eye x={172} y={160} blink={blink} look={look} side={-1} />
        <Eye x={228} y={160} blink={blink} look={look} side={1} />
        <path d="M193 183 Q200 192 207 183" fill="none" stroke={C.skin2} strokeWidth={4.5} strokeLinecap="round" />
        {talk < 0.15 ? (
          <path d="M182 207 Q200 223 218 207" fill="none" stroke={C.lip} strokeWidth={4.5} strokeLinecap="round" />
        ) : (
          <ellipse cx={200} cy={212} rx={13} ry={3 + 9 * talk} fill="#7A3527" />
        )}
        </>)}
        {masked && (
          <g>
            {/* маска: от-под глаз до подбородка */}
            <g filter="url(#pshS)">
              <path d="M128 178 Q200 190 272 178 L270 188 Q268 220 236 238 Q200 254 164 238 Q132 220 130 188 Z" fill={HOOD.mask} />
            </g>
            {talk > 0.15 && <path d={`M186 ${214 + 3 * talk} Q200 ${222 + 6 * talk} 214 ${214 + 3 * talk}`} fill="none" stroke={HOOD.mask2} strokeWidth={5} strokeLinecap="round" />}
            {/* шапка: натянута до бровей */}
            <g filter="url(#pshS)">
              <path d="M124 134 Q120 52 200 50 Q280 52 276 134 Q200 124 124 134 Z" fill={HOOD.mask} />
            </g>
            <path d="M128 126 Q200 116 272 126" fill="none" stroke={HOOD.mask2} strokeWidth={4} />
            {/* край капюшона вокруг лица */}
            <g filter="url(#pshS)">
              <path d="M112 250 Q100 54 200 40 Q300 54 288 250" fill="none" stroke={HOOD.hood} strokeWidth={26} strokeLinecap="round" />
            </g>
            <path d="M126 246 Q116 70 200 56 Q284 70 274 246" fill="none" stroke={HOOD.hood2} strokeWidth={5} strokeLinecap="round" opacity={0.8} />
          </g>
        )}
        {!masked && (<>
        {/* волосы: верхний слой с объёмом и неровной чёлкой */}
        <g filter="url(#pshS)">
          <path
            d="M123 124 C112 74 140 42 166 41 Q175 28 188 38 Q199 24 212 36 Q225 26 235 41 C262 44 290 74 277 124 L269 121 Q262 103 252 111 Q243 95 232 109 Q221 95 210 110 Q198 96 186 110 Q174 95 163 109 Q152 97 142 111 Q134 106 131 121 Z"
            fill={C.hair}
          />
        </g>
        {/* пряди — второй слой бумаги */}
        <g filter="url(#pshXS)" fill={C.hair2}>
          <path d="M152 82 Q170 50 196 66 Q172 66 152 82 Z" />
          <path d="M198 64 Q222 44 246 70 Q222 60 198 64 Z" />
          <path d="M170 98 Q192 72 220 88 Q194 84 170 98 Z" />
        </g>
        {/* наушники */}
        {earbuds && <circle cx={126} cy={171} r={6.8} fill="#0D0D0F" />}
        {earbuds && <circle cx={274} cy={171} r={6.8} fill="#0D0D0F" />}
        </>)}
      </g>
      {/* провод наушников */}
      {tilt === 0 && !masked && earbuds && (
        <g filter="url(#pshXS)" fill="none" stroke={C.wire} strokeWidth={2.8} strokeLinecap="round">
          <path d="M111 163 C108 236 172 280 197 344" />
          <path d="M289 163 C292 236 228 280 203 344" />
          <path d="M200 350 L200 430" />
          <rect x={194.5} y={339} width={11} height={15} rx={4} fill={C.wire} stroke="none" />
        </g>
      )}
    </g>
  );
};
