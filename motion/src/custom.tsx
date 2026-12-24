// Ушул роликтин ӨЗ сахналары. Даяр kind'дер (stage.tsx) ойду көрсөтпөсө — ушул жерге жаңысын жаз.
// Куту 800×640, борбору (400, 320). Окуя: {"type":"stage","kind":"custom","name":"<аты>","t":…,"d":…}
// Эреже: негизги текст ≥ 56 px жана data-q="text"; карта — data-q="card" (текшерүү ушуларды карайт);
// кыймыл t'ден гана эсептелет (Math.random, CSS transition болбойт); түстөр pal жана c'ден.
import React from 'react';
import type {SceneProps} from './stage';

export const CUSTOM: Record<string, React.FC<SceneProps>> = {
	// мисал: терезе ачылганда жарык тилке өтөт
	jaryk: ({e, t, pal, c}) => (
		<div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
			<div style={{position: 'absolute', width: 14, height: 640, left: 800 * Math.min(1, Math.max(0, (t - e.t) / 0.6)), background: pal.a, filter: 'blur(8px)'}} />
			<div data-q="text" style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 120, color: c.fg}}>{e.text}</div>
		</div>
	),
};
