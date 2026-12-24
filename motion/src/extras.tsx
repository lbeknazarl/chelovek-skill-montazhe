// Стилдердин кошумча окуялары: ак-кара (bw), тизме (list), видео-вставка (broll), айнек карта (card),
// айнек терезе (window — Montage.tsx'те), чат (chat). Ар бири палитранын түсүн алат.
import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as loadOswald} from '@remotion/google-fonts/Oswald';
import {loadFont as loadInterTight} from '@remotion/google-fonts/InterTight';
import type {Pal} from './palette';
import {Thing, THINGS} from './things';
import {faceRow, faceSize, headOff, FaceData, fitSize} from './layout';

const SUB = {subsets: ['cyrillic', 'cyrillic-ext', 'latin'] as ('cyrillic' | 'cyrillic-ext' | 'latin')[]};
const MONT = loadMontserrat('normal', {weights: ['600', '800'], ...SUB}).fontFamily;
const OSW = loadOswald('normal', {weights: ['700'], ...SUB}).fontFamily;
const TIGHT = loadInterTight('normal', {weights: ['600'], ...SUB}).fontFamily;

const H = 1920;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
export type XEv = {
	type: string; t: number; d?: number; text?: string; sub?: string; items?: string[]; times?: number[];
	src?: string; from?: number; icon?: string; reply?: string; file?: string; y?: number; bad?: boolean; win?: number;
};
const end = (e: XEv) => e.t + (e.d ?? 1);
const edges = (e: XEv, t: number, fps: number, i = 4, o = 4) =>
	Math.min(interpolate((t - e.t) * fps, [0, i], [0, 1], clamp), interpolate((end(e) - t) * fps, [0, o], [0, 1], clamp));
const pop = (t: number, at: number, fps: number) => (t < at ? 0 : spring({frame: (t - at) * fps, fps, config: {damping: 12, stiffness: 230}}));

export const glassBox: React.CSSProperties = {
	background: 'rgba(20,24,32,0.42)',
	backdropFilter: 'blur(24px) saturate(1.5)',
	WebkitBackdropFilter: 'blur(24px) saturate(1.5)',
	border: '1.5px solid rgba(255,255,255,0.32)',
	boxShadow: '0 24px 70px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.32)',
};

/* ── ак-кара: ак жарк + виньетка (видеонун өзү Montage.tsx'те боз болот) ── */
export const BwOverlay: React.FC<{e: XEv; t: number; fps: number}> = ({e, t, fps}) => {
	const flash = interpolate((t - e.t) * fps, [0, 1, 7], [0.9, 0.9, 0], clamp);
	return (
		<>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 72% 58% at 50% 44%, transparent 42%, rgba(0,0,0,0.72) 100%)'}} />
			<AbsoluteFill style={{background: '#fff', opacity: flash}} />
		</>
	);
};

/* ── подкаст-тизме: үстүндө кичине, ар бир сап өз убагында ✓ менен ── */
export const List: React.FC<{e: XEv; t: number; fps: number; pal: Pal}> = ({e, t, fps, pal}) => {
	const items = e.items ?? [];
	const at = (k: number) => e.times?.[k] ?? e.t + (k * (e.d ?? 2)) / Math.max(1, items.length + 0.5);
	return (
		<div data-q="list" style={{position: 'absolute', left: 90, top: (e.y ?? 0.08) * H, opacity: edges(e, t, fps, 2, 4), fontFamily: MONT, fontWeight: 800,
			fontSize: 50, color: '#fff', textShadow: '0 4px 18px rgba(0,0,0,0.7)', lineHeight: 1.35}}>
			{items.map((s, k) => {
				const p = pop(t, at(k), fps);
				return t < at(k) ? null : (
					<div key={k} style={{display: 'flex', alignItems: 'center', gap: 16, transform: `translateX(${(1 - p) * -40}px)`, opacity: p}}>
						<span>{k + 1}. {s}</span>
						<span style={{color: pal.a, transform: `scale(${pop(t, at(k) + 0.15, fps)})`}}>✓</span>
					</div>
				);
			})}
		</div>
	);
};

