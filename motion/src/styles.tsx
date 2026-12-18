// Стилдер. Ар бир стиль — субтитр, чоң сөз жана толук экран карта үчүн өз көрүнүшү.
// «sary» — негизги стиль, Montage.tsx'те. Бул жерде калганы: coach, glass, neon, krasota, mult, paper.
// Түс — palette.ts (accent жана pal ушул жерге Montage.tsx'тен келет).
import React from 'react';
import {AbsoluteFill, Easing, interpolate, spring} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as loadOswald} from '@remotion/google-fonts/Oswald';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadInterTight} from '@remotion/google-fonts/InterTight';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadBadScript} from '@remotion/google-fonts/BadScript';
import {loadFont as loadCaveat} from '@remotion/google-fonts/Caveat';
import type {Pal} from './palette';
import type {Look} from './mult/hero';
import {MultScene} from './mult';

const SUB = {subsets: ['cyrillic', 'cyrillic-ext', 'latin'] as ('cyrillic' | 'cyrillic-ext' | 'latin')[]};
const MONT = loadMontserrat('normal', {weights: ['800'], ...SUB}).fontFamily;
const OSW = loadOswald('normal', {weights: ['700'], ...SUB}).fontFamily;
const INTER = loadInter('normal', {weights: ['700', '800'], ...SUB}).fontFamily;
const TIGHT = loadInterTight('normal', {weights: ['600'], ...SUB}).fontFamily;
const CORM = loadCormorant('italic', {weights: ['600'], ...SUB}).fontFamily;
const BAD = loadBadScript('normal', {weights: ['400'], ...SUB}).fontFamily;
const CAVEAT = loadCaveat('normal', {weights: ['700'], ...SUB}).fontFamily;

const H = 1920;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

type Word = {w: string; s: number; e: number};
type Ev = {t: number; d?: number; text?: string; sub?: string; line3?: string; y?: number};
type P = {accent: string; subY: number; subs: string; words: Word[]};
export type SubProps = {p: P; t: number; fps: number; accent: string; pal: Pal};
export type EvProps = {e: Ev; p: P; t: number; fps: number; accent: string; pal: Pal; look: Look};
export type StyleKit = {
	accent: string; // стилдин өз түсү (колдонуучу башка түс сурабаса)
	zoom: [number, number]; // негизги план / кесимдеги план
	Subtitle: React.FC<SubProps>;
	Big: React.FC<EvProps>;
	Title: React.FC<EvProps>;
	Overlay?: React.FC;
};

const end = (e: Ev) => e.t + (e.d ?? 1);
const fadeEdges = (e: Ev, t: number, fps: number, inF = 3, outF = 3) =>
	Math.min(interpolate((t - e.t) * fps, [0, inF], [0, 1], clamp), interpolate((end(e) - t) * fps, [0, outF], [0, 1], clamp));

function currentWord(p: P, t: number) {
	if (p.subs === 'none') return -1;
	let i = -1;
	for (let k = 0; k < p.words.length; k++) if (p.words[k].s <= t) i = k;
	if (i < 0) return -1;
	const next = p.words[i + 1];
	if ((next && t >= next.s) || t > p.words[i].e + 0.6) return -1;
	return i;
}
const fit = (text: string, max: number, width: number, k: number) => Math.min(max, width / Math.max(1, text.length * k));

