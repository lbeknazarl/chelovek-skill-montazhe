// «Бумага» стили: видеонун сүрөтү көрүнбөйт, үнү гана калат. Баары кагаздан кесилгендей (SVG): ачык фон,
// ылдыйда толкун катмарлар, кагаз каарман (жүзү жок), сахналар ошол эле scene окуялары менен.
import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {PaperDefs, wave, popv, HEAD} from './paper/kit';
import {PaperHero, PAPER_C} from './paper/Hero';
import {HAND} from './mult/hero';
import {ChatScreen, SceneEv, HeroLook} from './mult';
import type {Pal} from './palette';
import {Thing, Mark} from './things';

const MONT = loadMontserrat('normal', {weights: ['800'], subsets: ['cyrillic', 'cyrillic-ext', 'latin'] as ('cyrillic' | 'latin')[]}).fontFamily;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
const io = (t: number, a: number, b: number, f: number, to: number, e = ease) => interpolate(t, [a, b], [f, to], {...clamp, easing: e});
const sEnd = (e: SceneEv) => e.t + (e.d ?? 2);
const W = '#FFFDF7';

export function paperOutfit(h?: HeroLook) {
	if (!h) return;
	const lift = (c: string) => '#' + [1, 3, 5].map((i) => Math.min(255, parseInt(c.slice(i, i + 2), 16) + 18).toString(16).padStart(2, '0')).join('');
	if (h.coat) Object.assign(PAPER_C, {knit: h.coat, knitHi: lift(h.coat), arm: h.coat});
	if (h.pants) PAPER_C.pants = h.pants;
	if (h.hair) Object.assign(PAPER_C, {hair: h.hair, hair2: lift(h.hair)});
	if (h.skin) PAPER_C.skin = h.skin;
}

/* ── сахна: кагаз фон + толкундар ── */
export const Stage: React.FC<{t: number; pal: Pal; children?: React.ReactNode}> = ({t, pal, children}) => (
	<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
		<PaperDefs />
		<rect x={-200} y={-200} width={1480} height={2320} fill={pal.light} />
		<rect x={-200} y={-200} width={1480} height={2320} filter="url(#fibre)" style={{mixBlendMode: 'soft-light'}} opacity={0.5} />
		{[[150, 430, 170], [930, 300, 120], [880, 1150, 210], [120, 1240, 110]].map(([x, y, r], k) => (
			<circle key={k} cx={x} cy={y + Math.sin(t * 0.9 + k) * 10} r={r} fill={k % 2 ? pal.soft : W} filter="url(#pshS)" opacity={0.9} />
		))}
		{children}
		<g transform="translate(-810 0)">
			<path d={wave(1650, 34, 10, -40 + Math.sin(t * 0.7) * 8, 2700, 2500)} fill={pal.soft} filter="url(#psh)" />
			<path d={wave(1745, 28, 8, 90, 2700, 2500)} fill={pal.a} filter="url(#psh)" />
			<path d={wave(1835, 24, 12, -20, 2700, 2500)} fill={pal.deep} filter="url(#psh)" />
			<path d={wave(1900, 18, 10, 40, 2700, 2500)} fill={pal.ink} filter="url(#psh)" />
		</g>
	</svg>
);
const Grain: React.FC = () => (
	<svg width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
		<PaperDefs />
		<rect width={1080} height={1920} filter="url(#grain)" style={{mixBlendMode: 'overlay'}} opacity={0.28} />
	</svg>
);
/* сахналардын ортосундагы кагаз пердеси */
const Curtain: React.FC<{t: number; at: number; pal: Pal}> = ({t, at, pal}) => {
	if (t < at - 0.3 || t > at + 0.32) return null;
	const y = io(t, at - 0.3, at + 0.32, 1960, -2500, Easing.inOut(Easing.cubic));
	const edge = (yy: number, amp: number, ph: number, h: number) => {
		let d = `M-60 ${yy + h} L-60 ${yy}`;
		for (let i = 0; i < 6; i++) d += ` Q${-60 + i * 220 + 110 + ph} ${yy - amp * (i % 2 ? -1 : 1)} ${-60 + (i + 1) * 220} ${yy}`;
		return `${d} L1200 ${yy + h} Z`;
	};
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
			<PaperDefs />
			<path d={edge(y, 40, 0, 2300)} fill={pal.soft} filter="url(#psh)" />
			<path d={edge(y + 110, 34, 60, 2100)} fill={pal.a} filter="url(#psh)" />
			<path d={edge(y + 230, 30, -40, 1800)} fill={pal.deep} filter="url(#psh)" />
		</svg>
	);
};
const Card: React.FC<{x: number; y: number; w: number; h: number; rot?: number; s?: number; pal: Pal; children?: React.ReactNode}> = ({x, y, w, h, rot = 0, s = 1, pal, children}) => (
	<g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
		<rect x={-w / 2} y={-h / 2} width={w} height={h} rx={14} fill={W} filter="url(#psh)" />
		<rect x={-w * 0.22} y={-h / 2 - 16} width={w * 0.44} height={34} fill={pal.a} opacity={0.75} transform={`rotate(${-4 - rot * 0.5})`} />
		{children}
	</g>
);
const Check: React.FC<{s: number; pal: Pal}> = ({s, pal}) => (
	<g transform={`scale(${s})`} filter="url(#pshS)">
		<circle r={46} fill={pal.a} />
		<circle r={36} fill={pal.deep} />
		<path d="M-18 1 L-5 15 L20 -13" stroke={W} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
	</g>
);

