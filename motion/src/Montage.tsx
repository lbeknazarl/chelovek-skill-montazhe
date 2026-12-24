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
import {BwOverlay, Broll, Chat, GlassBack, GlassCard, List, VersusGlass} from './extras';
import {faceBox, FaceData, fitSize, isBoard, moves, place, rectOf, viewAt, zoneFor} from './layout';
import {Back, iv, Stage, StageEv, Tone} from './stage';
import {Probe} from './qa';
import {HeroLook, lookOf, MultScene, SceneEv} from './mult';
import {PaperWorld, paperOutfit} from './paper';
import {Anim, isTall} from './anim';

const MONT = loadMontserrat('normal', {weights: ['800'], subsets: ['cyrillic', 'cyrillic-ext', 'latin']}).fontFamily;
const OSW = loadOswald('normal', {weights: ['700'], subsets: ['cyrillic', 'cyrillic-ext', 'latin']}).fontFamily;

export type Word = {w: string; s: number; e: number};
export type Ev = {
	type: 'hook' | 'big' | 'title' | 'pill' | 'zoom' | 'sfx' | 'follow' | 'bw' | 'list' | 'broll' | 'card' | 'window' | 'chat' | 'scene' | 'versus' | 'anim' | 'stage';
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
	icon?: string; // card: claude | folder | file; stage: сүрөтү
	tone?: Tone; // stage: dark | light | color (жазбаса — кезектешет)
	face?: string; // stage/window: видеонун терезеси top | right | left | circle | big
	side?: string; // stage, face: right|left — терезенин жанындагы чоң сөз
	screen?: string; n?: number; pick?: number; icons?: string[];
	unit?: string; // stage: калганын stage.tsx'тен кара (n, from, icons, pick, screen…)
	reply?: string; // chat: жооп
	file?: string; // chat: файлдын аты
	kind?: string; // scene: title | steps | chat | done | hero
	mode?: 'full' | 'half' | 'side' | 'pip' | 'over'; // scene: full | half | side; anim: full | half | pip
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
	face?: FaceData; // work/face.json — жүздүн орду (montaj.py кошот)
	qa?: boolean; // текшерүү: видеосуз, ченөө менен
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
	stage: 'whoosh',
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
		const locked = !!p.face; // наезд-хук жана кесим тепкичтери cut.mp4'төн эле бар (face.py)
		let z = locked ? 1 : n % 2 === 0 ? BASE : ALT;
		const hook = p.events.find((e) => e.type === 'hook');
		if (!locked && hook && t < end(hook)) {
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
	const size = fitSize(text, 96, 660, MONT);
	const f = (t - w.s) * fps;
	const s = interpolate(f, [0, 3], [0.82, 1], {...clamp, easing: ease});
	return (
		<div
			data-q="sub"
			style={{
				position: 'absolute',
				left: 140,
				right: 140,
				top: p.subY * H,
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
	const size = fitSize(text, 230, 660, OSW, 700);
	const s = spring({frame: f, fps, config: {damping: 14, stiffness: 220}, from: 1.35, to: 1});
	const o = Math.min(interpolate(f, [0, 3], [0, 1], clamp), interpolate(left, [0, 3], [0, 1], clamp));
	return (
		<div data-q="big" style={{position: 'absolute', left: 140, right: 140, top: (e.y ?? 0.5) * H, textAlign: 'center', opacity: o}}>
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

// ─── кичине белги ───
const Pill: React.FC<{e: Ev; t: number; fps: number}> = ({e, t, fps}) => {
	const f = (t - e.t) * fps;
	const left = (end(e) - t) * fps;
	const s = spring({frame: f, fps, config: {damping: 13, stiffness: 240}});
	const o = interpolate(left, [0, 3], [0, 1], clamp);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: (e.y ?? 0.6) * H, display: 'flex', justifyContent: 'center', opacity: o}}>
			<div
				data-q="card"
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
		<div style={{position: 'absolute', left: 0, right: 100, top: (e.y ?? p.subY) * H, display: 'flex', justifyContent: 'center'}}>
			<div
				data-q="card"
				style={{
					transform: `scale(${s})`,
					display: 'flex',
					alignItems: 'center',
					gap: 16,
					background: '#fff',
					borderRadius: 80,
					padding: '18px 18px 18px 34px',
					boxShadow: '0 16px 44px rgba(0,0,0,0.35)',
				}}
			>
				<div style={{fontFamily: MONT, fontWeight: 800, whiteSpace: 'nowrap', fontSize: fitSize(e.name ?? '@', 50, 372, MONT), color: '#111'}}>{e.name ?? '@'}</div>
				<div
					style={{
						transform: `scale(${press})`,
						background: done ? '#E9E9E9' : p.accent,
						color: '#111',
						borderRadius: 60,
						padding: '18px 26px',
						fontFamily: MONT,
						fontWeight: 800,
						fontSize: 44,
						whiteSpace: 'nowrap',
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
	if (e.type === 'stage') {
		const k = e.kind ?? 'title', d = e.d ?? 2, tt = (i: number, m: number, lead: number) => e.times?.[i] ?? e.t + lead + (i * Math.max(0.2, d - lead - 0.7)) / Math.max(1, m);
		if (k === 'title') add('kick', e.t + 0.2);
		if (k === 'count') add('bass', e.t + 0.15 + Math.min(1.1, d * 0.5), vol * 0.9);
		if (k === 'prices' || k === 'steps') for (let i = 0; i < n; i++) add(i % 2 ? 'tap_hard' : 'stamp', tt(i, n, 0.15) + 0.12);
		if (k === 'flow') for (let i = 0; i < n; i++) add(i % 2 ? 'pop_dry' : 'tap', tt(i, n, 0.3));
		if (k === 'folder') { [0, 3, 6, 9].forEach((i) => add('card', e.t + 0.9 + (i * Math.max(0.3, d - 1.82)) / 12, vol * 0.7)); add('stamp', end(e) - 0.55); }
		if (k === 'lens') { add('tap', e.t + 0.2); add('shutter', e.times?.[0] ?? e.t + 0.7); }
		if (k === 'phone' && (e.mark || e.bad)) add(e.mark === 'ok' ? 'stamp' : 'knock', e.times?.[0] ?? e.t + d * 0.55);
		if (k === 'phone' && e.screen === 'camera') add('shutter', e.t + 0.85);
		if (k === 'editor') for (let i = 0; i < 5; i++) add(e.bad ? 'click' : 'tap', e.t + 0.55 + (i * (d - 0.6) * 0.75) / 5, vol * 0.8);
		if (k === 'thing') { add('tap_hard', e.t + 0.35, vol * 0.7); if (e.mark) add(e.mark === 'ok' ? 'stamp' : 'knock', e.times?.[0] ?? e.t + Math.min(1, d * 0.5)); }
		if (k === 'button') add('click', e.times?.[0] ?? e.t + d * 0.5);
		if (k === 'talk') { add('typing', e.t + 0.6, vol * 0.45); add('pop_dry', e.t + 0.55 + Math.min(1.1, d * 0.35)); }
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

const FULL_TITLE = ['coach', 'mult', 'paper']; // булардын title'ы толук экранды жабат; калганында жүз терезеде калат
export const Montage: React.FC<MontageProps> = (p0) => {
	const events = useMemo(() => p0.events.map((e) => (e.type === 'title' && !FULL_TITLE.includes(p0.style ?? '') ? {...e, type: 'stage' as const, kind: 'title'} : e)), [p0.events, p0.style]);
	return <Main {...p0} events={events} />;
};
const Main: React.FC<MontageProps> = (p) => {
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
	const big = active(p.events, t, ['big']);
	const follow = active(p.events, t, ['follow']);
	const bw = active(p.events, t, ['bw']);
	const scene = active(p.events, t, ['scene']);
	const sceneMode = scene ? scene.mode ?? 'full' : null;
	const half = (tt: number) => Math.max(0, ...p.events.filter((e) => (e.type === 'scene' || e.type === 'anim') && e.mode === 'half').map((e) => ramp(e, tt, 0.3, 0.25)));
	const halfK = half(t);
	// видео толук экранда же терезеде; терезеде мурун ар дайым ортодо
	const L = useMemo(() => {
		const mv = moves(p.events, p.face);
		const at = (tt: number) => viewAt(p.face, mv, tt, zoomAt(tt), half(tt) * 400);
		const boards = p.events.filter((e) => e.type === 'stage' && e.mode !== 'over').sort((a, b) => a.t - b.t);
		const tones: Tone[] = ['dark', 'light', 'color'];
		const tone = new Map<Ev, Tone>();
		boards.forEach((e, i) => tone.set(e, e.tone ?? tones[(i + (p.style === 'glass' || !p.style ? 0 : 1)) % 3]));
		// жүз аркылуу өтпөгөн жерлер: ар бир окуя үчүн өзүнчө
		const zone = new Map<Ev, ReturnType<typeof zoneFor>>();
		p.events.forEach((e) => { if (!['sfx', 'zoom', 'hook', 'bw', 'broll', 'window'].includes(e.type)) zone.set(e, zoneFor(p.face, at, e.t + 0.1, (e.type === 'follow' ? p.duration : end(e)) - 0.1)); });
		// субтитр роликтин бою бир бийиктикте: толук экрандагы эң төмөн ээктин астында
		const chins: number[] = [];
		for (let tt = 0; tt < p.duration; tt += 0.1) { const v = at(tt); if (v.k < 0.02 && half(tt) < 0.02) chins.push(faceBox(p.face, v, tt).head.b); }
		chins.sort((a, b) => a - b);
		const chin = chins.length ? chins[Math.min(chins.length - 1, Math.floor(chins.length * 0.97))] : 1000;
		return {at, tone, zone, subTop: Math.min(1400, Math.max(p.subY * H, chin + 40)), boards};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [p.events, p.face, p.subY, p.style, p.duration]);
	const v = L.at(t);
	const fb = faceBox(p.face, v, t);
	const filters = bw ? 'grayscale(1) contrast(1.12)' : '';
	// бийиктик: жүзгө тийсе ээктин астына жылат, батпаса — кичирейет
	const HGT: Record<string, number> = {big: 330, card: 230, chat: 440, versus: 230, pill: 120, follow: 130, list: 90 + 72 * 4, title: 330};
	const put = (e: Ev, def: number, h = HGT[e.type] ?? 260) => {
		const hh = e.type === 'list' ? 30 + 72 * (e.items?.length ?? 3) : e.type === 'big' && !e.sub ? h - 80 : h;
		const q = place(L.zone.get(e)!, (e.y ?? def) * H, hh);
		return {e: {...e, y: q.top / H}, s: q.s, o: `50% ${q.top}px`};
	};
	const Put = ({q, children}: {q: {s: number; o: string}; children: React.ReactElement}) => (
		<AbsoluteFill key={children.key} style={q.s < 1 ? {transform: `scale(${q.s})`, transformOrigin: q.o} : undefined}>{children}</AbsoluteFill>
	);
	const ev = (e: Ev, i: number) => {
		const C = {list: List, card: GlassCard, chat: Chat, versus: VersusGlass}[e.type as 'list'];
		if (!C) return null;
		const q = put(e, e.type === 'list' ? 0.08 : 0.6);
		return Put({q, children: <C key={i} e={q.e as never} t={t} fps={fps} pal={pal} />});
	};
	const panel = active(p.events, t, ['card', 'chat', 'versus']);
	const brollOn = active(p.events, t, ['broll']);
	const anim = active(p.events, t, ['anim']);
	const animFull = !!anim && (isPaper || (anim.mode ?? 'full') === 'full');
	const board = active(p.events, t, ['stage']);
	const hideSubs = !!(big || follow || panel || board || v.k > 0.02) || (animFull && isTall(anim as never)) || (sceneMode === 'full' && ['chat', 'steps'].includes(scene?.kind ?? ''));
	// «Сулуулук»: видео-вставка учурунда субтитр баш тегерегинин астында
	const p0 = isPaper ? p : {...p, subY: L.subTop / H};
	const subP = sceneMode === 'full' || animFull ? {...p, subY: 0.7} : halfK > 0.5 ? {...p0, subY: Math.min(0.74, p0.subY + 400 / H)} : brollOn && p.style === 'krasota' ? {...p, subY: 0.3} : p0;

	return (
		<AbsoluteFill data-root="1" style={{background: isPaper ? pal.light : '#000'}}>
			{isPaper ? (
				<>
					{p.qa ? null : <Audio src={staticFile('video.mp4')} />}
					<AbsoluteFill style={{transform: `scale(${z})`, transformOrigin: '50% 60%'}}>
						<PaperWorld t={t} pal={pal} scenes={p.events.filter((e) => e.type === 'scene') as SceneEv[]} word={null} heroOn />
					</AbsoluteFill>
				</>
			) : (
				<>
					{v.k > 0 ? <GlassBack t={t} pal={pal} /> : null}
					{L.boards.map((e, i) => {
						const nx = L.boards[i + 1], stop = nx && nx.t - end(e) < 0.3 ? nx.t + 0.45 : end(e) + 0.15;
						if (t < e.t || t > stop) return null;
						const r = iv(t, e.t, e.t + 0.42, 0, 150), q = rectOf(e, p.face);
						return <AbsoluteFill key={i} style={{clipPath: `circle(${r}% at ${q.x + q.w / 2}px ${q.y + q.h / 2}px)`}}><Back t={t} tone={L.tone.get(e)!} pal={pal} /></AbsoluteFill>;
					})}
					<div style={{position: 'absolute', left: v.x, top: v.y + v.dy + Math.sin(t * 1.5) * 5 * v.k, width: v.w, height: v.h, borderRadius: v.r, overflow: 'hidden',
						boxShadow: v.k > 0 ? `0 34px 80px rgba(0,0,0,${0.42 * v.k}), 0 0 0 ${6 * v.k}px rgba(255,255,255,0.9)` : undefined}}>
						<div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${v.tx}px,${v.ty}px) scale(${v.sc})`, filter: filters || undefined}}>
							{p.qa ? <AbsoluteFill style={{background: '#555'}} /> : <OffthreadVideo src={staticFile('video.mp4')} style={{width: W, height: H, objectFit: 'cover'}} />}
						</div>
					</div>
					{p.events.map((e, i) => e.type === 'stage' && t >= e.t && t < end(e) ? (
						<React.Fragment key={i}>
							{e.mode === 'over' ? <AbsoluteFill style={{opacity: Math.min(iv(t, e.t, e.t + 0.3), iv(t, end(e) - 0.3, end(e), 1, 0)), background: `linear-gradient(0deg, rgba(4,6,12,.8) 0%, rgba(4,6,12,.6) ${(1 - L.zone.get(e)!.below[0] / H) * 80}%, transparent ${(1 - L.zone.get(e)!.below[0] / H) * 112}%)`}} /> : null}
							<Stage e={e as StageEv} t={t} fps={fps} pal={pal} tone={e.mode === 'over' ? 'dark' : L.tone.get(e)!} rect={rectOf(e, p.face)} zone={L.zone.get(e)} cont={L.boards.some((b) => b.t < e.t && e.t - end(b) < 0.3)} />
						</React.Fragment>
					) : null)}
				</>
			)}
			{kit?.Overlay ? <kit.Overlay /> : null}
			{bw ? <BwOverlay e={bw as never} t={t} fps={fps} /> : null}
			{p.events.map((e, i) =>
				e.type === 'broll' && t >= e.t && t < end(e) ? <Broll key={i} e={e as never} t={t} fps={fps} circle={p.style === 'krasota'} face={p.face} qa={p.qa} /> : null,
			)}
			{!isPaper && scene ? <MultScene e={scene as SceneEv} t={t} fps={fps} pal={pal} look={look} /> : null}
			{p.events.map((e, i) =>
				e.type === 'anim' && t >= e.t && t < end(e) ? <Anim key={i} e={(isPaper ? {...e, mode: 'full'} : e) as never} t={t} fps={fps} pal={pal} /> : null,
			)}
			{!hideSubs ? (
				kit ? <kit.Subtitle p={subP} t={t} fps={fps} accent={accent} pal={pal} /> : <Subtitle p={{...subP, accent}} t={t} fps={fps} />
			) : null}
			{p.events.map((e, i) => {
				if (e.type === 'follow') return t >= e.t ? <Follow key={i} e={isPaper ? e : put(e, p.subY).e} p={{...p, accent}} t={t} fps={fps} /> : null;
				if (t < e.t || t >= end(e)) return null;
				if (e.type === 'big') {
					const q = isPaper ? {e, s: 1, o: ''} : put(e, kit?.bigY ?? 0.56);
					return Put({q, children: kit ? <kit.Big key={i} e={q.e} p={p} t={t} fps={fps} accent={accent} pal={pal} look={look} /> : <Big key={i} e={q.e} p={{...p, accent}} t={t} fps={fps} />});
				}
				if (e.type === 'title' && kit) return <kit.Title key={i} e={e} p={p} t={t} fps={fps} accent={accent} pal={pal} look={look} />;
				if (e.type === 'pill') return <Pill key={i} e={isPaper ? e : put(e, 0.6).e} t={t} fps={fps} />;
				return ev(e, i);
			})}
			{p.qa ? <Probe t={t} face={fb.face} head={fb.head} clipped={fb.clipped} k={v.k} hidden={isPaper || animFull || sceneMode === 'full' || !!brollOn || !!active(p.events, t, ['title'])} /> : <Sounds p={p} fps={fps} />}
		</AbsoluteFill>
	);
};