/* ── видео-вставка: толук экран; «Сулуулук» (krasota) стилинде — башы оң жактагы тегеректе ── */
export const FACE_CIRCLE = {x: 690, y: 235, r: 150};
export const Broll: React.FC<{e: XEv; t: number; fps: number; circle: boolean; face?: FaceData; qa?: boolean}> = ({e, t, fps, circle, face, qa}) => {
	const f0 = Math.round(e.t * fps);
	const k = interpolate(t, [e.t, end(e)], [1.04, 1.1], clamp);
	const C = FACE_CIRCLE;
	// тегерек чыныгы жүз боюнча: баш диаметрдин 80 %и, мурун ар дайым ортодо
	const f = faceRow(face, t), ax = f[0] + headOff(face);
	const s = Math.max((0.8 * C.r * 2) / faceSize(face), C.r / Math.max(1, Math.min(ax, 1080 - ax)));
	return (
		<>
			<AbsoluteFill style={{opacity: edges(e, t, fps, 2, 2), transform: `scale(${k})`}}>
				{/\.(jpe?g|png|webp)$/i.test(e.src ?? '') ? (
					<>
						<Img src={staticFile(`broll/${e.src}`)} style={{position: 'absolute', width: 1080, height: 1920, objectFit: 'cover', filter: 'blur(40px) brightness(0.6)', transform: 'scale(1.15)'}} />
						<Img src={staticFile(`broll/${e.src}`)} style={{position: 'absolute', left: 0, top: (e.y ?? 0.5) * 1920 - 450, width: 1080, height: 900, objectFit: 'contain',
							transform: `scale(${interpolate(t, [e.t, end(e)], [1, 1.06], clamp)})`}} />
					</>
				) : (
					qa ? <AbsoluteFill /> : <Sequence from={f0} layout="none">
						<OffthreadVideo src={staticFile(`broll/${e.src}`)} muted trimBefore={Math.round((e.from ?? 0) * fps)} style={{width: 1080, height: 1920, objectFit: 'cover'}} />
					</Sequence>
				)}
			</AbsoluteFill>
			{circle ? (
				<div style={{position: 'absolute', left: C.x, top: C.y, width: C.r * 2, height: C.r * 2, borderRadius: '50%', overflow: 'hidden',
					border: '5px solid rgba(255,255,255,0.92)', boxShadow: '0 8px 30px rgba(0,0,0,0.45)', opacity: edges(e, t, fps, 3, 2)}}>
					<div style={{position: 'absolute', left: C.r - ax * s, top: Math.min(0, C.r * 1.08 - f[1] * s), width: 1080 * s, height: 1920 * s}}>
						{qa ? null : (
							<Sequence from={f0} layout="none">
								<OffthreadVideo src={staticFile('video.mp4')} muted trimBefore={f0} style={{width: '100%', height: '100%'}} />
							</Sequence>
						)}
					</div>
				</div>
			) : null}
		</>
	);
};

