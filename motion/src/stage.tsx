// «stage» — ар бир ойго өз сахнасы. Видео терезеге кирет (мурун ортодо), жанында сөздүн мааниси көрсөтүлөт.
// Ар бир сүрөт 800×640 кутуда тартылат (борбору 0,0), ордун Stage өзү табат. Өз сахнаңар — custom.tsx.
import React from 'react';
import {AbsoluteFill, Easing, interpolate, random, spring} from 'remotion';
import {loadFont as loadInterTight} from '@remotion/google-fonts/InterTight';
import {loadFont as loadOswald} from '@remotion/google-fonts/Oswald';
import type {Pal} from './palette';
import {Mark, Thing, THINGS} from './things';
import {fitSize, Rect, SAFE, Zone} from './layout';
import {CUSTOM} from './custom';

const SUB = {subsets: ['cyrillic', 'cyrillic-ext', 'latin'] as ('cyrillic' | 'cyrillic-ext' | 'latin')[]};
export const TIGHT = loadInterTight('normal', {weights: ['600', '800'], ...SUB}).fontFamily;
export const OSW = loadOswald('normal', {weights: ['700'], ...SUB}).fontFamily;
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const iv = (t: number, a: number, b: number, x = 0, y = 1, easing: (n: number) => number = OUT) => interpolate(t, [a, Math.max(a + 0.01, b)], [x, y], {...cl, easing});
export const pop = (t: number, at: number, fps: number, damping = 13) => (t < at ? 0 : spring({frame: (t - at) * fps, fps, config: {damping, stiffness: 210}}));

export type StageEv = {
	type: string; t: number; d?: number; kind?: string; name?: string; text?: string; sub?: string; items?: string[]; icons?: string[]; times?: number[];
	n?: number; from?: number; unit?: string; win?: number; pick?: number; bad?: boolean; mark?: 'ok' | 'bad'; icon?: string; screen?: string; tone?: Tone; face?: string; side?: string; mode?: string;
};
export type Tone = 'dark' | 'light' | 'color';
export type SceneProps = {e: StageEv; t: number; fps: number; pal: Pal; c: Ink};
export type Ink = {fg: string; soft: string; plate: string; line: string; hot: string; tone: Tone};
export const inkOf = (tone: Tone, pal: Pal): Ink =>
	tone === 'light' ? {fg: pal.ink, soft: `${pal.ink}B0`, plate: '#FFFFFF', line: `${pal.ink}22`, hot: pal.deep, tone}
		: tone === 'color' ? {fg: '#FFFFFF', soft: 'rgba(255,255,255,.85)', plate: 'rgba(8,12,22,.55)', line: 'rgba(255,255,255,.3)', hot: '#FFFFFF', tone}
			: {fg: '#FFFFFF', soft: 'rgba(255,255,255,.78)', plate: 'rgba(255,255,255,.1)', line: 'rgba(255,255,255,.26)', hot: pal.a, tone};
export const RED = '#E5484D';
const end = (e: StageEv) => e.t + (e.d ?? 2);
const at = (e: StageEv, k: number, n: number, lead = 0.3) => e.times?.[k] ?? e.t + lead + (k * Math.max(0.2, (e.d ?? 2) - lead - 0.7)) / Math.max(1, n);
const C: React.FC<{x: number; y: number; children: React.ReactNode; style?: React.CSSProperties}> = ({x, y, children, style}) => (
	<div style={{position: 'absolute', left: 400 + x, top: 320 + y, width: 0, height: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...style}}>{children}</div>
);

/** текст тамгалап чыгат: түстүү болуп жанып, анан өз түсүнө келет */
export const T: React.FC<{t: number; at: number; text: string; size?: number; w?: number; color: string; hot: string; font?: string; weight?: number; q?: string}> = ({t, at: a, text, size = 84, w = 780, color, hot, font = TIGHT, weight = 800, q = 'text'}) => {
	const s = fitSize(text, size, w, font, weight);
	let i = 0;
	return (
		<div data-q={q} style={{fontFamily: font, fontWeight: weight, fontSize: s, lineHeight: 1.04, whiteSpace: 'pre', textAlign: 'center', letterSpacing: '-0.02em'}}>
			{text.split('\n').map((line, l) => (
				<div key={l}>
					{[...line].map((ch, k) => {
						const t0 = a + i++ * 0.014, u = iv(t, t0, t0 + 0.24);
						return <span key={k} style={{display: 'inline-block', opacity: u, color: t < t0 + 0.16 ? hot : color, transform: `translateY(${(1 - u) * 0.35}em)`, filter: u < 0.9 ? `blur(${(1 - u) * 9}px)` : undefined}}>{ch}</span>;
					})}
				</div>
			))}
		</div>
	);
};

