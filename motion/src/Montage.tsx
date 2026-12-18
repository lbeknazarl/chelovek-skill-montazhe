import React, {useMemo} from 'react';
import {
	AbsoluteFill,
	Audio,
	Easing,
	interpolate,
	OffthreadVideo,
	Sequence,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as loadOswald} from '@remotion/google-fonts/Oswald';
import {STYLES} from './styles';
import {palFor, Pal} from './palette';
import {BwOverlay, Broll, Chat, GlassBack, GlassCard, List, VersusGlass, WINDOW} from './extras';
import {HeroLook, lookOf, MultScene, SceneEv} from './mult';
import {PaperWorld, paperOutfit} from './paper';
import {Anim, isTall} from './anim';

const MONT = loadMontserrat('normal', {weights: ['800'], subsets: ['cyrillic', 'cyrillic-ext', 'latin']}).fontFamily;
const OSW = loadOswald('normal', {weights: ['700'], subsets: ['cyrillic', 'cyrillic-ext', 'latin']}).fontFamily;

export type Word = {w: string; s: number; e: number};
export type Ev = {
	type: 'hook' | 'big' | 'title' | 'pill' | 'zoom' | 'sfx' | 'follow' | 'bw' | 'list' | 'broll' | 'card' | 'window' | 'chat' | 'scene' | 'versus' | 'anim';
	t: number;
	d?: number;
	text?: string;
	sub?: string;
	line3?: string; // «Сулуулук» стилинде үчүнчү сары сап
	name?: string; // sfx: үндүн аты; follow: @аккаунт
	sfx?: string | null; // үндү алмаштыруу же өчүрүү (null)
	vol?: number;
	scale?: number; // zoom
	y?: number; // 0 үстү … 1 асты
	items?: string[]; // list, scene steps
	times?: number[]; // list/steps: ар бир саптын убактысы (сөздүн s)
	src?: string; // broll: motion/public/broll/<src>; anim: motion/public/anim/<src>.mp4
	from?: number; // broll: видеонун кайсы секундунан
	icon?: string; // card: claude | folder | file
	reply?: string; // chat: жооп
	file?: string; // chat: файлдын аты
	kind?: string; // scene: title | steps | chat | done | hero
	mode?: 'full' | 'half' | 'side' | 'pip'; // scene: full | half | side; anim: full | half | pip
	rate?: number; // anim: ылдамдыгы (1 — кадимки)
	box?: number[]; // anim: сүрөттүн орду (montaj.py кошот)
	bg?: string; // anim: фондун түсү (montaj.py кошот)
	pose?: string; // scene: wave | point | cheer | think | sad
	curtain?: boolean; // paper: перде керек эмес болсо false
	mark?: 'ok' | 'bad'; // scene icon: ✓ же ✗
	bad?: boolean; // card: кызыл ✗ (ката, «болбойт»)
	win?: number; // versus / scene versus: жеңген тарап 0 же 1
};
export type MontageProps = {
	duration: number;
	style?: string; // sary | coach | glass | neon | krasota | mult | paper
	palette?: string; // blue | purple | green (жок болсо — стилдин өз түсү)
	hero?: HeroLook; // mult/paper каармандын кийими: {coat, pants, hair, skin, inner, hairStyle}
	accent: string;
	subY: number;
	subs: 'word' | 'none';
	words: Word[];
	cuts: number[];
	events: Ev[];
	sounds: Record<string, {dur: number; peak: number}>;
};

const W = 1080;
const H = 1920;
const BASE = 1.08; // негизги план
const ALT = 1.15; // ар бир кесимде алмашат — кесим билинбейт
const SFX_VOL = 0.62;
const DEFAULT_SFX: Record<string, string | null> = {
	hook: 'whoosh_hook',
	big: 'kick',
	title: 'whoosh',
	pill: 'pop',
	follow: 'pop',
	zoom: null,
	sfx: null,
	bw: 'bass',
	list: null,
	broll: 'whoosh_fast',
	card: null,
	window: 'whoosh',
	chat: 'pop',
	scene: 'whoosh',
	versus: 'pop',
	anim: 'whoosh',
};