/* ── сахналар ── */
const Title: React.FC<{e: SceneEv; t: number; pal: Pal}> = ({e, t, pal}) => {
	const letters = (e.text ?? '').toUpperCase().split('').filter((c) => c !== ' ');
	const n = letters.length, step = Math.min(148, 900 / Math.max(1, n));
	return (
		<>
			{letters.map((ch, i) => {
				const p = popv(t, e.t + 0.1 + i * 0.06, undefined, 0.32);
				return (
					<g key={i} transform={`translate(${540 + (i - (n - 1) / 2) * step} 380) rotate(${[-6, 4, -3, 5, -4, 3][i % 6]}) scale(${p * (step / 148)})`}>
						<rect x={-70} y={-110} width={140} height={196} rx={16} fill={i % 2 ? W : pal.soft} filter="url(#psh)" />
						<text y={58} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={170} fill={i % 2 ? pal.deep : pal.ink}>{ch}</text>
					</g>
				);
			})}
			{e.sub ? (
				<>
					<text x={540} y={590} textAnchor="middle" fontFamily={HAND} fontWeight={700} fontSize={96} fill={pal.deep} opacity={io(t, e.t + 0.45, e.t + 0.65, 0, 1)}>{e.sub}</text>
					<path d="M400 625 Q540 600 690 628" stroke={pal.a} strokeWidth={10} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={io(t, e.t + 0.6, e.t + 1.0, 1, 0)} />
				</>
			) : null}
		</>
	);
};
const Steps: React.FC<{e: SceneEv; t: number; pal: Pal}> = ({e, t, pal}) => {
	const items = e.items?.length ? e.items : ['1', '2', '3'];
	const N = items.length;
	const at = (k: number) => e.times?.[k] ?? e.t + 0.4 + (k * ((e.d ?? 2) - 0.6)) / N;
	const n = items.filter((_, k) => t >= at(k)).length;
	const gap = Math.min(243, 900 / N);
	return (
		<>
			<Card x={540} y={300} w={620} h={150} rot={-2} s={popv(t, e.t + 0.05)} pal={pal}>
				<text y={44} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={Math.min(120, 1100 / Math.max(1, (e.text ?? '').length + 4))} fill={pal.ink}>
					{(e.text ?? '').toUpperCase()} <tspan fill={pal.deep}>{n}/{N}</tspan>
				</text>
			</Card>
			{items.map((it, k) => {
				const x = 540 + (k - (N - 1) / 2) * gap, y = 640 + (k % 2 ? 26 : -10);
				const on = t >= at(k);
				return (
					<g key={k}>
						<Card x={x} y={y} w={Math.min(190, gap - 30)} h={240} rot={[-5, 3, -3, 5][k % 4]} s={popv(t, e.t + 0.12 + k * 0.06)} pal={pal}>
							<text y={-14} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={100} fill={on ? pal.deep : pal.soft}>{k + 1}</text>
							<text y={74} textAnchor="middle" fontFamily={MONT} fontWeight={800} fontSize={it.length > 7 ? 22 : 28} fill={pal.ink} opacity={0.75}>{it === String(k + 1) ? '' : it}</text>
						</Card>
						{on ? <g transform={`translate(${x + 70} ${y - 100})`}><Check s={popv(t, at(k), undefined, 0.3)} pal={pal} /></g> : null}
					</g>
				);
			})}
		</>
	);
};
const Done: React.FC<{e: SceneEv; t: number; pal: Pal}> = ({e, t, pal}) => (
	<g transform={`translate(540 520) rotate(-8) scale(${popv(t, e.t + 0.2, undefined, 0.3)})`}>
		<rect x={-330} y={-120} width={660} height={240} rx={24} fill={W} filter="url(#psh)" />
		<rect x={-300} y={-94} width={600} height={188} rx={18} fill="none" stroke={pal.deep} strokeWidth={12} />
		<text y={56} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={150} fill={pal.deep}>{(e.text ?? 'ДАЯР!').toUpperCase()}</text>
		{e.sub ? <text y={190} textAnchor="middle" fontFamily={HAND} fontWeight={700} fontSize={72} fill={pal.ink}>{e.sub}</text> : null}
	</g>
);
const Note: React.FC<{e: SceneEv; t: number; pal: Pal}> = ({e, t, pal}) =>
	e.text ? (
		<Card x={540} y={420} w={820} h={e.sub ? 300 : 200} rot={-2} s={popv(t, e.t + 0.1)} pal={pal}>
			<text y={e.sub ? -10 : 34} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={Math.min(110, 1500 / Math.max(1, e.text.length))} fill={pal.ink}>{e.text.toUpperCase()}</text>
			{e.sub ? <text y={90} textAnchor="middle" fontFamily={HAND} fontWeight={700} fontSize={70} fill={pal.deep}>{e.sub}</text> : null}
		</Card>
	) : null;