// ─── иконкалар ───
export const Ico: React.FC<{name?: string; s?: number; pal: Pal; dull?: boolean}> = ({name = 'doc', s = 150, pal, dull}) => {
	const bg = dull ? 'linear-gradient(135deg,#A9ADB5,#767B85)' : `linear-gradient(135deg, ${pal.a}, ${pal.deep})`;
	const L = {fill: 'none', stroke: '#fff', strokeWidth: 7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	const g: Record<string, React.ReactNode> = {
		claude: new Array(10).fill(0).map((_, i) => { const a = (i / 10) * 6.283 + 0.2, r = i % 2 ? 26 : 34; return <line key={i} x1={7 * Math.cos(a)} y1={7 * Math.sin(a)} x2={r * Math.cos(a)} y2={r * Math.sin(a)} {...L} strokeWidth={8} />; }),
		video: <><rect x={-32} y={-24} width={46} height={48} rx={10} {...L} /><path d="M14 -4 L34 -18 L34 18 L14 4" {...L} /></>,
		sound: [-30, -18, -6, 6, 18, 30].map((x, i) => <line key={i} x1={x} x2={x} y1={-[9, 22, 32, 15, 27, 11][i]} y2={[9, 22, 32, 15, 27, 11][i]} {...L} />),
		mic: <><rect x={-13} y={-34} width={26} height={42} rx={13} {...L} /><path d="M-25 -2 A25 25 0 0 0 25 -2 M0 23 L0 35" {...L} /></>,
		reel: <><rect x={-30} y={-30} width={60} height={60} rx={17} {...L} /><circle r={14} {...L} /><circle cx={17} cy={-17} r={3.5} fill="#fff" /></>,
		cut: <><circle cx={-20} cy={18} r={10} {...L} /><circle cx={20} cy={18} r={10} {...L} /><path d="M-14 9 L18 -32 M14 9 L-18 -32" {...L} /></>,
		user: <><circle cy={-13} r={15} {...L} /><path d="M-28 32 A28 26 0 0 1 28 32" {...L} /></>,
		play: <path d="M-14 -24 L26 0 L-14 24 Z" fill="#fff" />,
		text: <path d="M-24 -22 L24 -22 M0 -22 L0 26" {...L} strokeWidth={9} />,
		cart: <><path d="M-34 -26 L-22 -26 L-12 14 L22 14 L30 -12 L-18 -12" {...L} /><circle cx={-8} cy={28} r={5} fill="#fff" /><circle cx={18} cy={28} r={5} fill="#fff" /></>,
	};
	const thing = (THINGS as readonly string[]).includes(name);
	return (
		<div style={{width: s, height: s, borderRadius: s * 0.27, background: bg, boxShadow: `0 ${s * 0.12}px ${s * 0.3}px rgba(0,0,0,.28), inset 0 2px 0 rgba(255,255,255,.4)`, flexShrink: 0}}>
			{thing ? <svg width={s} height={s} viewBox="-210 -210 420 420"><g transform="scale(.95)"><Thing name={name} pal={pal} paper /></g></svg>
				: <svg width={s} height={s} viewBox="-50 -50 100 100">{g[name] ?? <path d="M-22 -30 L10 -30 L24 -16 L24 30 L-22 30 Z M-10 -4 L12 -4 M-10 12 L12 12" {...L} />}</svg>}
		</div>
	);
};
const Bars: React.FC<{w: number; h: number; n: number; seed: string; color: string; t?: number; p?: number; flat?: boolean}> = ({w, h, n, seed, color, t = 0, p = 1, flat}) => (
	<svg width={w} height={h} style={{display: 'block'}}>
		{new Array(n).fill(0).map((_, i) => {
			const r = random(seed + i), k = flat ? (r > 0.5 ? 0.7 : 0.25) : 0.2 + 0.8 * r * (0.55 + 0.45 * Math.sin((i / n) * Math.PI));
			const bh = Math.max(4, h * k * (t ? 0.7 + 0.3 * Math.sin(t * 22 + i * 1.7) : 1));
			return i / n > p ? null : <rect key={i} x={(i * w) / n} y={(h - bh) / 2} width={(w / n) * 0.58} height={bh} rx={flat ? 0 : 4} fill={color} />;
		})}
	</svg>
);
export const Burst: React.FC<{t: number; at: number; color: string; n?: number; r?: number; seed?: string}> = ({t, at: a, color, n = 16, r = 340, seed = 'b'}) => {
	const u = iv(t, a, a + 0.6);
	return t < a || u >= 1 ? null : <>{new Array(n).fill(0).map((_, i) => {
		const an = random(seed + i) * 6.283, d = r * (0.5 + 0.5 * random(seed + 'd' + i)) * u, s = 26 * (1 - u) * (0.5 + random(seed + 's' + i));
		return <div key={i} style={{position: 'absolute', left: Math.cos(an) * d - s / 2, top: Math.sin(an) * d * 0.7 - s / 2, width: s, height: s, borderRadius: i % 3 ? 6 : s, background: color, transform: `rotate(${u * 200}deg)`}} />;
	})}</>;
};
const Cursor: React.FC<{x: number; y: number; press: number; ink: string}> = ({x, y, press, ink}) => (
	<svg width={84} height={84} viewBox="0 0 24 24" style={{position: 'absolute', left: x, top: y, transform: `scale(${1 - 0.18 * press})`, transformOrigin: '20% 15%', filter: 'drop-shadow(0 8px 12px rgba(0,0,0,.35))'}}>
		<path d="M4 2 L4 19 L8.6 14.8 L11.6 21.4 L14.8 20 L11.8 13.6 L18 13.4 Z" fill="#fff" stroke={ink} strokeWidth={1.3} strokeLinejoin="round" />
	</svg>
);
const plate = (c: Ink): React.CSSProperties => ({background: c.plate, border: `2px solid ${c.line}`, boxShadow: '0 24px 60px rgba(0,0,0,.24)', backdropFilter: c.tone === 'light' ? undefined : 'blur(18px)'});

// ─── сахналар ───
const Title: React.FC<SceneProps> = ({e, t, c}) => (
	<>
		<C x={0} y={e.sub ? -60 : 0}><T t={t} at={e.t + 0.14} text={(e.text ?? '').toUpperCase()} size={210} font={OSW} weight={700} color={c.fg} hot={c.hot} /></C>
		{e.sub ? <C x={0} y={150}><T t={t} at={e.t + 0.4} text={e.sub} size={80} weight={600} color={c.hot} hot={c.fg} /></C> : null}
	</>
);
const Count: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const a = e.t + 0.15, b = a + Math.min(1.1, (e.d ?? 2) * 0.5), n = Math.round(iv(t, a, b, e.from ?? 0, e.n ?? 100, Easing.inOut(Easing.quad))), hit = t >= b ? Math.exp(-(t - b) * 7) : 0;
	return (
		<>
			{new Array(9).fill(0).map((_, i) => {
				const h = (70 + i * 34) * iv(t, a + i * 0.09, a + i * 0.09 + 0.45);
				return <div key={i} style={{position: 'absolute', left: 40 + i * 82, top: 520 - h, width: 58, height: h, borderRadius: 14, background: `linear-gradient(180deg, ${pal.a}, ${pal.deep})`, opacity: 0.2 + 0.04 * i}} />;
			})}
			<C x={0} y={-30} style={{transform: `scale(${iv(t, a, a + 0.3, 0.7, 1) * (1 + 0.09 * hit)})`}}>
				<div data-q="text" style={{fontFamily: OSW, fontWeight: 700, fontSize: 300, lineHeight: 1, color: c.fg, whiteSpace: 'nowrap', textShadow: c.tone === 'light' ? '0 0 30px #fff' : `0 0 ${30 + 70 * hit}px ${pal.a}`}}>
					{n}<span style={{fontSize: 110, color: c.hot, marginLeft: 18}}>{e.unit ?? ''}</span>
				</div>
			</C>
			<C x={0} y={0}><Burst t={t} at={b} color={c.hot} /></C>
			{e.text ? <C x={0} y={250}><T t={t} at={e.t + 0.35} text={e.text} size={e.mode === 'over' ? 112 : 76} color={c.fg} hot={c.hot} /></C> : null}
		</>
	);
};
const Prices: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const items = e.items ?? [], n = items.length;
	return (
		<>
			{items.map((s, i) => {
				const [name, val] = s.split(':').map((x) => x.trim()), a = at(e, i, n, 0.15), p = pop(t, a, fps, 9), ok = i === (e.win ?? 0), gap = n > 2 ? 780 / n : 405, w = n > 2 ? gap - 14 : n > 1 ? 388 : 600;
				const last = at(e, n - 1, n, 0.15), dim = !ok && t > last + 0.5 ? 0.62 : 1, sw = Math.sin((t - a) * 6) * 5 * Math.exp(-(t - a) * 2.2);
				return (
					<C key={i} x={n > 1 ? (i - (n - 1) / 2) * gap : 0} y={-10} style={{transform: `translateY(${(1 - iv(t, a, a + 0.35)) * -260}px) rotate(${sw}deg)`, transformOrigin: '0 -260px', opacity: p ? dim : 0}}>
						<div style={{position: 'absolute', width: 5, height: 150, top: -350, background: c.soft}} />
						<div data-q="card" style={{...plate(c), ...(ok ? {background: `linear-gradient(150deg, ${pal.a}, ${pal.deep})`, border: '2px solid rgba(255,255,255,.6)'} : {}), flexShrink: 0, width: w, height: 440, borderRadius: 46, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16}}>
							<div style={{width: 40, height: 40, borderRadius: 20, background: c.tone === 'light' ? '#E8ECF2' : 'rgba(0,0,0,.45)', position: 'absolute', top: -198}} />
							<div style={{fontFamily: TIGHT, fontWeight: 800, fontSize: fitSize(name, 62, w - 44, TIGHT), color: ok ? '#fff' : c.fg, whiteSpace: 'nowrap'}}>{name}</div>
							<div style={{fontFamily: OSW, fontWeight: 700, fontSize: fitSize(val ?? '', 180, w - 44, OSW, 700), lineHeight: 1.05, color: ok ? '#fff' : c.fg, whiteSpace: 'nowrap'}}>{val}</div>
						</div>
					</C>
				);
			})}
			{e.text ? <C x={0} y={270}><T t={t} at={e.t + 0.3} text={e.text} size={70} color={c.fg} hot={c.hot} /></C> : null}
		</>
	);
};
const Folder: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const a = e.t + 0.12, close = end(e) - 0.75, open = iv(t, a + 0.25, a + 0.5) * (1 - iv(t, close, close + 0.2)), hit = t > close + 0.18 ? Math.exp(-(t - close - 0.18) * 8) : 0, N = 12, icon = e.icon ?? 'sound';
	return (
		<>
			<C x={0} y={70} style={{transform: `scale(${pop(t, a, fps) * (1 + 0.05 * hit)})`}}>
				<div style={{position: 'absolute', left: -280, top: -190, width: 560, height: 390, borderRadius: 40, background: pal.deep, clipPath: 'polygon(0 0,38% 0,45% 12%,100% 12%,100% 100%,0 100%)'}} />
			</C>
			{new Array(N).fill(0).map((_, i) => {
				const t0 = a + 0.35 + (i * Math.max(0.3, close - a - 0.95)) / N, u = iv(t, t0, t0 + 0.5, 0, 1, Easing.inOut(Easing.quad)), side = i % 2 ? 1 : -1;
				if (t < t0 || u >= 1) return null;
				const x = (1 - u) ** 2 * side * 560 + 2 * u * (1 - u) * side * 330 + u * u * (random('f' + i) - 0.5) * 220, y = (1 - u) ** 2 * (random('y' + i) * 300 - 260) + 2 * u * (1 - u) * -420 + u * u * 20;
				return <C key={i} x={x} y={y} style={{transform: `rotate(${(1 - u) * side * 50}deg) scale(${1 - 0.35 * u})`}}><Ico name={icon} s={130} pal={pal} /></C>;
			})}
			<C x={0} y={70} style={{transform: `scale(${pop(t, a, fps) * (1 + 0.05 * hit)})`, perspective: 1100}}>
				<div data-q="card" style={{flexShrink: 0, width: 580, height: 330, marginTop: 74, borderRadius: 42, background: `linear-gradient(160deg, ${pal.soft}, ${pal.a} 38%, ${pal.deep})`, transform: `rotateX(${-40 * open}deg)`, transformOrigin: '50% 100%', boxShadow: `0 30px 60px rgba(0,0,0,.35), 0 0 ${90 * hit}px ${pal.a}`, display: 'flex', alignItems: 'flex-end', padding: '0 40px 34px', boxSizing: 'border-box'}}>
					<div style={{fontFamily: TIGHT, fontWeight: 800, fontSize: fitSize(e.text ?? '', 76, 500, TIGHT), color: pal.ink, whiteSpace: 'nowrap'}}>{e.text}</div>
				</div>
			</C>
			{e.sub ? <C x={0} y={-265}><T t={t} at={close + 0.1} text={e.sub} size={72} color={c.fg} hot={c.hot} /></C> : null}
		</>
	);
};
const Flow: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const items = e.items ?? [], n = items.length, X = (i: number) => (i - (n - 1) / 2) * (n > 2 ? 280 : 420), Y = (i: number) => (i % 2 ? 50 : -90);
	return (
		<>
			<svg width={800} height={640} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
				{items.slice(1).map((_, i) => {
					const u = iv(t, at(e, i + 1, n) - 0.4, at(e, i + 1, n)), d = `M${400 + X(i)} ${320 + Y(i)} C${400 + X(i) + 130} ${320 + Y(i) - 150} ${400 + X(i + 1) - 130} ${320 + Y(i + 1) - 150} ${400 + X(i + 1)} ${320 + Y(i + 1)}`;
					return <path key={i} d={d} fill="none" stroke={c.hot} strokeWidth={9} strokeLinecap="round" pathLength={1} strokeDasharray={`${u} 2`} opacity={u ? 1 : 0} />;
				})}
			</svg>
			{items.map((s, i) => {
				const a = at(e, i, n), p = pop(t, a, fps), hit = t > a ? Math.exp(-(t - a) * 6) : 0;
				return (
					<React.Fragment key={i}>
						<C x={X(i)} y={Y(i)} style={{transform: `scale(${p * (1 + 0.12 * hit)}) rotate(${(1 - p) * -25}deg)`}}><Ico name={e.icons?.[i]} s={190} pal={pal} /></C>
						<C x={X(i)} y={Y(i)}><Burst t={t} at={a} color={c.hot} n={9} r={210} seed={'fl' + i} /></C>
						<C x={X(i)} y={Y(i) + 145}><T t={t} at={a + 0.08} text={s} size={54} w={n > 2 ? 262 : 390} color={c.fg} hot={c.hot} /></C>
					</React.Fragment>
				);
			})}
			{e.text ? <C x={0} y={278}><T t={t} at={e.t + 0.2} text={e.text} size={66} color={c.hot} hot={c.fg} /></C> : null}
		</>
	);
};
const Lens: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const a = e.t + 0.1, pick = e.pick ?? 0, on = e.times?.[0] ?? a + 0.6, P = [[-80, -90], [-80, 70], [70, -10]], p = pop(t, a, fps), glow = iv(t, on, on + 0.25), cnt = e.times?.[1] ?? 1e9; // times[1] — «үч камера»: линзалар кезеги менен жанат
	return (
		<>
			<C x={-130} y={20} style={{transform: `scale(${p}) rotate(${-8 + (1 - p) * 40}deg)`}}>
				<div style={{flexShrink: 0, position: 'relative', width: 430, height: 580, borderRadius: 80, background: `linear-gradient(150deg, #3A404C, #171A21 70%)`, border: '6px solid #5B6373', boxShadow: '0 40px 80px rgba(0,0,0,.45)', overflow: 'hidden'}}>
					<div style={{position: 'absolute', left: 26, top: 26, width: 340, height: 360, borderRadius: 76, background: 'rgba(255,255,255,.07)', border: '3px solid rgba(255,255,255,.12)'}} />
				</div>
				{P.map(([x, y], i) => (
					<div key={i} style={{position: 'absolute', left: x - 22 - 72, top: y - 74 - 72, width: 144, height: 144, borderRadius: 72, background: 'radial-gradient(circle at 38% 34%, #54708F, #101620 46%, #04060A 70%)', border: '10px solid #6A7384', boxSizing: 'border-box',
						boxShadow: i === pick && glow ? `0 0 0 ${10 * glow}px ${pal.a}, 0 0 ${70 * glow}px ${pal.a}` : undefined, opacity: i !== pick ? 1 - 0.45 * glow : 1,
						transform: `scale(${1 + 0.16 * Math.max(0, 1 - Math.abs(t - cnt - i * 0.16 - 0.1) / 0.14)})`}} />
				))}
			</C>
			<svg width={800} height={640} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
				<path d="M250 190 C360 90 430 110 520 170" fill="none" stroke={c.hot} strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray={`${iv(t, on + 0.05, on + 0.35)} 2`} opacity={t > on + 0.05 ? 1 : 0} />
			</svg>
			{e.items?.[0] && t < on + 0.1 ? <C x={245} y={-20} style={{opacity: iv(t, on - 0.1, on + 0.08, 1, 0)}}><T t={t} at={e.times?.[1] ?? a + 0.3} text={e.items[0]} size={104} w={300} color={c.fg} hot={c.hot} /></C> : null}
			<C x={245} y={-90}><T t={t} at={on + 0.2} text={e.text ?? ''} size={190} w={300} font={OSW} weight={700} color={c.fg} hot={c.hot} /></C>
			{e.sub ? <C x={245} y={60}><T t={t} at={on + 0.35} text={e.sub} size={58} w={300} color={c.soft} hot={c.hot} /></C> : null}
		</>
	);
};
const Phone: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const a = e.t + 0.1, p = pop(t, a, fps), s = e.screen ?? 'reel', no = e.bad || e.mark === 'bad', mk = e.times?.[0] ?? e.t + (e.d ?? 2) * 0.55;
	const like = iv(t, a + 0.5, end(e) - 0.4, 0, e.n ?? 1200, Easing.inOut(Easing.quad));
	return (
		<>
			<C x={e.text ? -200 : 0} y={0} style={{transform: `translateY(${(1 - iv(t, a, a + 0.5)) * 420}px) rotate(${-5 + 3 * Math.sin(t * 1.4)}deg)`, opacity: p ? 1 : 0}}>
				<div style={{flexShrink: 0, width: 330, height: 620, borderRadius: 60, background: '#0C0E13', border: '7px solid #59606E', boxShadow: '0 40px 90px rgba(0,0,0,.45)', overflow: 'hidden', position: 'relative', filter: no && t > mk ? 'grayscale(1) brightness(.75)' : undefined}}>
					<div style={{position: 'absolute', inset: 12, borderRadius: 46, overflow: 'hidden', background: s === 'camera' ? `linear-gradient(180deg, ${pal.soft}, ${pal.a})` : `linear-gradient(170deg, ${pal.a}, ${pal.deep} 60%, ${pal.ink})`}}>
						<svg width={306} height={596} viewBox="0 0 306 596">
							<circle cx={s === 'camera' ? 153 : 128} cy={235} r={62} fill={s === 'camera' ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.4)'} /><path d="M35 470 A118 130 0 0 1 271 470 L271 600 L35 600 Z" transform={s === 'camera' ? undefined : 'translate(-25 0)'} fill={s === 'camera' ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.4)'} />
							{s === 'camera' ? <><rect x={0} y={480} width={306} height={116} fill="rgba(0,0,0,.55)" /><circle cx={153} cy={538} r={38} fill="none" stroke="#fff" strokeWidth={7} /><circle cx={153} cy={538} r={27 - 12 * iv(t, a + 0.7, a + 0.85)} fill={RED} /><circle cx={34} cy={34} r={10} fill={RED} opacity={Math.floor(t * 2) % 2 ? 0.25 : 1} /></>
								: <><path d="M262 372 c-14 -20 -40 -4 -26 16 l26 26 l26 -26 c14 -20 -12 -36 -26 -16" fill={RED} transform={`translate(240 330) scale(${2 + 0.3 * Math.abs(Math.sin(t * 5))}) translate(-262 -390)`} /><rect x={24} y={520} width={170} height={16} rx={8} fill="rgba(0,0,0,.35)" /><rect x={24} y={548} width={110} height={16} rx={8} fill="rgba(0,0,0,.25)" /></>}
						</svg>
						{s !== 'camera' && e.n ? <div data-q="text" style={{position: 'absolute', right: 14, top: 382, fontFamily: TIGHT, fontWeight: 800, fontSize: 52, color: '#fff', textShadow: '0 3px 14px rgba(0,0,0,.7)'}}>{Math.round(like)}</div> : null}
					</div>
				</div>
				{no || e.mark === 'ok' ? <svg width={260} height={260} viewBox="-65 -65 130 130" style={{position: 'absolute', left: 60, top: 100, transform: `scale(${pop(t, mk, fps, 9)})`}}><Mark ok={!no} pal={pal} paper={false} /></svg> : null}
			</C>
			{e.text ? <C x={195} y={-40}><T t={t} at={a + 0.25} text={e.text} size={92} w={390} color={c.fg} hot={c.hot} /></C> : null}
			{e.sub ? <C x={195} y={130}><T t={t} at={a + 0.45} text={e.sub} size={58} w={390} weight={600} color={c.hot} hot={c.fg} /></C> : null}
		</>
	);
};
const Editor: React.FC<SceneProps> = ({e, t, c, pal}) => {
	const a = e.t + 0.12, D = (e.d ?? 2) - 0.6, N = 5, dull = e.bad, x = -360 + 720 * iv(t, a + 0.2, a + D, 0, 1, (u) => u);
	return (
		<>
			<C x={0} y={-60} style={{transform: `translateY(${(1 - iv(t, a, a + 0.4)) * 200}px)`, opacity: iv(t, a, a + 0.2)}}>
				<div data-q="card" style={{flexShrink: 0, position: 'relative', width: 780, height: 330, borderRadius: 44, background: '#12151C', border: '2px solid rgba(255,255,255,.16)', boxShadow: '0 30px 70px rgba(0,0,0,.4)', overflow: 'hidden'}}>
					{[0, 1, 2, 3].map((i) => <div key={i} style={{position: 'absolute', left: 20 + i * 187, top: 24, width: 176, height: 122, borderRadius: 18, background: dull ? '#6C727D' : `linear-gradient(135deg, ${pal.a}, ${pal.deep})`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><svg width={70} height={70} viewBox="-50 -50 100 100"><path d="M-14 -24 L26 0 L-14 24 Z" fill="#fff" /></svg></div>)}
					{new Array(N).fill(0).map((_, i) => { const t0 = a + 0.25 + (i * D * 0.75) / N, u = iv(t, t0, t0 + 0.25); return t < t0 ? null : <div key={i} style={{position: 'absolute', left: 20 + i * 150, top: 172 - (1 - u) * 160, width: 138, height: 126, borderRadius: 16, background: dull ? '#3C424D' : 'rgba(255,255,255,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `rotate(${(1 - u) * 14}deg)`}}><Bars w={104} h={76} n={11} seed={'ed' + i} color={dull ? '#9BA1AC' : pal.a} flat={dull} /></div>; })}
					<div style={{position: 'absolute', left: 390 + x, top: 0, width: 6, height: 330, background: '#fff', boxShadow: '0 0 16px #fff'}} />
				</div>
			</C>
			{e.icon ? <C x={-330} y={-245} style={{transform: `scale(${iv(t, a + 0.1, a + 0.4)}) rotate(${Math.sin(t * 3) * 6}deg)`}}><Ico name={e.icon} s={130} pal={pal} dull={dull} /></C> : null}
			{e.text ? <C x={0} y={205}><T t={t} at={e.times?.[0] ?? a + 0.35} text={e.text} size={124} color={dull ? c.soft : c.fg} hot={dull ? RED : c.hot} /></C> : null}
			{dull ? <C x={0} y={205}><div style={{flexShrink: 0, width: 640 * iv(t, end(e) - 0.8, end(e) - 0.55), height: 12, borderRadius: 6, background: RED, transform: 'rotate(-3deg)'}} /></C> : null}
		</>
	);
};
const Wave: React.FC<SceneProps> = ({e, t, c, pal}) => {
	const a = e.t + 0.08, o = iv(t, a, a + 0.3);
	return (
		<>
			{[0, 1, 2].map((i) => { const u = ((t - a) * 0.9 + i / 3) % 1; return <C key={i} x={0} y={-60}><div style={{flexShrink: 0, width: 200 + 560 * u, height: 200 + 260 * u, borderRadius: '50%', border: `${8 * (1 - u)}px solid ${c.hot}`, opacity: (1 - u) * 0.6 * o}} /></C>; })}
			<C x={0} y={-60} style={{transform: `scaleX(${o})`}}><div style={{flexShrink: 0, filter: c.tone === 'light' ? undefined : `drop-shadow(0 0 18px ${pal.a})`}}><Bars w={720} h={260} n={36} seed="live" color={c.hot} t={t} /></div></C>
			{e.text ? <C x={0} y={190}><T t={t} at={a + 0.15} text={e.text} size={96} color={c.fg} hot={c.hot} /></C> : null}
			{e.sub ? <C x={0} y={286}><T t={t} at={a + 0.4} text={e.sub} size={58} weight={600} color={c.soft} hot={c.hot} /></C> : null}
		</>
	);
};
const Obj: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const a = e.t + 0.1, p = pop(t, a, fps, 10), mk = e.times?.[0] ?? e.t + Math.min(1, (e.d ?? 2) * 0.5), nm = e.icon ?? 'doc', th = (THINGS as readonly string[]).includes(nm);
	return (
		<>
			<C x={0} y={-60}><div style={{flexShrink: 0, width: 620, height: 420, borderRadius: '50%', background: pal.a, opacity: 0.35 * p, filter: 'blur(70px)'}} /></C>
			<C x={0} y={-70} style={{transform: `translateY(${(1 - iv(t, a, a + 0.35)) * -380 + Math.sin(t * 2.2) * 9}px) rotate(${(1 - p) * -30 + Math.sin(t * 1.6) * 3}deg)`, opacity: p ? 1 : 0}}>
				{th ? <svg width={470} height={470} viewBox="-200 -200 400 400" style={{flexShrink: 0, overflow: 'visible', filter: 'drop-shadow(0 30px 40px rgba(0,0,0,.35))'}}><Thing name={nm} pal={pal} paper k={iv(t, a + 0.2, a + 0.9)} /></svg> : <Ico name={nm} s={360} pal={pal} dull={e.mark === 'bad' && t > mk} />}
			</C>
			{e.mark ? <C x={190} y={60}><svg width={190} height={190} viewBox="-65 -65 130 130" style={{flexShrink: 0, transform: `scale(${pop(t, mk, fps, 9)})`}}><Mark ok={e.mark === 'ok'} pal={pal} /></svg></C> : null}
			{e.text ? <C x={0} y={235}><T t={t} at={a + 0.25} text={e.text} size={104} color={c.fg} hot={c.hot} /></C> : null}
		</>
	);
};
const Button: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const a = e.t + 0.1, cy = e.times?.[0] ?? e.t + (e.d ?? 2) * 0.5, u = iv(t, a + 0.2, cy - 0.05, 0, 1, Easing.inOut(Easing.cubic)), press = t > cy ? Math.exp(-(t - cy) * 9) : 0, ok = t > cy + 0.05;
	const label = e.text ?? 'Сатып алуу';
	return (
		<>
			<C x={0} y={-120} style={{transform: `scale(${pop(t, a, fps) * (1 - 0.08 * press)})`}}>
				<div data-q="card" style={{flexShrink: 0, height: 170, padding: '0 70px', borderRadius: 85, display: 'flex', alignItems: 'center', background: ok ? '#fff' : `linear-gradient(140deg, ${pal.a}, ${pal.deep})`, boxShadow: `0 24px 60px rgba(0,0,0,.35), 0 0 ${120 * press}px ${pal.a}`, fontFamily: TIGHT, fontWeight: 800, fontSize: fitSize(label, 84, 540, TIGHT), color: ok ? pal.deep : '#fff', whiteSpace: 'nowrap'}}>{ok ? `✓ ${label}` : label}</div>
			</C>
			{t > a + 0.2 ? <Cursor x={400 + 330 * (1 - u) + 90} y={320 + 330 * (1 - u) - 110} press={press} ink={pal.ink} /> : null}
			<svg width={300} height={260} viewBox="0 0 300 260" style={{position: 'absolute', left: 250, top: 330, overflow: 'visible'}}>
				{[0, 1, 2].map((i) => <path key={i} d={`M70 ${20 + i * 66}l80 48 80-48`} fill="none" stroke={c.hot} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" opacity={iv(t, a + 0.2, a + 0.5) * (0.3 + 0.7 * Math.max(0, Math.sin(t * 7 - i * 0.9)))} transform={`translate(0 ${8 * Math.sin(t * 7 - i * 0.9)})`} />)}
			</svg>
			{e.sub ? <C x={0} y={-275}><T t={t} at={a + 0.15} text={e.sub} size={66} color={c.fg} hot={c.hot} /></C> : null}
		</>
	);
};
const Steps: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const items = e.items ?? [], n = items.length, h = Math.min(170, 600 / Math.max(1, n));
	return <>{items.map((s, i) => { const a = at(e, i, n, 0.15), u = iv(t, a, a + 0.3); return (
		<C key={i} x={0} y={(i - (n - 1) / 2) * h} style={{transform: `translateX(${(1 - u) * (i % 2 ? 300 : -300)}px)`, opacity: u}}>
			<div data-q="card" style={{...plate(c), flexShrink: 0, width: 760, height: h - 22, borderRadius: 38, display: 'flex', alignItems: 'center', gap: 28, padding: '0 34px', boxSizing: 'border-box'}}>
				<svg width={h * 0.52} height={h * 0.52} viewBox="-65 -65 130 130" style={{flexShrink: 0, transform: `scale(${pop(t, a + 0.18, fps, 9)})`}}><Mark ok={!e.bad} pal={pal} /></svg>
				<div style={{fontFamily: TIGHT, fontWeight: 800, fontSize: fitSize(s, 66, 570, TIGHT), color: c.fg, whiteSpace: 'nowrap'}}>{s}</div>
			</div>
		</C>); })}</>;
};
const Talk: React.FC<SceneProps> = ({e, t, fps, c, pal}) => {
	const msg = e.text ?? '', a = e.t + 0.2, b = a + Math.min(1.1, (e.d ?? 3) * 0.35), n = Math.round(msg.length * iv(t, a, b, 0, 1, (u) => u)), r = b + 0.35, s1 = fitSize(msg, 62, 560, TIGHT);
	return (
		<>
			<C x={90} y={-150} style={{transform: `scale(${pop(t, a - 0.1, fps)})`}}>
				<div data-q="card" style={{flexShrink: 0, background: `linear-gradient(140deg, ${pal.a}, ${pal.deep})`, borderRadius: '54px 54px 14px 54px', padding: '38px 44px', fontFamily: TIGHT, fontWeight: 800, fontSize: s1, color: '#fff', whiteSpace: 'pre', minWidth: 200, boxShadow: '0 24px 60px rgba(0,0,0,.28)'}}>{msg.slice(0, n) || ' '}{n < msg.length ? '|' : ''}</div>
			</C>
			{t > r - 0.25 ? <C x={-320} y={80} style={{transform: `scale(${pop(t, r - 0.25, fps)})`}}><Ico name="claude" s={140} pal={pal} /></C> : null}
			{e.sub && t > r ? <C x={70} y={80} style={{transform: `scale(${pop(t, r, fps)})`}}>
				<div data-q="card" style={{...plate(c), flexShrink: 0, borderRadius: '54px 54px 54px 14px', padding: '38px 44px', fontFamily: TIGHT, fontWeight: 800, fontSize: fitSize(e.sub, 62, 480, TIGHT), color: c.fg, whiteSpace: 'nowrap'}}>{e.sub}</div>
			</C> : null}
		</>
	);
};
export const KINDS: Record<string, React.FC<SceneProps>> = {title: Title, count: Count, prices: Prices, folder: Folder, flow: Flow, lens: Lens, phone: Phone, editor: Editor, wave: Wave, thing: Obj, button: Button, steps: Steps, talk: Talk};

// ─── фон ───
export const Back: React.FC<{t: number; tone: Tone; pal: Pal}> = ({t, tone, pal}) => {
	if (tone === 'light') return (
		<AbsoluteFill style={{background: pal.light}}>
			<div style={{position: 'absolute', left: 520 + Math.sin(t * 0.7) * 60, top: -160, width: 820, height: 820, borderRadius: '50%', background: pal.soft, filter: 'blur(110px)'}} />
			<div style={{position: 'absolute', left: -260, top: 1100 + Math.cos(t * 0.6) * 60, width: 820, height: 820, borderRadius: '50%', background: pal.a, opacity: 0.4, filter: 'blur(140px)'}} />
			<AbsoluteFill style={{backgroundImage: `radial-gradient(${pal.ink}1F 3px, transparent 3.5px)`, backgroundSize: '60px 60px', backgroundPosition: `${t * 14}px ${t * 9}px`}} />
		</AbsoluteFill>
	);
	if (tone === 'color') return (
		<AbsoluteFill style={{background: `linear-gradient(150deg, ${pal.a}, ${pal.deep} 62%, ${pal.ink})`}}>
			{[0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', left: -500, top: -200 + i * 720 + Math.sin(t * 0.7 + i) * 70, width: 2200, height: 260, transform: 'rotate(-32deg)', background: i % 2 ? `${pal.ink}66` : 'rgba(255,255,255,.22)', filter: 'blur(60px)'}} />)}
		</AbsoluteFill>
	);
	return (
		<AbsoluteFill style={{background: `radial-gradient(120% 70% at 60% 30%, ${pal.deep}66, #06080D 70%)`}}>
			{[0, 1, 2, 3].map((i) => <div key={i} style={{position: 'absolute', left: -300, top: 260 + i * 430 + Math.sin(t * 0.8 + i) * 30, width: 1700, height: 3, background: `linear-gradient(90deg, transparent, ${pal.a}, transparent)`, opacity: 0.32, transform: 'rotate(-18deg)'}} />)}
			<div style={{position: 'absolute', left: 560, top: 1050 + Math.sin(t) * 40, width: 700, height: 700, borderRadius: '50%', background: pal.a, opacity: 0.16, filter: 'blur(120px)'}} />
		</AbsoluteFill>
	);
};

/** сүрөттүн орду: терезенин асты (же жаны), Reels иконкаларына тийбейт */
export function slotOf(e: StageEv, rect: Rect, zone?: Zone): {cx: number; cy: number; s: number} {
	if (e.mode === 'over' && zone) {
		const [a, b] = zone.below;
		return {cx: 478, cy: (a + b) / 2, s: Math.min(0.98, (b - a) / 640)};
	}
	const y0 = rect.y + rect.h + 34, y1 = SAFE.bottom - 10;
	return {cx: 478, cy: (y0 + y1) / 2, s: Math.min(1, (y1 - y0) / 640)};
}
export const Stage: React.FC<{e: StageEv; t: number; fps: number; pal: Pal; tone: Tone; rect: Rect; zone?: Zone; cont?: boolean}> = ({e, t, fps, pal, tone, rect, zone, cont}) => {
	const K = e.kind === 'custom' ? CUSTOM[e.name ?? ''] : KINDS[e.kind ?? 'title'];
	if (!K) throw new Error(`stage: «${e.kind}${e.name ? '/' + e.name : ''}» деген сахна жок. Барлары: ${Object.keys(KINDS).join(', ')}, custom/${Object.keys(CUSTOM).join('|')}`);
	const s = slotOf(e, rect, zone), // видео терезеге кирип бүткүчө сүрөт күтөт — жүздүн үстүнөн өтпөйт
		gate = cont || e.mode === 'over' ? 1 : iv(t, e.t + 0.17, e.t + 0.27),
		o = iv(t, end(e) - 0.24, end(e), 1, 0, Easing.in(Easing.quad)), live = 1 + 0.03 * iv(t, e.t, end(e), 0, 1, (u) => u);
	const [sl, sr] = e.face === 'right' ? [70, rect.x - 36] : [rect.x + rect.w + 36, 1010];
	return (<>
		{e.side && (e.face === 'right' || e.face === 'left') && e.mode !== 'over' ? (
			<div style={{position: 'absolute', left: sl, width: sr - sl, top: rect.y, height: rect.h, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: o * iv(t, e.t + 0.26, e.t + 0.3)}}>
				<T t={t} at={e.t + 0.3} text={e.side} size={130} w={sr - sl} color={inkOf(tone, pal).fg} hot={inkOf(tone, pal).hot} />
			</div>
		) : null}
		<div style={{position: 'absolute', left: s.cx - 400, top: s.cy - 320, width: 800, height: 640, opacity: o * gate, transform: `translateY(${(1 - o) * -90 + (1 - gate) * 40}px) scale(${s.s * live})`, filter: o < 0.98 ? `blur(${(1 - o) * 14}px)` : undefined}}>
			<K e={e} t={t} fps={fps} pal={pal} c={inkOf(tone, pal)} />
		</div>
	</>);
};