const ease = Easing.bezier(0.33, 0, 0.2, 1);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const end = (e: Ev) => e.t + (e.d ?? 1);
const active = (evs: Ev[], t: number, types: Ev['type'][]) =>
	evs.find((e) => types.includes(e.type) && t >= e.t && t < (e.type === 'follow' ? 1e9 : end(e)));

const stroke = (px: number): React.CSSProperties => ({
	WebkitTextStroke: `${px}px #000`,
	paintOrder: 'stroke fill',
	textShadow: '0 8px 24px rgba(0,0,0,0.45)',
});

// ─── наездды эсептөө ───
function useZoom(p: MontageProps, BASE: number, ALT: number) {
	// бири-биринен 1,2 с жакын кесимдер алмашпайт — кадр «секирбейт»
	const steps = useMemo(() => {
		const out: number[] = [];
		for (const c of p.cuts) if (!out.length || c - out[out.length - 1] >= 1.2) out.push(c);
		return out;
	}, [p.cuts]);
	return (t: number) => {
		const n = steps.filter((c) => c <= t).length;
		let z = n % 2 === 0 ? BASE : ALT;
		const hook = p.events.find((e) => e.type === 'hook');
		if (hook && t < end(hook)) {
			z = interpolate(t, [hook.t, end(hook)], [1.0, BASE], {...clamp, easing: ease});
		}
		const zoom = active(p.events, t, ['zoom']);
		if (zoom) {
			const k = interpolate(t, [zoom.t, zoom.t + 0.2, end(zoom) - 0.15, end(zoom)], [0, 1, 1, 0], {...clamp, easing: ease});
			z = z + ((zoom.scale ?? 1.15) - z) * k;
		}
		const big = active(p.events, t, ['big']);
		if (big) {
			const k = interpolate(t, [big.t, big.t + 0.13], [0, 1], {...clamp, easing: ease});
			z *= 1 + 0.07 * k;
		}
		return z;
	};
}

// ─── субтитр: бир сөз, көкүрөктө ───
const Subtitle: React.FC<{p: MontageProps; t: number; fps: number}> = ({p, t, fps}) => {
	if (p.subs === 'none') return null;
	let i = -1;
	for (let k = 0; k < p.words.length; k++) if (p.words[k].s <= t) i = k;
	if (i < 0) return null;
	const w = p.words[i];
	const next = p.words[i + 1];
	if ((next && t >= next.s) || t > w.e + 0.6) return null;
	const text = w.w.toUpperCase();
	const size = Math.min(96, 900 / Math.max(1, text.length * 0.68));
	const f = (t - w.s) * fps;
	const s = interpolate(f, [0, 3], [0.82, 1], {...clamp, easing: ease});
	return (
		<div
			style={{
				position: 'absolute',
				left: 70,
				right: 70,
				top: p.subY * H - size * 0.6,
				textAlign: 'center',
				fontFamily: MONT,
				fontWeight: 800,
				fontSize: size,
				lineHeight: 1.1,
				color: p.accent,
				transform: `scale(${s})`,
				...stroke(Math.round(size * 0.13)),
			}}
		>
			{text}
		</div>
	);
};

