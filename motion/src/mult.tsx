// «Мульт» стили: окуучунун видеосу ≈ 50 %, калганы — коддо тартылган мульт-сахналар, анын каарманы менен (жүзү жок).
// scene окуясы: {"type":"scene","t":..,"d":..,"kind":"title|steps|chat|done|hero","mode":"full|half|side", ...}
import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Hero, Look, HEAD, HAND, Boil} from './mult/hero';
import type {Pal} from './palette';
import {Thing, Mark} from './things';

const MONT = loadMontserrat('normal', {weights: ['800'], subsets: ['cyrillic', 'cyrillic-ext', 'latin'] as ('cyrillic' | 'latin')[]}).fontFamily;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
const io = (t: number, a: number, b: number, f: number, to: number, e = ease) => interpolate(t, [a, b], [f, to], {...clamp, easing: e});
const pop = (t: number, at: number, d = 0.35) => interpolate(t, [at, at + d * 0.6, at + d], [0, 1.12, 1], {...clamp, easing: Easing.out(Easing.quad)});

export type SceneEv = {
	type: 'scene'; t: number; d?: number; kind?: string; mode?: 'full' | 'half' | 'side'; text?: string; sub?: string;
	items?: string[]; times?: number[]; pose?: string; reply?: string; file?: string; curtain?: boolean;
	icon?: string; mark?: 'ok' | 'bad'; win?: number;
};
export type HeroLook = {skin?: string; hair?: string; coat?: string; inner?: string; pants?: string; hairStyle?: 'buzz' | 'quiff' | 'textured'; jacket?: 'parka' | 'leather'};
const dark = (h: string, k = 0.22) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');
export const lookOf = (h?: HeroLook): Look => {
	const coat = h?.coat ?? '#6B6F78';
	const skin = h?.skin ?? '#EDB48C';
	return {skin, skinShade: dark(skin, 0.12), hair: h?.hair ?? '#16110D', coat, coatShade: dark(coat), inner: h?.inner ?? '#151515',
		pants: h?.pants ?? '#24211D', hairStyle: h?.hairStyle ?? 'textured', jacket: h?.jacket ?? 'parka'};
};
const sEnd = (e: SceneEv) => e.t + (e.d ?? 2);

/* ── студиянын фону: палитранын түсү, жарык тилкеси, учкундар ── */
export const Studio: React.FC<{t: number; pal: Pal}> = ({t, pal}) => (
	<AbsoluteFill style={{background: `radial-gradient(ellipse 70% 45% at 50% 22%, ${pal.deep} 0%, ${pal.ink} 100%)`, overflow: 'hidden'}}>
		{[[160, 520, 260, 0.35], [920, 380, 300, 0.25], [780, 1500, 340, 0.2], [240, 1250, 220, 0.18]].map(([x, y, r, o], k) => (
			<div key={k} style={{position: 'absolute', left: x - r, top: y - r + Math.sin(t * 0.8 + k) * 14, width: r * 2, height: r * 2, borderRadius: '50%',
				background: k % 2 ? pal.deep : pal.a, opacity: o, filter: 'blur(70px)'}} />
		))}
		<div style={{position: 'absolute', left: 340, top: -200, width: 400, height: 1500, background: `linear-gradient(${pal.a}33, transparent 75%)`, transform: 'skewX(-8deg)', filter: 'blur(30px)'}} />
		{new Array(22).fill(0).map((_, k) => (
			<div key={k} style={{position: 'absolute', left: (k * 397) % 1080, top: ((k * 613) % 1700) + 100 - ((t * 18 + k * 30) % 200), width: 5, height: 5, borderRadius: 3,
				background: k % 3 ? pal.soft : pal.a, opacity: 0.35 + 0.3 * Math.sin(t * 2 + k)}} />
		))}
	</AbsoluteFill>
);