/* ── айнек карта: иконка + текст, тилке толуп ✓ болот ── */
const Icon: React.FC<{name?: string; pal: Pal; s: number}> = ({name, pal, s}) => {
	if (name && (THINGS as readonly string[]).includes(name))
		return (
			<div style={{width: s, height: s, borderRadius: s * 0.26, background: `linear-gradient(135deg, ${pal.a}, ${pal.deep})`, flexShrink: 0}}>
				<svg width={s} height={s} viewBox="-200 -200 400 400"><g transform="scale(0.95)"><Thing name={name} pal={pal} paper /></g></svg>
			</div>
		);
	if (name === 'claude')
		return (
			<svg width={s} height={s} viewBox="-50 -50 100 100">
				<rect x="-50" y="-50" width="100" height="100" rx="26" fill={pal.deep} />
				{new Array(10).fill(0).map((_, i) => {
					const a = (i / 10) * Math.PI * 2 + 0.2, r = i % 2 ? 26 : 34;
					return <line key={i} x1={7 * Math.cos(a)} y1={7 * Math.sin(a)} x2={r * Math.cos(a)} y2={r * Math.sin(a)} stroke="#fff" strokeWidth="8" strokeLinecap="round" />;
				})}
			</svg>
		);
	if (name === 'folder')
		return (
			<svg width={s} height={s * 0.78} viewBox="0 0 100 78">
				<path d="M4 10 Q4 4 10 4 L36 4 L44 12 L90 12 Q96 12 96 18 L96 70 Q96 76 90 76 L10 76 Q4 76 4 70 Z" fill={pal.a} />
			</svg>
		);
	return (
		<div style={{width: s, height: s, borderRadius: s * 0.26, background: pal.deep, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
			<svg width={s * 0.55} height={s * 0.55} viewBox="0 0 24 24"><path d="M5 4h10l4 4v12H5z" fill="none" stroke="#fff" strokeWidth={2} strokeLinejoin="round" /><path d="M9 13l3-3 3 3M12 10v7" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" /></svg>
		</div>
	);
};
export const GlassCard: React.FC<{e: XEv; t: number; fps: number; pal: Pal}> = ({e, t, fps, pal}) => {
	const s = spring({frame: (t - e.t) * fps, fps, config: {damping: 15, stiffness: 220}, from: 0.82, to: 1});
	const blur = interpolate((t - e.t) * fps, [0, 6], [16, 0], clamp);
	const prog = interpolate(t, [e.t + 0.25, end(e) - 0.35], [0, 1], {...clamp, easing: Easing.inOut(Easing.quad)});
	const done = prog >= 1;
	const RED = '#E5484D';
	const barC = e.bad ? RED : pal.a;
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: (e.y ?? 0.6) * H, display: 'flex', justifyContent: 'center', opacity: edges(e, t, fps, 3, 4)}}>
			<div data-q="card" style={{...glassBox, borderRadius: 44, padding: '32px 34px', width: 730, marginRight: 100, display: 'flex', gap: 24, alignItems: 'center',
				transform: `scale(${s})`, filter: blur ? `blur(${blur}px)` : undefined}}>
				<Icon name={e.icon} pal={pal} s={116} />
				<div style={{flex: 1}}>
					<div style={{fontFamily: MONT, fontWeight: 800, fontSize: fitSize(e.text ?? '', 60, 430, MONT), color: '#fff', lineHeight: 1.1, whiteSpace: 'nowrap'}}>{e.text}</div>
					{e.sub ? <div style={{fontFamily: MONT, fontWeight: 600, fontSize: 42, color: 'rgba(255,255,255,0.85)', marginTop: 6}}>{e.sub}</div> : null}
					<div style={{marginTop: 16, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.18)'}}>
						<div style={{width: `${prog * 100}%`, height: 10, borderRadius: 5, background: barC, boxShadow: `0 0 16px ${barC}`}} />
					</div>
				</div>
				<div style={{width: 70, height: 70, borderRadius: 35, background: barC, display: 'flex', alignItems: 'center', justifyContent: 'center',
					transform: `scale(${done ? pop(t, end(e) - 0.35, fps) : 0})`}}>
					<svg width={40} height={40} viewBox="0 0 64 64">
						{e.bad ? <path d="M16 16l32 32M48 16L16 48" stroke="#fff" strokeWidth={9} strokeLinecap="round" />
							: <path d="M12 33l13 13 27-28" stroke={pal.ink} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
					</svg>
				</div>
			</div>
		</div>
	);
};

/* ── салыштыруу: эки айнек карта, бири ✓, экинчиси ✗ ── */
export const VersusGlass: React.FC<{e: XEv; t: number; fps: number; pal: Pal}> = ({e, t, fps, pal}) => {
	const [a, b] = e.items?.length ? e.items : ['A', 'B'];
	const win = e.win ?? 0;
	const markAt = e.t + Math.min((e.d ?? 2) * 0.45, 1.0);
	const marked = t >= markAt;
	return (
		<div style={{position: 'absolute', left: 90, right: 210, top: (e.y ?? 0.56) * H, display: 'flex', gap: 30, justifyContent: 'center', opacity: edges(e, t, fps, 3, 4)}}>
			{[a, b].map((txt, i) => {
				const ok = i === win;
				const s = pop(t, e.t + i * 0.12, fps) * (marked ? (ok ? 1.06 : 0.92) : 1);
				return (
					<div key={i} data-q="card" style={{...glassBox, flex: 1, borderRadius: 40, padding: '34px 20px', textAlign: 'center', transform: `scale(${s})`, opacity: marked && !ok ? 0.55 : 1,
						border: marked && ok ? `2px solid ${pal.a}` : glassBox.border, position: 'relative'}}>
						<div style={{fontFamily: MONT, fontWeight: 800, fontSize: fitSize(txt, 72, 320, MONT), color: '#fff'}}>{txt}</div>
						{marked ? (
							<div style={{position: 'absolute', right: -14, top: -22, width: 70, height: 70, borderRadius: 35, background: ok ? pal.a : '#E5484D', display: 'flex',
								alignItems: 'center', justifyContent: 'center', transform: `scale(${pop(t, markAt + (ok ? 0 : 0.2), fps)})`}}>
								<svg width={38} height={38} viewBox="0 0 64 64">
									{ok ? <path d="M12 33l13 13 27-28" stroke={pal.ink} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
										: <path d="M16 16l32 32M48 16L16 48" stroke="#fff" strokeWidth={9} strokeLinecap="round" />}
								</svg>
							</div>
						) : null}
					</div>
				);
			})}
		</div>
	);
};

/* ── айнек терезенин фону (видео терезеге кирет — Montage.tsx) ── */
export const GlassBack: React.FC<{t: number; pal: Pal}> = ({t, pal}) => (
	<AbsoluteFill style={{background: `radial-gradient(120% 70% at 70% 35%, ${pal.ink} 0%, #05070C 62%)`}}>
		{[0, 1, 2, 3, 4].map((i) => (
			<div key={i} style={{position: 'absolute', left: -300, top: 200 + i * 360 + Math.sin(t * 0.6 + i) * 20, width: 1700, height: 2,
				background: `linear-gradient(90deg, transparent, ${pal.a}, transparent)`, opacity: 0.35, transform: 'rotate(-18deg)'}} />
		))}
		<div style={{position: 'absolute', left: 700, top: 200, width: 500, height: 500, borderRadius: '50%', background: pal.a, opacity: 0.18, filter: 'blur(120px)'}} />
		<div style={{position: 'absolute', left: -100, top: 1300, width: 600, height: 600, borderRadius: '50%', background: pal.deep, opacity: 0.35, filter: 'blur(120px)'}} />
	</AbsoluteFill>
);

/* ── чат (Claude): колдонуучунун билдирүүсү терилет → жооп → файл ✓ ── */
export const Chat: React.FC<{e: XEv; t: number; fps: number; pal: Pal; light?: boolean}> = ({e, t, fps, pal, light}) => {
	const d = e.d ?? 3;
	const msg = e.text ?? '';
	const tType = Math.min(1.2, d * 0.35);
	const n = Math.round(interpolate(t, [e.t + 0.25, e.t + 0.25 + tType], [0, msg.length], clamp));
	const sent = t >= e.t + 0.35 + tType;
	const tRep = e.t + 0.55 + tType;
	const prog = interpolate(t, [tRep + 0.3, end(e) - 0.3], [0, 1], {...clamp, easing: Easing.inOut(Easing.quad)});
	const fg = light ? '#111' : '#fff';
	const bubble = light ? '#F1F1F4' : 'rgba(255,255,255,0.1)';
	const s = spring({frame: (t - e.t) * fps, fps, config: {damping: 16, stiffness: 220}, from: 0.9, to: 1});
	return (
		<div style={{position: 'absolute', left: 90, right: 210, top: (e.y ?? 0.56) * H, opacity: edges(e, t, fps, 4, 4), transform: `scale(${s})`}}>
			<div style={{...(light ? {background: '#fff', boxShadow: '0 30px 80px rgba(0,0,0,0.35)'} : glassBox), borderRadius: 44, padding: 28, minHeight: 380, position: 'relative', fontFamily: MONT}} data-q="card">
				<div style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20}}>
					<Icon name="claude" pal={pal} s={54} />
					<div style={{fontWeight: 800, fontSize: 44, color: fg}}>Claude</div>
				</div>
				{n > 0 ? (
					<div style={{marginLeft: 'auto', width: 'fit-content', maxWidth: '86%', padding: '16px 24px', borderRadius: 28, fontWeight: 800, fontSize: 48,
						background: sent ? pal.deep : bubble, color: sent ? '#fff' : fg, transform: `scale(${sent ? pop(t, e.t + 0.35 + tType, fps) : 1})`, transformOrigin: '100% 50%'}}>
						{sent ? msg : msg.slice(0, n)}
						{!sent && Math.floor(t * 4) % 2 === 0 ? <span style={{color: pal.a}}>|</span> : null}
					</div>
				) : null}
				{t >= tRep && (e.reply || e.file) ? (
					<div style={{marginTop: 18, width: 'fit-content', maxWidth: '90%', padding: '16px 24px', borderRadius: 28, background: bubble, color: fg,
						fontWeight: 600, fontSize: 46, transform: `scale(${pop(t, tRep, fps)})`, transformOrigin: '0% 50%'}}>
						{e.reply ? <div>{e.reply}</div> : null}
						{e.file ? (
							<div style={{marginTop: e.reply ? 12 : 0}}>
								<div style={{fontWeight: 800}}>{prog >= 1 ? `${e.file} ✓` : `${e.file} — ${Math.round(prog * 100)}%`}</div>
								<div style={{marginTop: 10, width: 520, height: 10, borderRadius: 5, background: light ? '#E2E2E8' : 'rgba(255,255,255,0.15)'}}>
									<div style={{width: 520 * prog, height: 10, borderRadius: 5, background: pal.a}} />
								</div>
							</div>
						) : null}
					</div>
				) : null}
			</div>
		</div>
	);
};

export const ease3 = ease;
export const fontTight = TIGHT;
export const fontOsw = OSW;