// ─── чоң сөз ───
const Big: React.FC<{e: Ev; p: MontageProps; t: number; fps: number}> = ({e, p, t, fps}) => {
	const f = (t - e.t) * fps;
	const left = (end(e) - t) * fps;
	const text = (e.text ?? '').toUpperCase();
	const size = Math.min(250, 900 / Math.max(1, text.length * 0.56));
	const s = spring({frame: f, fps, config: {damping: 14, stiffness: 220}, from: 1.35, to: 1});
	const o = Math.min(interpolate(f, [0, 3], [0, 1], clamp), interpolate(left, [0, 3], [0, 1], clamp));
	const y = (e.y ?? 0.5) * H;
	return (
		<div style={{position: 'absolute', left: 60, right: 60, top: y - size * 0.75, textAlign: 'center', opacity: o}}>
			{e.sub ? (
				<div style={{fontFamily: MONT, fontWeight: 800, fontSize: 58, color: '#fff', marginBottom: 22, ...stroke(8)}}>
					{e.sub.toUpperCase()}
				</div>
			) : null}
			<div
				style={{
					fontFamily: OSW,
					fontWeight: 700,
					fontSize: size,
					lineHeight: 1,
					color: p.accent,
					transform: `scale(${s})`,
					...stroke(Math.round(size * 0.07)),
				}}
			>
				{text}
			</div>
		</div>
	);
};

// ─── толук экран карта ───
const Title: React.FC<{e: Ev; p: MontageProps; t: number; fps: number}> = ({e, p, t, fps}) => {
	const f = (t - e.t) * fps;
	const left = (end(e) - t) * fps;
	const o = Math.min(interpolate(f, [0, 5], [0, 1], clamp), interpolate(left, [0, 4], [0, 1], clamp));
	const dy = interpolate(f, [0, 8], [50, 0], {...clamp, easing: ease});
	const text = (e.text ?? '').toUpperCase();
	const size = Math.min(170, 920 / Math.max(1, Math.max(...text.split('\n').map((l) => l.length)) * 0.55));
	return (
		<AbsoluteFill style={{opacity: o, justifyContent: 'center', alignItems: 'center'}}>
			<AbsoluteFill style={{background: 'rgba(0,0,0,0.45)'}} />
			<div style={{position: 'absolute', left: 70, right: 70, top: (e.y ?? 0.4) * H - size, textAlign: 'center', transform: `translateY(${dy}px)`}}>
				<div style={{fontFamily: OSW, fontWeight: 700, fontSize: size, lineHeight: 1.02, color: '#fff', whiteSpace: 'pre-line', ...stroke(0)}}>
					{text}
				</div>
				{e.sub ? (
					<div style={{fontFamily: MONT, fontWeight: 800, fontSize: 60, color: p.accent, marginTop: 24}}>{e.sub}</div>
				) : null}
			</div>
		</AbsoluteFill>
	);
};

// ─── кичине белги ───
const Pill: React.FC<{e: Ev; t: number; fps: number}> = ({e, t, fps}) => {
	const f = (t - e.t) * fps;
	const left = (end(e) - t) * fps;
	const s = spring({frame: f, fps, config: {damping: 13, stiffness: 240}});
	const o = interpolate(left, [0, 3], [0, 1], clamp);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: (e.y ?? 0.42) * H - 50, display: 'flex', justifyContent: 'center', opacity: o}}>
			<div
				style={{
					transform: `scale(${s})`,
					background: '#fff',
					color: '#111',
					borderRadius: 60,
					padding: '18px 40px',
					fontFamily: MONT,
					fontWeight: 800,
					fontSize: 52,
					boxShadow: '0 14px 40px rgba(0,0,0,0.35)',
					maxWidth: 900,
					textAlign: 'center',
				}}
			>
				{e.text}
			</div>
		</div>
	);
};