/* ── телефон + Claude чат ── */
const ClaudeMark: React.FC<{s: number; pal: Pal}> = ({s, pal}) => (
	<svg width={s} height={s} viewBox="-50 -50 100 100">
		<rect x="-50" y="-50" width="100" height="100" rx="26" fill={pal.deep} />
		{new Array(10).fill(0).map((_, i) => {
			const a = (i / 10) * Math.PI * 2 + 0.2, r = i % 2 ? 26 : 34;
			return <line key={i} x1={7 * Math.cos(a)} y1={7 * Math.sin(a)} x2={r * Math.cos(a)} y2={r * Math.sin(a)} stroke="#fff" strokeWidth="8" strokeLinecap="round" />;
		})}
	</svg>
);
export const Phone: React.FC<{w: number; pal: Pal; children?: React.ReactNode}> = ({w, pal, children}) => (
	<div style={{position: 'relative', width: w, height: w * 2.05, borderRadius: w * 0.14, background: '#0D0A14', border: `${w * 0.025}px solid #2A2238`,
		boxShadow: `0 ${w * 0.08}px ${w * 0.2}px #0009, 0 0 ${w * 0.25}px ${pal.a}55`}}>
		<div style={{position: 'absolute', inset: w * 0.035, borderRadius: w * 0.11, overflow: 'hidden', background: pal.light}}>{children}</div>
		<div style={{position: 'absolute', left: '50%', top: w * 0.055, width: w * 0.26, height: w * 0.065, borderRadius: w, background: '#0D0A14', transform: 'translateX(-50%)'}} />
	</div>
);
// u — масштаб (телефондун туурасы / 540)
export const ChatScreen: React.FC<{e: SceneEv; t: number; u: number; pal: Pal; stamp?: string}> = ({e, t, u, pal, stamp = 'ДАЯР!'}) => {
	const msg = e.text ?? '';
	const t0 = e.t + 0.2, t1 = e.t + Math.min(1.4, (e.d ?? 3) * 0.35), send = t1 + 0.06;
	const n = Math.round(io(t, t0, t1, 0, msg.length, Easing.linear));
	const sent = t >= send;
	const rep = send + 0.25;
	const prog = io(t, rep + 0.3, sEnd(e) - 0.45, 0, 1, Easing.inOut(Easing.quad));
	const st = pop(t, sEnd(e) - 0.4, 0.3);
	return (
		<div style={{position: 'absolute', inset: 0, fontFamily: MONT, color: pal.ink}}>
			<div style={{display: 'flex', alignItems: 'center', gap: 14 * u, padding: `${70 * u}px ${30 * u}px ${18 * u}px`, borderBottom: `2px solid ${pal.soft}`}}>
				<ClaudeMark s={54 * u} pal={pal} />
				<div style={{fontSize: 30 * u}}>Claude</div>
			</div>
			{n > 0 ? (
				<div style={{position: 'absolute', right: 26 * u, top: (sent ? 150 : 260) * u, maxWidth: '84%', padding: `${22 * u}px ${28 * u}px`, borderRadius: 30 * u,
					background: sent ? pal.deep : '#fff', border: sent ? 'none' : `${3 * u}px dashed ${pal.a}`, color: sent ? '#fff' : pal.ink, fontSize: (sent ? 32 : 44) * u,
					lineHeight: 1.2, transform: `scale(${sent ? pop(t, send, 0.3) : 1})`, transformOrigin: '100% 0'}}>
					«{sent ? msg : msg.slice(0, n)}{sent ? '»' : ''}
					{!sent && Math.floor(t * 4) % 2 === 0 ? <span style={{color: pal.deep}}>|</span> : null}
				</div>
			) : null}
			<div style={{position: 'absolute', left: 26 * u, top: 300 * u, right: 26 * u, transform: `scale(${pop(t, rep, 0.4)})`, transformOrigin: '0 0'}}>
				<div style={{padding: `${20 * u}px ${24 * u}px`, borderRadius: 24 * u, background: '#fff', fontSize: 28 * u}}>
					{e.reply ?? 'Монтаж кылып жатам…'}
					<div style={{marginTop: 14 * u, height: 14 * u, borderRadius: 8 * u, background: pal.soft}}>
						<div style={{width: `${prog * 100}%`, height: '100%', borderRadius: 8 * u, background: pal.a}} />
					</div>
					<div style={{marginTop: 10 * u, fontSize: 24 * u, opacity: 0.6}}>{prog < 1 ? `${Math.round(prog * 100)}%` : `${e.file ?? 'montaj.mp4'} ✓`}</div>
				</div>
			</div>
			<div style={{position: 'absolute', left: 22 * u, right: 22 * u, bottom: 30 * u, height: 80 * u, borderRadius: 40 * u, background: '#fff', border: `2px solid ${pal.soft}`,
				display: 'flex', alignItems: 'center', padding: `0 ${24 * u}px`, fontSize: 28 * u, opacity: 0.6}}>Жазыңыз…</div>
			{st > 0 ? (
				<div style={{position: 'absolute', left: '50%', top: 560 * u, transform: `translate(-50%,-50%) rotate(-10deg) scale(${st})`, padding: `${10 * u}px ${30 * u}px`,
					border: `${7 * u}px solid ${pal.deep}`, borderRadius: 16 * u, fontFamily: HEAD, fontWeight: 700, fontSize: 78 * u, color: pal.deep, background: `${pal.light}dd`}}>{stamp}</div>
			) : null}
		</div>
	);
};