// ═════════ 2. КОУЧ: чоң сөздөр стопка менен баштын үстүндө, ак экран «СӨЗ + кызыл ?» ═════════
const glowDark = '0 6px 30px rgba(0,0,0,0.55), 0 2px 6px rgba(0,0,0,0.5)';
const coach: StyleKit = {
	accent: '#F5D24F',
	zoom: [1.08, 1.16],
	Subtitle: ({p, t, fps, accent}) => {
		const i = currentWord(p, t);
		if (i < 0) return null;
		const w = p.words[i];
		const text = w.w.toUpperCase();
		const s = interpolate((t - w.s) * fps, [0, 3], [0.85, 1], {...clamp, easing: ease});
		return (
			<div style={{position: 'absolute', left: 70, right: 70, top: p.subY * H, textAlign: 'center', fontFamily: MONT, fontWeight: 800,
				fontSize: fit(text, 66, 900, 0.68), color: accent, textShadow: glowDark, transform: `scale(${s})`}}>
				{text}
			</div>
		);
	},
	Big: ({e, t, fps, accent}) => {
		const f = (t - e.t) * fps;
		const a = spring({frame: f, fps, config: {damping: 12, stiffness: 260}, from: 0.6, to: 1});
		const b = spring({frame: f - 3, fps, config: {damping: 12, stiffness: 260}, from: 0.6, to: 1});
		const top = (e.sub ?? '').toUpperCase();
		const main = (e.text ?? '').toUpperCase();
		return (
			<div style={{position: 'absolute', left: 50, right: 50, top: (e.y ?? 0.068) * H, textAlign: 'center', fontFamily: OSW, fontWeight: 700,
				lineHeight: 0.92, opacity: fadeEdges(e, t, fps, 1, 3), textShadow: glowDark}}>
				{top ? <div style={{fontSize: fit(top, 115, 960, 0.6), color: '#fff', transform: `scale(${a})`}}>{top}</div> : null}
				<div style={{fontSize: fit(main, 205, 940, 0.6), color: accent, transform: `scale(${f >= 3 ? b : 0})`}}>{main}</div>
			</div>
		);
	},
	Title: ({e, t, fps}) => {
		const text = (e.text ?? '').toUpperCase();
		const q = text.endsWith('?');
		const body = q ? text.slice(0, -1) : text;
		const s = spring({frame: (t - e.t) * fps, fps, config: {damping: 14, stiffness: 240}, from: 1.25, to: 1});
		return (
			<AbsoluteFill style={{background: '#fff', justifyContent: 'center', alignItems: 'center', opacity: fadeEdges(e, t, fps, 1, 2)}}>
				<div style={{textAlign: 'center', transform: `scale(${s})`, padding: '0 60px'}}>
					<div style={{fontFamily: OSW, fontWeight: 700, fontSize: fit(text, 230, 940, 0.52), lineHeight: 1, color: '#111', whiteSpace: 'pre-line'}}>
						{body}
						{q ? <span style={{color: '#E53935'}}>?</span> : null}
					</div>
					{e.sub ? <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 56, color: '#111', marginTop: 24, opacity: 0.75}}>{e.sub}</div> : null}
				</div>
			</AbsoluteFill>
		);
	},
};

// ═════════ 3. СТЕКЛО: айнек плашкалар, Inter, сөздөр бүдөмүктөн чыгат ═════════
const glassBox: React.CSSProperties = {
	background: 'rgba(30,30,30,0.28)',
	backdropFilter: 'blur(22px) saturate(1.5)',
	WebkitBackdropFilter: 'blur(22px) saturate(1.5)',
	border: '1.5px solid rgba(255,255,255,0.35)',
	boxShadow: '0 20px 60px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.35)',
};
const glass: StyleKit = {
	accent: '#4FC3F7',
	zoom: [1.07, 1.14],
	Subtitle: ({p, t, fps}) => {
		const i = currentWord(p, t);
		if (i < 0) return null;
		const a0 = i - (i % 3);
		const chunk = p.words.slice(a0, Math.min(p.words.length, a0 + 3)).filter((w, k) => a0 + k <= i);
		const plate = spring({frame: (t - p.words[a0].s) * fps, fps, config: {damping: 16, stiffness: 220}});
		return (
			<div style={{position: 'absolute', left: 0, right: 0, top: p.subY * H, display: 'flex', justifyContent: 'center'}}>
				<div style={{...glassBox, borderRadius: 34, padding: '18px 34px', display: 'flex', gap: 18, transform: `scale(${0.9 + 0.1 * plate})`,
					fontFamily: INTER, fontWeight: 800, fontSize: 60, color: '#fff', maxWidth: 940}}>
					{chunk.map((w, k) => {
						const f = (t - w.s) * fps;
						const blur = interpolate(f, [0, 5], [14, 0], clamp);
						const dy = interpolate(f, [0, 5], [16, 0], {...clamp, easing: ease});
						return (
							<span key={k} style={{filter: `blur(${blur}px)`, transform: `translateY(${dy}px)`, display: 'inline-block',
								opacity: a0 + k === i ? 1 : 0.6}}>
								{w.w}
							</span>
						);
					})}
				</div>
			</div>
		);
	},
	Big: ({e, t, fps, accent}) => {
		const f = (t - e.t) * fps;
		const s = spring({frame: f, fps, config: {damping: 15, stiffness: 230}, from: 0.8, to: 1});
		const blur = interpolate(f, [0, 6], [20, 0], clamp);
		const main = (e.text ?? '').toUpperCase();
		return (
			<div style={{position: 'absolute', left: 0, right: 0, top: (e.y ?? 0.42) * H, display: 'flex', justifyContent: 'center',
				opacity: fadeEdges(e, t, fps, 2, 3)}}>
				<div style={{...glassBox, borderRadius: 48, padding: '30px 56px 36px', textAlign: 'center', transform: `scale(${s})`, filter: `blur(${blur}px)`}}>
					{e.sub ? <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 46, color: accent, marginBottom: 6}}>{e.sub}</div> : null}
					<div style={{fontFamily: OSW, fontWeight: 700, fontSize: fit(main, 190, 860, 0.52), lineHeight: 1, color: '#fff'}}>{main}</div>
				</div>
			</div>
		);
	},
	Title: ({e, t, fps, accent}) => {
		const f = (t - e.t) * fps;
		const s = spring({frame: f, fps, config: {damping: 16, stiffness: 200}, from: 0.85, to: 1});
		return (
			<AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', opacity: fadeEdges(e, t, fps, 5, 4)}}>
				<div style={{...glassBox, borderRadius: 56, padding: '56px 64px', textAlign: 'center', transform: `scale(${s})`, maxWidth: 900}}>
					<div style={{fontFamily: INTER, fontWeight: 800, fontSize: fit(e.text ?? '', 120, 780, 0.6), lineHeight: 1.05, color: '#fff', whiteSpace: 'pre-line'}}>
						{e.text}
					</div>
					{e.sub ? <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 54, color: accent, marginTop: 20}}>{e.sub}</div> : null}
				</div>
			</AbsoluteFill>
		);
	},
};