// ─── подписка (аягына чейин турат) ───
const Follow: React.FC<{e: Ev; p: MontageProps; t: number; fps: number}> = ({e, p, t, fps}) => {
	const f = (t - e.t) * fps;
	const s = spring({frame: f, fps, config: {damping: 13, stiffness: 200}});
	const done = t >= e.t + 0.7;
	const press = interpolate(f, [19, 21, 24], [1, 0.9, 1], clamp);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: (e.y ?? p.subY) * H - 70, display: 'flex', justifyContent: 'center'}}>
			<div
				style={{
					transform: `scale(${s})`,
					display: 'flex',
					alignItems: 'center',
					gap: 22,
					background: '#fff',
					borderRadius: 80,
					padding: '18px 18px 18px 40px',
					boxShadow: '0 16px 44px rgba(0,0,0,0.35)',
				}}
			>
				<div style={{fontFamily: MONT, fontWeight: 800, fontSize: 46, color: '#111'}}>{e.name ?? '@'}</div>
				<div
					style={{
						transform: `scale(${press})`,
						background: done ? '#E9E9E9' : p.accent,
						color: '#111',
						borderRadius: 60,
						padding: '16px 34px',
						fontFamily: MONT,
						fontWeight: 800,
						fontSize: 42,
					}}
				>
					{done ? '✓ Подписка' : 'Подписка'}
				</div>
			</div>
		</div>
	);
};

// ─── үндөр: үндүн эң катуу жери окуянын кадрына туура келет ───
type Cue = {name: string; t: number; vol: number};
const itemTimes = (e: Ev, lead: number, n: number) =>
	new Array(n).fill(0).map((_, k) => e.times?.[k] ?? e.t + lead + (k * ((e.d ?? 2) - lead - 0.2)) / Math.max(1, n));