/* ── каармандын позалары ── */
type Arm = [number, number];
const poseArms = (pose: string | undefined, t: number): {armL: Arm; armR: Arm; bob: number} => {
	const w = Math.sin(t * 10) * 16;
	if (pose === 'cheer') return {armL: [-160, -175], armR: [160, 175], bob: -Math.abs(Math.sin(t * 7)) * 30};
	if (pose === 'point') return {armL: [12, 6], armR: [110, 120], bob: 0};
	if (pose === 'think') return {armL: [12, 6], armR: [140, 200], bob: Math.sin(t * 2) * 3};
	if (pose === 'sad') return {armL: [30, 40], armR: [-30, -40], bob: 6};
	return {armL: [14, 8], armR: [150 + w, 172 + w * 1.4], bob: Math.sin(t * 5) * 5}; // wave
};

/* ── сахналар (1080×1920 координатасында, full режим үчүн) ── */
const Title: React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}> = ({e, t, pal, look}) => {
	const a = e.t;
	const drop = interpolate(t, [a + 0.1, a + 0.31, a + 0.45, a + 0.57], [-700, 18, -10, 0], {...clamp, easing: Easing.out(Easing.quad)});
	const squash = interpolate(t, [a + 0.27, a + 0.35, a + 0.49], [1, 0.82, 1], clamp);
	const text = (e.text ?? '').toUpperCase();
	const heroIn = io(t, a, a + 0.42, 420, 0, Easing.out(Easing.quad));
	const arms = poseArms(e.pose ?? 'wave', t);
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', top: 250 + drop, width: '100%', textAlign: 'center', transform: `scaleY(${squash}) rotate(-3deg)`, transformOrigin: '50% 100%'}}>
				<span style={{fontFamily: HEAD, fontWeight: 700, fontSize: Math.min(250, 1500 / Math.max(1, text.length)), color: pal.a, WebkitTextStroke: `10px ${pal.ink}`,
					paintOrder: 'stroke fill', textShadow: `0 16px 0 ${pal.ink}, 0 30px 60px #0008`}}>{text}</span>
			</div>
			{e.sub ? (
				<div style={{position: 'absolute', top: 560, width: '100%', textAlign: 'center', fontFamily: HAND, fontWeight: 700, fontSize: 92, color: pal.soft,
					transform: `scale(${pop(t, a + 0.5, 0.4)}) rotate(-4deg)`}}>{e.sub}</div>
			) : null}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} filter="url(#boil)">
				<ellipse cx={540} cy={1290} rx={200} ry={28} fill="#000" opacity={0.35} />
				<Hero x={540 - 145} y={800 + heroIn + arms.bob} s={1.45} look={look} blank t={t} armL={arms.armL} armR={arms.armR} />
			</svg>
		</AbsoluteFill>
	);
};