const IconP: React.FC<{e: SceneEv; t: number; pal: Pal}> = ({e, t, pal}) => {
	const d = e.d ?? 2;
	const k = io(t, e.t + 0.35, e.t + 0.35 + Math.min(0.8, d * 0.3), 0, 1, Easing.out(Easing.back(1.6)));
	const markAt = e.t + Math.min(d * 0.5, 1.0);
	return (
		<>
			{e.text ? (
				<Card x={540} y={300} w={Math.min(900, 120 + e.text.length * 62)} h={e.sub ? 230 : 160} rot={-2} s={popv(t, e.t + 0.05)} pal={pal}>
					<text y={e.sub ? -6 : 40} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={Math.min(110, 1300 / Math.max(1, e.text.length))} fill={pal.ink}>{e.text.toUpperCase()}</text>
					{e.sub ? <text y={78} textAnchor="middle" fontFamily={HAND} fontWeight={700} fontSize={64} fill={pal.deep}>{e.sub}</text> : null}
				</Card>
			) : null}
			<g transform={`translate(690 840) scale(${1.15 * popv(t, e.t + 0.15, undefined, 0.4)}) rotate(${Math.sin(t * 2) * 2})`}>
				<Thing name={e.icon ?? 'doc'} pal={pal} k={k} paper bad={e.mark === 'bad'} />
				{e.mark && t >= markAt ? <g transform="translate(120 -150)"><Mark ok={e.mark === 'ok'} s={popv(t, markAt, undefined, 0.3)} pal={pal} paper /></g> : null}
			</g>
		</>
	);
};
const VersusP: React.FC<{e: SceneEv; t: number; pal: Pal}> = ({e, t, pal}) => {
	const [a, b] = e.items?.length ? e.items : ['A', 'B'];
	const win = e.win ?? 0;
	const markAt = e.t + Math.min((e.d ?? 2) * 0.45, 1.0);
	const marked = t >= markAt;
	return (
		<>
			{[a, b].map((txt, i) => {
				const lose = marked && i !== win;
				return (
					<g key={i} opacity={lose ? 0.55 : 1}>
						<Card x={i ? 790 : 290} y={560} w={420} h={300} rot={i ? 4 : -4} s={popv(t, e.t + 0.1 + i * 0.15) * (lose ? 0.9 : 1)} pal={pal}>
							<text y={30} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={Math.min(110, 700 / Math.max(1, txt.length))} fill={pal.ink}>{txt.toUpperCase()}</text>
						</Card>
						{marked ? <g transform={`translate(${(i ? 790 : 290) + 170} 420)`}><Mark ok={i === win} s={popv(t, markAt + (i === win ? 0 : 0.2), undefined, 0.3)} pal={pal} paper /></g> : null}
					</g>
				);
			})}
			<text x={540} y={590} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={80} fill={pal.deep}>VS</text>
		</>
	);
};

