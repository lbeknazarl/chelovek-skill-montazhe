// Текшерүү: ар бир кадрда [data-q] элементтер жүзгө, Reels зоналарына тийеби, текст майдабы.
// scripts/qa.mjs ушуну сүрөтсүз жүргүзөт (props.qa = true) жана QA| саптарын чогултат.
import React, {useLayoutEffect} from 'react';
import {continueRender, delayRender} from 'remotion';
import type {Box} from './layout';

const area = (b: Box) => Math.max(0, b.r - b.l) * Math.max(0, b.b - b.t);
const inter = (a: Box, b: Box): Box => ({l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b)});

export const Probe: React.FC<{t: number; face: Box; head: Box; clipped: number; hidden: boolean; k: number}> = ({t, face, head, clipped, hidden, k}) => {
	useLayoutEffect(() => {
		const handle = delayRender('qa');
		const measure = () => {
		const root = document.querySelector('[data-root]') as HTMLElement;
		const R = root.getBoundingClientRect();
		if (R.width < 1) return void setTimeout(measure, 20); // барак али ачыла элек
		const S = 1080 / R.width;
		const out: Record<string, unknown>[] = [];
		root.querySelectorAll<HTMLElement>('[data-q]').forEach((el) => {
			let o = 1;
			for (let p: HTMLElement | null = el; p && p !== root; p = p.parentElement) o *= parseFloat(getComputedStyle(p).opacity);
			let g = el.getBoundingClientRect();
			const cs = getComputedStyle(el);
			if (cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.backgroundImage === 'none') { // плашкасыз текст: контейнер эмес, тамгалар өлчөнөт
				const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
				let l = 1e9, tp = 1e9, r = -1e9, bt = -1e9;
				while (tw.nextNode()) {
					const rg = document.createRange();
					rg.selectNodeContents(tw.currentNode);
					const x = rg.getBoundingClientRect();
					if (x.width > 0) { l = Math.min(l, x.left); tp = Math.min(tp, x.top); r = Math.max(r, x.right); bt = Math.max(bt, x.bottom); }
				}
				if (r > l) g = new DOMRect(l, tp, r - l, bt - tp);
			}
			const b: Box = {l: (g.left - R.left) * S, t: (g.top - R.top) * S, r: (g.right - R.left) * S, b: (g.bottom - R.top) * S};
			if (o < 0.6 || area(b) < 400) return;
			const text = (el.textContent ?? '').trim().slice(0, 40), q = el.dataset.q!;
			const scale = (el.getBoundingClientRect().width * S) / Math.max(1, el.offsetWidth);
			let min = 1e3;
			const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
			while (w.nextNode()) if (w.currentNode.textContent?.trim()) min = Math.min(min, parseFloat(getComputedStyle(w.currentNode.parentElement!).fontSize) * scale);
			if (!hidden) {
				const f = area(inter(b, face)) / Math.max(1, area(face)), h = area(inter(b, head)) / Math.max(1, area(head));
				if (f > 0.02) out.push({err: 'face', v: Math.round(f * 100), q, text});
				else if (h > 0.12) out.push({err: 'head', v: Math.round(h * 100), q, text});
			}
			const pad = 4;
			if (b.l < 48 - pad || b.r > 1032 + pad || b.t < 115 - pad || b.b > 1545 + pad) out.push({err: 'edge', v: `x ${Math.round(b.l)}–${Math.round(b.r)}, y ${Math.round(b.t)}–${Math.round(b.b)}`, q, text});
			else if (b.b > 1095 + 20 && b.r > 887 + pad) out.push({err: 'icons', v: `x ${Math.round(b.r)}`, q, text});
			if (min < 40) out.push({err: 'small', v: Math.round(min), q, text});
		});
		if (!hidden && k > 0.98 && clipped > 0.06) out.push({err: 'cut', v: Math.round(clipped * 100), q: 'video', text: ''});
		console.log('QA|' + JSON.stringify({t: Math.round(t * 100) / 100, out}));
		continueRender(handle);
		};
		measure();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [t]);
	return null;
};