const Steps: React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}> = ({e, t, pal, look}) => {
	const items = e.items?.length ? e.items : ['1', '2', '3'];
	const N = items.length;
	const at = (k: number) => e.times?.[k] ?? e.t + 0.4 + (k * ((e.d ?? 2) - 0.6)) / N;
	const xs = items.map((_, k) => 1080 / 2 + (k - (N - 1) / 2) * Math.min(240, 900 / N));
	const walkEnd = at(N - 1) + 0.45;
	const hx = io(t, e.t, walkEnd, -60, 600, Easing.inOut(Easing.quad));
	const walking = t < walkEnd;
	const n = items.filter((_, k) => t >= at(k)).length;
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', top: 260, width: '100%', textAlign: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 120, color: '#fff',
				WebkitTextStroke: `7px ${pal.ink}`, paintOrder: 'stroke fill', transform: `rotate(-2deg) scale(${pop(t, e.t + 0.1, 0.35)})`}}>
				{(e.text ?? '').toUpperCase()} <span style={{color: pal.a}}>{n}/{N}</span>
			</div>
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} filter="url(#boil)">
				<path d="M60 1150 C300 1120 700 1180 1040 1140" stroke={pal.deep} strokeWidth={16} fill="none" strokeLinecap="round" opacity={0.8} />
				{xs.map((x, k) => {
					const on = t >= at(k);
					return (
						<g key={k} transform={`translate(${x} 540) scale(${on ? pop(t, at(k), 0.3) : 1})`}>
							<circle r={78} fill={on ? pal.a : pal.ink} stroke={pal.ink} strokeWidth={7} />
							{on ? <path d="M-30 2 L-8 24 L32 -22" stroke={pal.ink} strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" />
								: <text y={24} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={66} fill={pal.soft}>{k + 1}</text>}
							{items[k] !== String(k + 1) ? <text y={140} textAnchor="middle" fontFamily={HAND} fontWeight={700} fontSize={44} fill="#fff">{items[k]}</text> : null}
						</g>
					);
				})}
				<ellipse cx={hx + 125} cy={1125} rx={150} ry={22} fill="#000" opacity={0.35} />
				<Hero x={hx} y={700} s={1.25} look={look} blank t={t} legs={walking ? 'walk' : 'stand'}
					armL={walking ? [Math.sin(t * Math.PI * 4) * 22, 8] : [12, 6]} armR={walking ? [-Math.sin(t * Math.PI * 4) * 22, -8] : [160, 175]}
					bob={walking ? -Math.abs(Math.sin(t * Math.PI * 4)) * 10 : 0} />
			</svg>
		</AbsoluteFill>
	);
};

const ChatScene: React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}> = ({e, t, pal, look}) => {
	const grow = io(t, e.t, e.t + 0.45, 0.25, 1, Easing.out(Easing.cubic));
	const done = sEnd(e) - 0.4;
	const heroIn = io(t, done - 0.5, done, 500, 0, Easing.out(Easing.back(1.4)));
	const jump = t > done - 0.1 ? -Math.abs(Math.sin((t - done + 0.1) * 7)) * 60 * Math.max(0, 1 - (t - done) / 0.8) : 0;
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', left: 250 - io(t, done - 0.5, done, 0, 130), top: 150, transform: `scale(${grow})`, transformOrigin: '50% 0'}}>
				<div style={{width: 580, height: 1189, position: 'relative'}}>
					<Phone w={580} pal={pal}><ChatScreen e={e} t={t} u={580 / 540} pal={pal} /></Phone>
				</div>
			</div>
			{t > done - 0.5 ? (
				<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} filter="url(#boil)">
					<ellipse cx={880} cy={1060} rx={100} ry={16} fill="#000" opacity={0.4} />
					<Hero x={770} y={700 + heroIn + jump} s={1.05} look={look} blank t={t} armL={t > done ? [-160, -175] : [12, 6]} armR={t > done ? [160, 175] : [-12, -6]} />
				</svg>
			) : null}
		</AbsoluteFill>
	);
};

const Done: React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}> = ({e, t, pal, look}) => {
	const st = pop(t, e.t + 0.25, 0.3);
	const jump = -Math.abs(Math.sin((t - e.t) * 7)) * 50 * Math.max(0, 1 - (t - e.t) / 1.2);
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', left: '50%', top: 420, transform: `translate(-50%,-50%) rotate(-10deg) scale(${st})`, padding: '14px 44px', border: `12px solid ${pal.a}`,
				borderRadius: 26, fontFamily: HEAD, fontWeight: 700, fontSize: 170, color: pal.a, background: `${pal.ink}cc`}}>{(e.text ?? 'ДАЯР!').toUpperCase()}</div>
			{e.sub ? <div style={{position: 'absolute', top: 600, width: '100%', textAlign: 'center', fontFamily: HAND, fontWeight: 700, fontSize: 80, color: pal.soft}}>{e.sub}</div> : null}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} filter="url(#boil)">
				<ellipse cx={540} cy={1290} rx={200} ry={28} fill="#000" opacity={0.35} />
				<Hero x={540 - 145} y={800 + jump} s={1.45} look={look} blank t={t} armL={[-160, -175]} armR={[160, 175]} />
			</svg>
		</AbsoluteFill>
	);
};