/** Бүт ролик: фон + каарман + активдүү сахна + перде + субтитр кагаз плашкада */
export const PaperWorld: React.FC<{t: number; pal: Pal; scenes: SceneEv[]; word: string | null; heroOn: boolean}> = ({t, pal, scenes, word, heroOn}) => {
	const sc = scenes.find((e) => t >= e.t && t < sEnd(e));
	const kind = sc?.kind ?? 'idle';
	// каарман: сахна жок кезде ортодо, сахнада — четте кичине
	const side = kind === 'chat' || kind === 'steps' || kind === 'icon';
	const hx = side ? 230 : 540, hs = side ? 0.62 : kind === 'idle' ? 0.95 : 0.85;
	const wave = kind === 'title' && sc ? io(t, sc.t + 0.3, sc.t + 0.6, 0, 1) : 0;
	const thumb = kind === 'done' && sc ? io(t, sc.t + 0.2, sc.t + 0.5, 0, 1) : 0;
	const point = kind === 'chat' || kind === 'hero' || kind === 'icon' || kind === 'versus' ? 0.8 : 0;
	return (
		<AbsoluteFill style={{overflow: 'hidden'}}>
			<Stage t={t} pal={pal}>
				{sc && kind === 'title' ? <Title e={sc} t={t} pal={pal} /> : null}
				{sc && kind === 'steps' ? <Steps e={sc} t={t} pal={pal} /> : null}
				{sc && kind === 'done' ? <Done e={sc} t={t} pal={pal} /> : null}
				{sc && kind === 'hero' ? <Note e={sc} t={t} pal={pal} /> : null}
				{sc && kind === 'icon' ? <IconP e={sc} t={t} pal={pal} /> : null}
				{sc && kind === 'versus' ? <VersusP e={sc} t={t} pal={pal} /> : null}
				{heroOn ? (
					<>
						<ellipse cx={hx} cy={1560} rx={160 * hs} ry={22} fill={pal.ink} opacity={0.18} />
						<PaperHero x={hx} y={1560 + Math.sin(t * 2.2) * 3} scale={hs} pose={{blank: true, earbuds: false, wave, wavePhase: t * 9, thumb, point, tilt: Math.sin(t * 1.3) * 2}} />
					</>
				) : null}
			</Stage>
			{sc && kind === 'chat' ? (
				<div style={{position: 'absolute', left: 430, top: 230, transform: `rotate(3deg) scale(${popv(t, sc.t + 0.05, undefined, 0.4)})`, transformOrigin: '50% 100%'}}>
					<div style={{width: 520, height: 1060, borderRadius: 64, background: pal.ink, padding: 20, boxShadow: '0 30px 60px rgba(10,22,40,0.35)'}}>
						<div style={{position: 'relative', width: 480, height: 1020, borderRadius: 48, overflow: 'hidden', background: W}}>
							<ChatScreen e={sc} t={t} u={480 / 540} pal={pal} />
						</div>
					</div>
				</div>
			) : null}
			<Grain />
			{scenes.filter((e) => e.curtain !== false && e.t > 0.5).map((e, i) => <Curtain key={i} t={t} at={e.t} pal={pal} />)}
			{word ? (
				<div style={{position: 'absolute', left: 90, width: 790, top: 1430, display: 'flex', justifyContent: 'center'}}>
					<div style={{background: pal.ink, color: W, fontFamily: MONT, fontWeight: 800, fontSize: 58, padding: '12px 30px', borderRadius: 16,
						boxShadow: '0 6px 0 rgba(0,0,0,0.25)', transform: 'rotate(-1deg)'}}>{word}</div>
				</div>
			) : null}
		</AbsoluteFill>
	);
};
