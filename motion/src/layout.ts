// Кадрдын схемасы: жүз кайда, видео толук экранбы же терезедеби, карта кайда турса жүздү жаппайт.
// Жүздүн орду — work/face.json (scripts/face.py). Ушул эле эсеп текшерүүдө да колдонулат (qa.tsx).
import {Easing, interpolate} from 'remotion';

export const W = 1080;
export const H = 1920;
// Reels: үстү 0–115, четтер 48, оң жактагы иконкалар x 887+ (y 1095ден), асты 1545+
export const SAFE = {top: 130, bottom: 1525, left: 60, right: 1020, iconY: 1095, iconX: 875};

export type FaceData = {step: number; fps: number; rows: number[][]}; // [мурун x, мурун y, баш борбору x, туурасы, баштын үстү, ээк]
export type Rect = {x: number; y: number; w: number; h: number; r: number};
export type View = Rect & {k: number; sc: number; tx: number; ty: number; dy: number};
export type Box = {l: number; t: number; r: number; b: number};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const io = Easing.inOut(Easing.cubic);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const NO_FACE = [540, 768, 540, 420, 420, 1010];

export function faceRow(face: FaceData | undefined, t: number): number[] {
	const R = face?.rows;
	if (!R || !R.length) return NO_FACE;
	const i = Math.max(0, Math.min(R.length - 1, (t * face!.fps) / face!.step));
	const a = Math.floor(i), b = Math.min(R.length - 1, a + 1);
	return R[a].map((v, c) => lerp(v, R[b][c], i - a));
}

// ─── видеонун терезелери ───
export const FULL: Rect = {x: 0, y: 0, w: W, h: H, r: 0};
export const RECTS: Record<string, Rect> = {
	top: {x: 118, y: 140, w: 720, h: 730, r: 58},
	right: {x: 540, y: 140, w: 470, h: 700, r: 54},
	left: {x: 70, y: 140, w: 470, h: 700, r: 54},
	circle: {x: 268, y: 140, w: 420, h: 420, r: 210},
	big: {x: 120, y: 330, w: 840, h: 1130, r: 60},
};
export type Move = {t0: number; t1: number; to: Rect};
type E = {type: string; t: number; d?: number; face?: string; mode?: string; kind?: string};
const endOf = (e: E) => e.t + (e.d ?? 1);
export const isBoard = (e: E) => (e.type === 'stage' && e.mode !== 'over') || e.type === 'window';
/** терезе жүздүн чоңдугуна жараша: колдо тартылган селфиде (жүз чоң, четке жакын) терезе ичкерет — жүз кесилбейт */
export const rectOf = (e: E, face?: FaceData): Rect => {
	const r = e.type === 'window' ? RECTS[e.face ?? 'big'] ?? RECTS.big : RECTS[e.face ?? 'top'] ?? RECTS.top;
	if (!face?.rows?.length || r === RECTS.circle) return r;
	const w = Math.min(r.w, Math.round((2 * noseRoom(face) * r.h * 0.8) / faceSize(face)));
	const x = r === RECTS.right ? r.x + r.w - w : r === RECTS.left ? r.x : r.x + (r.w - w) / 2;
	return {...r, x, w};
};
/** башы капталга бурулган болсо, мурун баштын ортосунда эмес: терезенин ортосун туруктуу санга жылдырабыз (мурун баары бир кыймылдабайт) */
const offCache = new WeakMap<object, number>();
export function headOff(face?: FaceData): number {
	if (!face?.rows?.length) return 0;
	const c = offCache.get(face.rows);
	if (c !== undefined) return c;
	const s = face.rows.map((r) => r[2] - r[0]).sort((a, b) => a - b);
	const v = 0.6 * s[Math.floor(s.length / 2)];
	offCache.set(face.rows, v);
	return v;
}
const roomCache = new WeakMap<object, number>();
function noseRoom(face: FaceData): number {
	const c = roomCache.get(face.rows);
	if (c) return c;
	const s = face.rows.map((r) => Math.min(r[0] + headOff(face), W - r[0] - headOff(face))).sort((a, b) => a - b);
	const v = s[Math.floor(s.length * 0.03)];
	roomCache.set(face.rows, v);
	return v;
}
const TR = 0.3;

/** толук экран → терезе → кийинки терезе → толук экран */
export function moves(events: E[], face?: FaceData): Move[] {
	const b = events.filter(isBoard).sort((p, q) => p.t - q.t);
	const out: Move[] = [];
	b.forEach((e, i) => {
		out.push({t0: e.t, t1: e.t + TR, to: rectOf(e, face)});
		const nx = b[i + 1];
		if (!nx || nx.t - endOf(e) > 0.3) out.push({t0: endOf(e) - TR * 0.7, t1: endOf(e) + TR * 0.3, to: FULL});
	});
	return out;
}