const HeroNote: React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}> = ({e, t, pal, look}) => {
	const arms = poseArms(e.pose, t);
	const heroIn = io(t, e.t, e.t + 0.4, 420, 0, Easing.out(Easing.quad));
	return (
		<AbsoluteFill>
			{e.text ? (
				<div style={{position: 'absolute', top: 330, width: '100%', textAlign: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: Math.min(150, 1300 / Math.max(1, e.text.length)),
					color: '#fff', WebkitTextStroke: `7px ${pal.ink}`, paintOrder: 'stroke fill', transform: `rotate(-2deg) scale(${pop(t, e.t + 0.15, 0.35)})`}}>{e.text.toUpperCase()}</div>
			) : null}
			{e.sub ? <div style={{position: 'absolute', top: 560, width: '100%', textAlign: 'center', fontFamily: HAND, fontWeight: 700, fontSize: 84, color: pal.a,
				transform: `scale(${pop(t, e.t + 0.35, 0.35)}) rotate(-3deg)`}}>{e.sub}</div> : null}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} filter="url(#boil)">
				<ellipse cx={540} cy={1290} rx={200} ry={28} fill="#000" opacity={0.35} />
				<Hero x={540 - 145} y={800 + heroIn + arms.bob} s={1.45} look={look} blank t={t} armL={arms.armL} armR={arms.armR} />
			</svg>
		</AbsoluteFill>
	);
};

/* ── предмет (кулпу, паспорт…) + жазуу + каарман ── */
const IconScene: React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}> = ({e, t, pal, look}) => {
	const d = e.d ?? 2;
	const k = io(t, e.t + 0.35, e.t + 0.35 + Math.min(0.8, d * 0.3), 0, 1, Easing.out(Easing.back(1.6)));
	const markAt = e.t + Math.min(d * 0.5, 1.0);
	const arms = poseArms(e.pose ?? (e.mark === 'bad' ? 'sad' : 'point'), t);
	const heroIn = io(t, e.t, e.t + 0.4, -400, 0, Easing.out(Easing.quad));
	return (
		<AbsoluteFill>
			{e.text ? (
				<div style={{position: 'absolute', top: 250, width: '100%', textAlign: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: Math.min(150, 1400 / Math.max(1, e.text.length)),
					color: e.mark === 'bad' ? '#fff' : pal.a, WebkitTextStroke: `7px ${pal.ink}`, paintOrder: 'stroke fill', transform: `rotate(-2deg) scale(${pop(t, e.t + 0.1, 0.35)})`}}>{e.text.toUpperCase()}</div>
			) : null}
			{e.sub ? <div style={{position: 'absolute', top: 440, width: '100%', textAlign: 'center', fontFamily: HAND, fontWeight: 700, fontSize: 80, color: pal.soft,
				transform: `scale(${pop(t, e.t + 0.3, 0.35)}) rotate(-3deg)`}}>{e.sub}</div> : null}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} filter="url(#boil)">
				<g transform={`translate(690 860) scale(${1.25 * pop(t, e.t + 0.15, 0.4)}) rotate(${Math.sin(t * 2) * 3})`}>
					<Thing name={e.icon ?? 'doc'} pal={pal} k={k} bad={e.mark === 'bad'} />
					{e.mark && t >= markAt ? <g transform="translate(120 -150)"><Mark ok={e.mark === 'ok'} s={pop(t, markAt, 0.3)} pal={pal} /></g> : null}
				</g>
				<ellipse cx={265} cy={1125} rx={130} ry={20} fill="#000" opacity={0.35} />
				<Hero x={140 + heroIn} y={700 + arms.bob} s={1.25} look={look} blank t={t} armL={arms.armL} armR={arms.armR} />
			</svg>
		</AbsoluteFill>
	);
};