// ═════════ 4. НЕОН: кызыл неон, каллиграфия, кадр караңгыраак ═════════
const neonGlow = (c: string) => `0 0 6px #fff, 0 0 14px ${c}, 0 0 30px ${c}, 0 0 60px ${c}, 0 0 90px ${c}`;
const flicker = (f: number) => (f < 0 ? 0 : f < 1 ? 1 : f < 2 ? 0.25 : f < 3 ? 1 : f < 4 ? 0.5 : 1);
const neon: StyleKit = {
	accent: '#FF2D2D',
	zoom: [1.08, 1.15],
	Overlay: () => (
		<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.62) 100%)'}} />
	),
	Subtitle: ({p, t, fps, accent}) => {
		const i = currentWord(p, t);
		if (i < 0) return null;
		const w = p.words[i];
		const text = w.w.toUpperCase();
		return (
			<div style={{position: 'absolute', left: 70, right: 70, top: p.subY * H, textAlign: 'center', fontFamily: MONT, fontWeight: 800,
				fontSize: fit(text, 84, 900, 0.68), color: '#fff', textShadow: neonGlow(accent), opacity: flicker((t - w.s) * fps)}}>
				{text}
			</div>
		);
	},
	Big: ({e, t, fps, accent}) => {
		const f = (t - e.t) * fps;
		const main = e.text ?? '';
		return (
			<div style={{position: 'absolute', left: 40, right: 40, top: (e.y ?? 0.5) * H, textAlign: 'center', opacity: flicker(f) * fadeEdges(e, t, fps, 1, 3)}}>
				{e.sub ? <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 52, color: '#fff', textShadow: neonGlow(accent), marginBottom: 4}}>{e.sub.toUpperCase()}</div> : null}
				<div style={{fontFamily: CAVEAT, fontWeight: 700, fontSize: fit(main, 230, 980, 0.42), lineHeight: 1, color: '#fff', textShadow: neonGlow(accent)}}>
					{main}
				</div>
			</div>
		);
	},
	Title: ({e, t, fps, accent}) => {
		const f = (t - e.t) * fps;
		return (
			<AbsoluteFill style={{background: 'rgba(0,0,0,0.72)', justifyContent: 'center', alignItems: 'center', opacity: fadeEdges(e, t, fps, 2, 3)}}>
				<div style={{textAlign: 'center', opacity: flicker(f - 2)}}>
					<div style={{fontFamily: CAVEAT, fontWeight: 700, fontSize: fit(e.text ?? '', 220, 960, 0.42), lineHeight: 1, color: '#fff',
						textShadow: neonGlow(accent), whiteSpace: 'pre-line'}}>{e.text}</div>
					<div style={{margin: '26px auto 0', width: 420, height: 8, borderRadius: 8, background: '#fff', boxShadow: neonGlow(accent)}} />
					{e.sub ? <div style={{fontFamily: MONT, fontWeight: 800, fontSize: 54, color: '#fff', textShadow: neonGlow(accent), marginTop: 30}}>{e.sub}</div> : null}
				</div>
			</AbsoluteFill>
		);
	},
};