/** видео кадрда кандай турат: экрандагы X = x + tx + X·sc */
export function viewAt(face: FaceData | undefined, mv: Move[], t: number, z: number, dy: number): View {
	let cur: Rect = FULL;
	for (const m of mv) {
		if (t < m.t0) break;
		const k = interpolate(t, [m.t0, m.t1], [0, 1], {...clamp, easing: io});
		cur = {x: lerp(cur.x, m.to.x, k), y: lerp(cur.y, m.to.y, k), w: lerp(cur.w, m.to.w, k), h: lerp(cur.h, m.to.h, k), r: lerp(cur.r, m.to.r, k)};
	}
	const k = Math.min(1, Math.max(0, (W - cur.w) / 240));
	const f = faceRow(face, t);
	const med = faceSize(face), ax = f[0] + headOff(face);
	// терезеде: баш (чач — ээк) бийиктиктин 74 %ин ээлейт, мурун ар дайым ортодо
	let v = Math.max(cur.w / W, cur.h / H, (cur.h * 0.74) / med);
	v = Math.max(v, (cur.w / 2) / Math.max(1, Math.min(ax, W - ax)));
	const sc = lerp(z, v, k);
	const wantX = cur.w / 2 - lerp(540, ax, k) * sc; // өтүү учурунда да жүз терезенин ортосунда
	const wantY = cur.h * lerp(0.4, 0.56, k) - lerp(768, f[1], k) * sc;
	const tx = Math.min(0, Math.max(cur.w - W * sc, wantX));
	const ty = Math.min(0, Math.max(cur.h - H * sc, wantY));
	return {...cur, k, sc, tx, ty, dy: dy * (1 - k)};
}
const sizeCache = new WeakMap<object, number>();
export function faceSize(face?: FaceData): number {
	if (!face?.rows?.length) return NO_FACE[5] - NO_FACE[4];
	const c = sizeCache.get(face.rows);
	if (c) return c;
	const s = face.rows.map((r) => r[5] - r[4]).sort((a, b) => a - b);
	const v = s[Math.floor(s.length * 0.75)];
	sizeCache.set(face.rows, v);
	return v;
}

/** жүз жана баш экранда */
export function faceBox(face: FaceData | undefined, v: View, t: number): {face: Box; head: Box; clipped: number} {
	const f = faceRow(face, t);
	const X = (x: number) => v.x + v.tx + x * v.sc, Y = (y: number) => v.y + v.dy + v.ty + y * v.sc;
	const hh = f[5] - f[4], brow = f[4] + 0.34 * hh;
	const b = {l: X(f[2] - f[3] / 2), r: X(f[2] + f[3] / 2), t: Y(brow), b: Y(f[5])};
	const head = {l: X(f[2] - f[3] * 0.62), r: X(f[2] + f[3] * 0.62), t: Y(f[4]), b: Y(f[5])};
	const w = Math.max(0, Math.min(b.r, v.x + v.w) - Math.max(b.l, v.x)), h = Math.max(0, Math.min(b.b, v.y + v.dy + v.h) - Math.max(b.t, v.y + v.dy));
	return {face: b, head, clipped: 1 - (w * h) / Math.max(1, (b.r - b.l) * (b.b - b.t))};
}

export type Zone = {above: [number, number]; below: [number, number]};
/** окуя бою жүз эң төмөн/эң жогору кайда болот → баштын үстү жана ээктин асты бош */
export function zoneFor(face: FaceData | undefined, at: (t: number) => View, t0: number, t1: number): Zone {
	let top = H, chin = 0;
	for (let t = Math.max(0, t0); t <= t1 + 1e-6; t += 1 / 15) {
		const v = at(t), b = faceBox(face, v, t);
		top = Math.min(top, b.head.t);
		chin = Math.max(chin, b.head.b, v.k > 0.5 ? v.y + v.h : 0);
	}
	return {above: [SAFE.top, top - 24], below: [chin + 34, SAFE.bottom]};
}
/** каалаган бийиктик жүзгө тийсе — ээктин астына (же баштын үстүнө) жылат */
export function place(z: Zone, want: number, h: number): {top: number; s: number} {
	const [a0, a1] = z.above, [b0, b1] = z.below;
	const up = a1 - a0, dn = b1 - b0;
	const preferUp = want + h / 2 < (a1 + b0) / 2;
	const useUp = preferUp ? up >= h * 0.85 || up >= dn : dn < h * 0.85 && up > dn;
	const [lo, hi] = useUp ? [a0, a1] : [b0, b1];
	const s = Math.min(1, Math.max(0.6, (hi - lo) / h));
	return {top: Math.max(lo, Math.min(want, hi - h * s)), s};
}

// ─── тексттин чыныгы туурасы ───
let ctx: CanvasRenderingContext2D | null = null;
export function textW(text: string, size: number, family: string, weight = 800, style = 'normal'): number {
	if (!ctx && typeof document !== 'undefined') ctx = document.createElement('canvas').getContext('2d');
	if (!ctx) return text.length * size * 0.62;
	ctx.font = `${style} ${weight} 100px ${family}`;
	return (ctx.measureText(text).width * size) / 100;
}
/** эң чоң өлчөм, бирок max'тан чоң эмес жана width'ке батат */
export const fitSize = (text: string, max: number, width: number, family: string, weight = 800, style = 'normal') =>
	Math.min(max, ...text.split('\n').map((l) => (width / Math.max(1, textW(l, 100, family, weight, style))) * 100));