function extraCues(e: Ev, style: string | undefined, vol: number): Cue[] {
	const out: Cue[] = [];
	const add = (name: string, t: number, v = vol) => out.push({name, t, vol: v});
	const n = e.items?.length ?? 0;
	if (e.type === 'list') itemTimes(e, 0, n).forEach((t) => add('pop', t));
	if (e.type === 'card') {
		add('bubble', e.t);
		add(e.bad ? 'knock' : 'stamp', end(e) - 0.35, vol * 0.8);
	}
	const vsAt = e.t + Math.min((e.d ?? 2) * 0.45, 1.0);
	if (e.type === 'versus' || (e.type === 'scene' && e.kind === 'versus')) {
		add('stamp', vsAt);
		add('knock', vsAt + 0.2, vol * 0.8);
	}
	if (e.type === 'scene' && e.kind === 'icon') {
		add(style === 'paper' ? 'pop_hard' : 'pop', e.t + 0.15);
		if (e.mark) add(e.mark === 'ok' ? 'stamp' : 'knock', e.t + Math.min((e.d ?? 2) * 0.5, 1.0));
	}
	if (e.type === 'chat') {
		add('typing', e.t + 0.25 + 0.4, vol * 0.45);
		add('pop_dry', e.t + 0.55 + Math.min(1.2, (e.d ?? 3) * 0.35));
	}
	if (e.type === 'scene') {
		const paper = style === 'paper';
		const k = e.kind ?? 'hero';
		if (k === 'title') add(paper ? 'pop_hard' : 'bonk', e.t + (paper ? 0.1 : 0.31));
		if (k === 'steps') itemTimes(e, 0.4, n || 3).forEach((t) => add(paper ? 'pop_bubble' : 'key', t));
		if (k === 'chat') {
			add('typing', e.t + 0.6, vol * 0.45);
			add('stamp', end(e) - 0.4);
		}
		if (k === 'done') add('stamp', e.t + (paper ? 0.2 : 0.25));
		if (k === 'hero' && !paper) add('pop', e.t + 0.15);
		if (k === 'hero' && paper && e.text) add('pop_hard', e.t + 0.1);
	}
	return out;
}
const Sounds: React.FC<{p: MontageProps; fps: number}> = ({p, fps}) => {
	const list: Cue[] = [];
	for (const e of p.events) {
		const name = e.type === 'sfx' ? e.name ?? null : e.sfx === undefined ? (e.type === 'anim' && e.mode === 'pip' ? 'pop' : DEFAULT_SFX[e.type]) : e.sfx;
		if (name) list.push({name, t: e.t, vol: e.vol ?? SFX_VOL});
		if (e.type === 'follow' && e.sfx !== null) list.push({name: 'tap', t: e.t + 0.7, vol: e.vol ?? SFX_VOL});
		if (e.sfx !== null) list.push(...extraCues(e, p.style, e.vol ?? SFX_VOL));
	}
	const ok = list.filter((x) => p.sounds[x.name]);
	return (
		<>
			{ok.map((x, i) => (
				<Sequence key={i} from={Math.round((x.t - p.sounds[x.name].peak) * fps)} durationInFrames={Math.ceil(p.sounds[x.name].dur * fps) + 2}>
					<Audio src={staticFile(`sounds/${x.name}.wav`)} volume={x.vol} />
				</Sequence>
			))}
		</>
	);
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
// окуянын кирүү/чыгуу ийри сызыгы 0→1→0
const ramp = (e: Ev, t: number, inS = 0.35, outS = 0.35) =>
	interpolate(t, [e.t, e.t + inS, end(e) - outS, end(e)], [0, 1, 1, 0], {...clamp, easing: Easing.inOut(Easing.cubic)});

export const Montage: React.FC<MontageProps> = (p) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	const kit = p.style ? STYLES[p.style] : undefined;
	const pal: Pal = palFor(p.style, p.palette, p.accent);
	const neonDefault = p.style === 'neon' && !p.palette && p.accent.toUpperCase() === '#F5D24F';
	const accent = neonDefault ? '#FF2D2D' : pal.a;
	const look = lookOf(p.hero);
	const isPaper = p.style === 'paper';
	if (isPaper) paperOutfit(p.hero);
	const zoomAt = useZoom(p, kit ? kit.zoom[0] : BASE, kit ? kit.zoom[1] : ALT);
	const z = zoomAt(t);
	const title = active(p.events, t, ['title']);
	const big = active(p.events, t, ['big']);
	const follow = active(p.events, t, ['follow']);
	const bw = active(p.events, t, ['bw']);
	const scene = active(p.events, t, ['scene']);
	const sceneMode = scene ? scene.mode ?? 'full' : null;
	const blur = title ? interpolate((t - title.t) * fps, [0, 5], [0, 22], clamp) * interpolate((end(title) - t) * fps, [0, 4], [0, 1], clamp) : 0;
	const winK = Math.max(0, ...p.events.filter((e) => e.type === 'window').map((e) => ramp(e, t)));
	const halfK = Math.max(0, ...p.events.filter((e) => (e.type === 'scene' || e.type === 'anim') && e.mode === 'half').map((e) => ramp(e, t, 0.3, 0.25)));
	const filters = [blur ? `blur(${blur}px)` : '', bw ? 'grayscale(1) contrast(1.12)' : ''].filter(Boolean).join(' ');
	// видео терезеге кирет (window): өлчөмү жана тегерек бурчтары акырындап өзгөрөт
	const cw = lerp(W, WINDOW.w, winK), ch = lerp(H, WINDOW.h, winK);
	const vs = Math.max(cw / W, ch / H);
	const ev = (e: Ev, i: number) => {
		const x = {e: e as never, t, fps, pal};
		if (e.type === 'list') return <List key={i} {...x} />;
		if (e.type === 'card') return <GlassCard key={i} {...x} />;
		if (e.type === 'chat') return <Chat key={i} {...x} />;
		if (e.type === 'versus') return <VersusGlass key={i} {...x} />;
		return null;
	};
	const panel = active(p.events, t, ['card', 'chat', 'versus']);
	const brollOn = active(p.events, t, ['broll']);
	const anim = active(p.events, t, ['anim']);
	const animFull = !!anim && (isPaper || (anim.mode ?? 'full') === 'full');
	const hideSubs = !!(big || title || follow || panel) || (animFull && isTall(anim as never)) || (sceneMode === 'full' && ['chat', 'steps'].includes(scene?.kind ?? ''));
	// «Сулуулук»: видео-вставка учурунда субтитр баш тегерегинин астында
	const subP = sceneMode === 'full' || animFull ? {...p, subY: 0.7} : halfK > 0.5 ? {...p, subY: Math.min(0.72, p.subY + 400 / H)} : brollOn && p.style === 'krasota' ? {...p, subY: 0.3} : p;

	return (
		<AbsoluteFill style={{background: isPaper ? pal.light : '#000'}}>
			{isPaper ? (
				<>
					<Audio src={staticFile('video.mp4')} />
					<AbsoluteFill style={{transform: `scale(${z})`, transformOrigin: '50% 60%'}}>
						<PaperWorld t={t} pal={pal} scenes={p.events.filter((e) => e.type === 'scene') as SceneEv[]} word={null} heroOn />
					</AbsoluteFill>
				</>
			) : (
				<>
					{winK > 0 ? <GlassBack t={t} pal={pal} /> : null}
					<div style={{position: 'absolute', left: lerp(0, WINDOW.x, winK), top: lerp(0, WINDOW.y, winK) + halfK * 400, width: cw, height: ch,
						borderRadius: lerp(0, WINDOW.r, winK), overflow: 'hidden',
						boxShadow: winK > 0 ? `0 30px 80px rgba(0,0,0,${0.5 * winK}), 0 0 0 ${3 * winK}px rgba(255,255,255,0.35)` : undefined}}>
						<div style={{position: 'absolute', left: (cw - W * vs) / 2, top: ch * 0.4 - H * vs * 0.4, width: W * vs, height: H * vs}}>
							<AbsoluteFill style={{transform: `scale(${vs})`, transformOrigin: "0 0", width: W, height: H}}>
								<AbsoluteFill style={{transform: `scale(${z})`, transformOrigin: '50% 40%', filter: filters || undefined}}>
									<OffthreadVideo src={staticFile('video.mp4')} style={{width: W, height: H, objectFit: 'cover'}} />
								</AbsoluteFill>
							</AbsoluteFill>
						</div>
					</div>
				</>
			)}
			{kit?.Overlay ? <kit.Overlay /> : null}
			{bw ? <BwOverlay e={bw as never} t={t} fps={fps} /> : null}
			{p.events.map((e, i) =>
				e.type === 'broll' && t >= e.t && t < end(e) ? <Broll key={i} e={e as never} t={t} fps={fps} circle={p.style === 'krasota'} zoom={z} /> : null,
			)}
			{!isPaper && scene ? <MultScene e={scene as SceneEv} t={t} fps={fps} pal={pal} look={look} /> : null}
			{p.events.map((e, i) =>
				e.type === 'anim' && t >= e.t && t < end(e) ? <Anim key={i} e={(isPaper ? {...e, mode: 'full'} : e) as never} t={t} fps={fps} pal={pal} /> : null,
			)}
			{!hideSubs ? (
				kit ? <kit.Subtitle p={subP} t={t} fps={fps} accent={accent} pal={pal} /> : <Subtitle p={{...subP, accent}} t={t} fps={fps} />
			) : null}
			{p.events.map((e, i) => {
				if (e.type === 'follow') return t >= e.t ? <Follow key={i} e={e} p={{...p, accent}} t={t} fps={fps} /> : null;
				if (t < e.t || t >= end(e)) return null;
				if (e.type === 'big') return kit ? <kit.Big key={i} e={e} p={p} t={t} fps={fps} accent={accent} pal={pal} look={look} /> : <Big key={i} e={e} p={{...p, accent}} t={t} fps={fps} />;
				if (e.type === 'title') return kit ? <kit.Title key={i} e={e} p={p} t={t} fps={fps} accent={accent} pal={pal} look={look} /> : <Title key={i} e={e} p={{...p, accent}} t={t} fps={fps} />;
				if (e.type === 'pill') return <Pill key={i} e={e} t={t} fps={fps} />;
				return ev(e, i);
			})}
			<Sounds p={p} fps={fps} />
		</AbsoluteFill>
	);
};
