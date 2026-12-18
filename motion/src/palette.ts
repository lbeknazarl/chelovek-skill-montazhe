// Түстөр (styles/palettes.json менен бирдей). Ар бир стилдин өз түсү бар; окуучу «көк / кызгылт көк / жашыл» десе — palette.
export type Pal = {a: string; deep: string; ink: string; light: string; soft: string};
export const PALETTES: Record<string, Pal> = {
	blue: {a: '#4FC3F7', deep: '#1565C0', ink: '#0A1628', light: '#EAF3FB', soft: '#BFE3F7'},
	purple: {a: '#B794F6', deep: '#6B3FC9', ink: '#150D24', light: '#F2EDFB', soft: '#DCCDF8'},
	green: {a: '#5EE38B', deep: '#1B8A4B', ink: '#0B1E13', light: '#EAF6EE', soft: '#C4EFD2'},
};
// стиль → өз түсү (промо роликтердегидей)
export const STYLE_PALETTE: Record<string, string> = {mult: 'purple', paper: 'blue', glass: 'blue', coach: 'green', krasota: 'purple'};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, k: number) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k));

/** palette аты же жөн гана accent түс → толук палитра */
export function palFor(style: string | undefined, palette: string | undefined, accent: string): Pal {
	if (palette && PALETTES[palette]) return PALETTES[palette];
	const def = accent.toUpperCase() === '#F5D24F' && style && STYLE_PALETTE[style] ? PALETTES[STYLE_PALETTE[style]] : null;
	if (def) return def;
	// автордун сары түсү (#F5D24F) окуучуларга берилбейт — стиль да, түс да айтылбаса көк
	if (accent.toUpperCase() === '#F5D24F') return PALETTES.blue;
	return {a: accent, deep: mix(accent, '#000000', 0.45), ink: mix(accent, '#000000', 0.88), light: mix(accent, '#FFFFFF', 0.9), soft: mix(accent, '#FFFFFF', 0.68)};
}