// ═════════ 5. КРАСОТА: 3 шрифт (Inter Tight / Cormorant курсив / Bad Script сары), жумшак наезд ═════════
const softShadow = '0 4px 22px rgba(0,0,0,0.45)';
const Stack: React.FC<{e: Ev; accent: string; align?: 'center' | 'left'}> = ({e, accent, align = 'center'}) => (
	<div style={{textAlign: align, textShadow: softShadow, color: '#fff'}}>
		{e.sub ? <div style={{fontFamily: TIGHT, fontWeight: 600, fontSize: 50, letterSpacing: 1}}>{e.sub}</div> : null}
		<div style={{fontFamily: CORM, fontStyle: 'italic', fontWeight: 600, fontSize: fit(e.text ?? '', 135, 940, 0.45), lineHeight: 1}}>{e.text}</div>
		{e.line3 ? <div style={{fontFamily: BAD, fontSize: 70, color: accent, marginTop: 4}}>{e.line3}</div> : null}
	</div>
);
const krasota: StyleKit = {
	accent: '#F5D24F',
	zoom: [1.06, 1.13],
	Subtitle: ({p, t}) => {
		const i = currentWord(p, t);
		if (i < 0) return null;
		const text = p.words[i].w;
		return (
			<div style={{position: 'absolute', left: 90, right: 90, top: (p.subY - 0.02) * H, textAlign: 'center', fontFamily: TIGHT, fontWeight: 600,
				fontSize: fit(text, 70, 880, 0.6), color: '#fff', textShadow: softShadow}}>
				{text}
			</div>
		);
	},
	Big: ({e, t, fps, accent}) => (
		<div style={{position: 'absolute', left: 60, right: 60, top: (e.y ?? 0.065) * H, opacity: fadeEdges(e, t, fps, 1, 3)}}>
			<Stack e={e} accent={accent} />
		</div>
	),
	Title: ({e, t, fps, accent}) => (
		<AbsoluteFill style={{background: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', opacity: fadeEdges(e, t, fps, 4, 4)}}>
			<Stack e={{...e, sub: e.sub, line3: e.line3}} accent={accent} />
		</AbsoluteFill>
	),
};

// ═════════ 6. МУЛЬТ: Oswald + кара контур, «кулап түшкөн» сөздөр, толук экран — мульт сахна ═════════
const multStroke = (px: number, ink: string): React.CSSProperties => ({WebkitTextStroke: `${px}px ${ink}`, paintOrder: 'stroke fill', textShadow: `0 ${px * 0.8}px 0 ${ink}`});
const mult: StyleKit = {
	accent: '#B794F6',
	zoom: [1.08, 1.15],
	Subtitle: ({p, t, fps, accent, pal}) => {
		const i = currentWord(p, t);
		if (i < 0) return null;
		const w = p.words[i];
		const text = w.w.toUpperCase();
		const f = (t - w.s) * fps;
		const sy = interpolate(f, [0, 2, 4, 6], [0.6, 1.15, 0.94, 1], clamp);
		const size = fit(text, 104, 900, 0.5);
		const key = text.length >= 6 || /\d/.test(text);
		return (
			<div style={{position: 'absolute', left: 70, right: 70, top: p.subY * H, textAlign: 'center', fontFamily: OSW, fontWeight: 700, fontSize: size,
				color: key ? accent : '#fff', transform: `scaleY(${sy}) rotate(-2deg)`, transformOrigin: '50% 100%', ...multStroke(Math.round(size * 0.1), pal.ink)}}>
				{text}
			</div>
		);
	},
	Big: ({e, t, fps, accent, pal}) => {
		const f = (t - e.t) * fps;
		const drop = interpolate(f, [0, 6, 9, 12], [-420, 20, -8, 0], {...clamp, easing: Easing.out(Easing.quad)});
		const sy = interpolate(f, [5, 7, 11], [1, 0.8, 1], clamp);
		const main = (e.text ?? '').toUpperCase();
		const size = fit(main, 230, 940, 0.5);
		return (
			<div style={{position: 'absolute', left: 50, right: 50, top: (e.y ?? 0.1) * H, textAlign: 'center', opacity: fadeEdges(e, t, fps, 1, 3)}}>
				<div style={{fontFamily: OSW, fontWeight: 700, fontSize: size, lineHeight: 1, color: accent, transform: `translateY(${drop}px) scaleY(${sy}) rotate(-3deg)`,
					transformOrigin: '50% 100%', ...multStroke(Math.round(size * 0.06), pal.ink)}}>{main}</div>
				{e.sub ? <div style={{fontFamily: CAVEAT, fontWeight: 700, fontSize: 80, color: '#fff', transform: 'rotate(-4deg)', textShadow: `0 4px 0 ${pal.ink}`}}>{e.sub}</div> : null}
			</div>
		);
	},
	Title: ({e, t, fps, pal, look}) => (
		<MultScene e={{type: 'scene', t: e.t, d: e.d, kind: 'hero', mode: 'full', text: e.text, sub: e.sub, pose: 'point'}} t={t} fps={fps} pal={pal} look={look} />
	),
};

// ═════════ 7. БУМАГА: кагаз плашкалар, скотч, субтитр кара плашкада (сүрөт — paper.tsx) ═════════
const PW = '#FFFDF7';
const paperShadow = '0 3px 4px rgba(10,22,40,0.28), 0 14px 26px rgba(10,22,40,0.2)';
const PaperNote: React.FC<{text: string; sub?: string; pal: Pal; size: number; rot: number; s: number}> = ({text, sub, pal, size, rot, s}) => (
	<div style={{position: 'relative', display: 'inline-block', background: PW, borderRadius: 18, padding: '30px 50px 34px', boxShadow: paperShadow,
		transform: `rotate(${rot}deg) scale(${s})`}}>
		<div style={{position: 'absolute', left: '50%', top: -18, width: 190, height: 38, background: pal.a, opacity: 0.8, transform: 'translateX(-50%) rotate(-4deg)'}} />
		<div style={{fontFamily: OSW, fontWeight: 700, fontSize: size, lineHeight: 1, color: pal.ink, whiteSpace: 'pre-line'}}>{text}</div>
		{sub ? <div style={{fontFamily: CAVEAT, fontWeight: 700, fontSize: 64, color: pal.deep, marginTop: 8}}>{sub}</div> : null}
	</div>
);
const paperPop = (f: number) => interpolate(f, [0, 5, 8, 10], [0, 1.1, 0.97, 1], clamp);
const paper: StyleKit = {
	accent: '#4FC3F7',
	zoom: [1.03, 1.07],
	Subtitle: ({p, t, pal}) => {
		const i = currentWord(p, t);
		if (i < 0) return null;
		const text = p.words[i].w;
		return (
			<div style={{position: 'absolute', left: 90, width: 790, top: 1400, display: 'flex', justifyContent: 'center'}}>
				<div style={{background: pal.ink, color: PW, fontFamily: MONT, fontWeight: 800, fontSize: fit(text, 58, 700, 0.62), padding: '12px 30px', borderRadius: 16,
					boxShadow: '0 6px 0 rgba(0,0,0,0.25)', transform: 'rotate(-1deg)'}}>{text}</div>
			</div>
		);
	},
	Big: ({e, t, fps, pal}) => {
		const main = (e.text ?? '').toUpperCase();
		return (
			<div style={{position: 'absolute', left: 0, right: 0, top: (e.y ?? 0.14) * H, textAlign: 'center', opacity: fadeEdges(e, t, fps, 1, 3)}}>
				<PaperNote text={main} sub={e.sub} pal={pal} size={fit(main, 190, 820, 0.5)} rot={-3} s={paperPop((t - e.t) * fps)} />
			</div>
		);
	},
	Title: ({e, t, fps, pal}) => (
		<AbsoluteFill style={{background: `${pal.light}EE`, justifyContent: 'center', alignItems: 'center', opacity: fadeEdges(e, t, fps, 3, 3)}}>
			<div style={{textAlign: 'center'}}>
				<PaperNote text={(e.text ?? '').toUpperCase()} sub={e.sub} pal={pal} size={fit(e.text ?? '', 150, 820, 0.5)} rot={-2} s={paperPop((t - e.t) * fps)} />
			</div>
		</AbsoluteFill>
	),
};

export const STYLES: Record<string, StyleKit> = {coach, glass, neon, krasota, mult, paper};
export const STYLE_NAMES: Record<string, string> = {
	sary: '1 · Сары',
	coach: '2 · Коуч',
	glass: '3 · Айнек (Стекло)',
	neon: '4 · Неон',
	krasota: '5 · Сулуулук (Красота)',
	mult: '6 · Мульт',
	paper: '7 · Кагаз (Бумага)',
};