/* ── салыштыруу: эки карта, бири ✓, экинчиси ✗ ── */
const Versus: React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}> = ({e, t, pal, look}) => {
	const [a, b] = e.items?.length ? e.items : ['A', 'B'];
	const win = e.win ?? 0;
	const markAt = e.t + Math.min((e.d ?? 2) * 0.45, 1.0);
	const marked = t >= markAt;
	const card = (txt: string, i: number) => {
		const lose = marked && i !== win;
		const x = i === 0 ? 290 : 790;
		return (
			<g key={i} transform={`translate(${x} 700) rotate(${i ? 4 : -4}) scale(${pop(t, e.t + 0.1 + i * 0.15, 0.35) * (lose ? 0.9 : marked ? 1.06 : 1)})`} opacity={lose ? 0.55 : 1}>
				<rect x={-210} y={-150} width={420} height={300} rx={34} fill={i === win && marked ? pal.a : pal.light} stroke={pal.ink} strokeWidth={9} />
				<text y={30} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={Math.min(110, 700 / Math.max(1, txt.length))} fill={pal.ink}>{txt.toUpperCase()}</text>
				{marked ? <g transform="translate(170 -140)"><Mark ok={i === win} s={pop(t, markAt + (i === win ? 0 : 0.2), 0.3)} pal={pal} /></g> : null}
			</g>
		);
	};
	return (
		<AbsoluteFill>
			{e.text ? <div style={{position: 'absolute', top: 260, width: '100%', textAlign: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 110, color: '#fff',
				WebkitTextStroke: `7px ${pal.ink}`, paintOrder: 'stroke fill'}}>{e.text.toUpperCase()}</div> : null}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} filter="url(#boil)">
				{card(a, 0)}
				{card(b, 1)}
				<text x={540} y={725} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={90} fill="#fff" stroke={pal.ink} strokeWidth={8} paintOrder="stroke">VS</text>
				<ellipse cx={540} cy={1290} rx={150} ry={22} fill="#000" opacity={0.35} />
				<Hero x={540 - 125} y={870} s={1.25} look={look} blank t={t} flip={win === 0} armL={[12, 6]} armR={marked ? [110, 120] : [-12, -6]} />
			</svg>
		</AbsoluteFill>
	);
};

const KINDS: Record<string, React.FC<{e: SceneEv; t: number; pal: Pal; look: Look}>> = {title: Title, steps: Steps, chat: ChatScene, done: Done, hero: HeroNote, icon: IconScene, versus: Versus};

/** Мульт сахна: full — бүт экран; half — үстүңкү жарымы (видео ылдый жылат, Montage.tsx); side — баштын жанында кичине карта */
export const MultScene: React.FC<{e: SceneEv; t: number; fps: number; pal: Pal; look: Look}> = ({e, t, fps, pal, look}) => {
	const frame = useCurrentFrame();
	const K = KINDS[e.kind ?? 'hero'] ?? HeroNote;
	const mode = e.mode ?? 'full';
	const inP = io(t, e.t, e.t + 0.3, 0, 1), outP = io(t, sEnd(e) - 0.25, sEnd(e), 0, 1);
	const body = (
		<>
			<Studio t={t} pal={pal} />
			<svg width={0} height={0} style={{position: 'absolute'}}><defs><Boil id="boil" frame={frame} scale={2.2} /></defs></svg>
			<K e={e} t={t} pal={pal} look={look} />
		</>
	);
	if (mode === 'side') {
		// баштын жанында кичине карта: сахнанын ортосу (каарман) чоңураак көрүнөт
		return (
			<div style={{position: 'absolute', left: 660, top: 170, width: 340, height: 440, borderRadius: 34, overflow: 'hidden', border: `5px solid ${pal.a}`,
				boxShadow: '0 20px 50px #0008', transform: `scale(${pop(t, e.t, 0.35) * (1 - outP)})`, transformOrigin: '50% 100%'}}>
				<div style={{width: 1080, height: 1920, transform: 'scale(0.5) translate(-200px, -620px)', transformOrigin: '0 0'}}>{body}</div>
			</div>
		);
	}
	if (mode === 'half') {
		return (
			<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 900, overflow: 'hidden', transform: `translateY(${(1 - inP + outP) * -920}px)`,
				borderBottom: `8px solid ${pal.a}`, boxShadow: '0 20px 50px #0009'}}>
				<Studio t={t} pal={pal} />
				<svg width={0} height={0} style={{position: 'absolute'}}><defs><Boil id="boil" frame={frame} scale={2.2} /></defs></svg>
				<div style={{position: 'absolute', width: 1080, height: 1920, transform: 'scale(0.6) translate(360px, 0px)', transformOrigin: '0 0'}}><K e={e} t={t} pal={pal} look={look} /></div>
			</div>
		);
	}
	return <AbsoluteFill style={{transform: `translateX(${(1 - inP) * 1080 - outP * 1080}px)`}}>{body}</AbsoluteFill>;
};
export const sceneEnd = sEnd;
