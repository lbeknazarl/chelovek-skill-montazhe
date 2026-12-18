// anim окуясы: 32 даяр анимациянын бири (animations/catalog.jpg), алдын ала montaj.py anim <номер> --render менен тартылат.
// {"type":"anim","src":"23","t":5,"d":3,"mode":"full|half|pip","from":0,"rate":1}
// full — бүт экран; half — үстүңкү жарымы (видео ылдый жылат, Montage.tsx); pip — оң жакта, баштын үстүндө кичине карта.
// box — анимациядагы сүрөттүн орду (каталогдон), half жана pip режиминде ошол жери чоңойтулуп көрүнөт.
import React from 'react';
import {AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, staticFile} from 'remotion';
import {Pal} from './palette';

type AnimEv = {t: number; d?: number; src: string; mode?: 'full' | 'half' | 'pip'; from?: number; rate?: number; box?: number[]; bg?: string};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const boxOf = (e: AnimEv) => e.box ?? [0, 480, 1080, 1440];
/** бийик анимацияда (телефон, чат…) субтитр көрсөтүлбөйт — үстүнө түшүп калат */
export const isTall = (e: AnimEv) => boxOf(e)[3] > 1240;

const Film: React.FC<{e: AnimEv; fps: number; style?: React.CSSProperties}> = ({e, fps, style}) => (
	<Sequence from={Math.round(e.t * fps)} layout="none">
		<OffthreadVideo
			src={staticFile(`anim/${e.src}.mp4`)}
			muted
			trimBefore={Math.round((e.from ?? 0) * fps)}
			playbackRate={e.rate ?? 1}
			style={{position: 'absolute', width: 1080, height: 1920, ...style}}
		/>
	</Sequence>
);

const Cropped: React.FC<{e: AnimEv; fps: number; w: number; h: number; padTop?: number}> = ({e, fps, w, h, padTop = 0}) => {
	const [x0, y0, x1, y1] = boxOf(e);
	const mx = x0 < 10 && x1 > 1070 ? 0 : 80; // кең сахна (карусель, билдирүүлөр) четинен четине чейин
	const my = 40;
	const s = Math.min(w / (x1 - x0 + 2 * mx), (h - padTop) / (y1 - y0 + 2 * my), 1.15);
	const left = w / 2 - ((x0 + x1) / 2) * s;
	const top = padTop + (h - padTop) / 2 - ((y0 + y1) / 2) * s;
	// видеонун капталы көрүнүп калса, чети ошол эле түстөгү фонго жумшак өтөт
	const gap = left > 0.5 || left + 1080 * s < w - 0.5;
	return (
		<div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: e.bg ?? '#fff'}}>
			<Film
				e={e}
				fps={fps}
				style={{
					transformOrigin: '0 0', transform: `translate(${left}px, ${top}px) scale(${s})`,
					...(gap ? {WebkitMaskImage: 'linear-gradient(90deg, transparent 0, #000 110px, #000 970px, transparent 1080px)'} : {}),
				}}
			/>
		</div>
	);
};

export const Anim: React.FC<{e: AnimEv; t: number; fps: number; pal: Pal}> = ({e, t, fps, pal}) => {
	const stop = e.t + (e.d ?? 1);
	const k = interpolate(t, [e.t, e.t + 0.3], [0, 1], {...clamp, easing: ease}) * interpolate(t, [stop - 0.2, stop], [1, 0], clamp);
	const mode = e.mode ?? 'full';
	if (mode === 'pip') {
		const [x0, y0, x1, y1] = boxOf(e);
		const w = 400;
		const h = Math.round(Math.min(470, Math.max(230, (w * (y1 - y0 + 80)) / (x1 - x0 + 80))));
		return (
			<div style={{position: 'absolute', left: 1020 - w, top: 140, width: w, height: h, borderRadius: 36, overflow: 'hidden', border: `4px solid ${pal.a}`,
				boxShadow: '0 20px 50px rgba(0,0,0,0.45)', opacity: Math.min(1, k * 2), transform: `scale(${0.6 + 0.4 * k})`, transformOrigin: '100% 100%'}}>
				<Cropped e={e} fps={fps} w={w - 8} h={h - 8} />
			</div>
		);
	}
	if (mode === 'half') {
		return (
			<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 900, overflow: 'hidden', transform: `translateY(${(k - 1) * 930}px)`,
				borderBottom: `8px solid ${pal.a}`, boxShadow: '0 20px 50px rgba(0,0,0,0.5)'}}>
				<Cropped e={e} fps={fps} w={1080} h={892} padTop={115} />
			</div>
		);
	}
	return (
		<AbsoluteFill style={{opacity: Math.min(1, k * 2.5)}}>
			<Film e={e} fps={fps} style={{transform: `scale(${1.06 - 0.06 * Math.min(1, k)})`}} />
		</AbsoluteFill>
	);
};
