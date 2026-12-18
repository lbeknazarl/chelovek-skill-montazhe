// Каармандын үлгүсү: үстүндө видеодогу адам, астында мульт жана кагаз каарман (жүзү жок).
// montaj.py hero → output/hero_preview.jpg — колдонуучу «туура» десе гана монтажга кирет.
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {Hero} from './mult/hero';
import {HeroLook, lookOf, Studio} from './mult';
import {PaperHero} from './paper/Hero';
import {paperOutfit, Stage} from './paper';
import {palFor} from './palette';

const MONT = loadMontserrat('normal', {weights: ['800'], subsets: ['cyrillic', 'cyrillic-ext', 'latin'] as ('cyrillic' | 'latin')[]}).fontFamily;

export type HeroPreviewProps = {photo: string; hero: HeroLook; palette?: string; only?: 'mult' | 'paper'};

const Label: React.FC<{n: string; text: string}> = ({n, text}) => (
	<div style={{position: 'absolute', left: 24, top: 22, display: 'flex', gap: 12, alignItems: 'center', fontFamily: MONT, fontWeight: 800, fontSize: 38, color: '#fff',
		textShadow: '0 3px 10px #000a'}}>
		<span style={{background: '#fff', color: '#111', borderRadius: 30, width: 54, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'center', textShadow: 'none'}}>{n}</span>
		{text}
	</div>
);

export const HeroPreview: React.FC<HeroPreviewProps> = ({photo, hero, palette, only}) => {
	const multPal = palFor('mult', palette, '#F5D24F');
	const paperPal = palFor('paper', palette, '#F5D24F');
	paperOutfit(hero);
	const look = lookOf(hero);
	const both = !only;
	const pw = both ? 540 : 1080;
	return (
		<AbsoluteFill style={{background: '#111'}}>
			{/* 1. видеодогу адам */}
			<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 860, overflow: 'hidden'}}>
				<Img src={staticFile(photo)} style={{position: 'absolute', left: 0, top: -300, width: 1080, height: 1920, objectFit: 'cover'}} />
				<Label n="1" text="Видеодо" />
			</div>
			{/* 2. мульт каарман */}
			{only !== 'paper' ? (
				<div style={{position: 'absolute', left: 0, top: 870, width: pw, height: 1050, overflow: 'hidden'}}>
					<div style={{position: 'absolute', left: (pw - 1080) / 2, top: -300, width: 1080, height: 1920}}><Studio t={1} pal={multPal} /></div>
					<svg viewBox={`0 0 ${pw} 1050`} style={{position: 'absolute', inset: 0}}>
						<ellipse cx={pw / 2} cy={862} rx={170} ry={24} fill="#000" opacity={0.35} />
						<Hero x={pw / 2 - 200} y={190} s={2.0} look={look} blank t={0.3} armL={[14, 8]} armR={[150, 172]} />
					</svg>
					<Label n="2" text="Мульт" />
				</div>
			) : null}
			{/* 3. кагаз каарман */}
			{only !== 'mult' ? (
				<div style={{position: 'absolute', left: both ? 540 : 0, top: 870, width: pw, height: 1050, overflow: 'hidden', borderLeft: both ? '6px solid #111' : undefined}}>
					<div style={{position: 'absolute', left: (pw - 1080) / 2, top: -650, width: 1080, height: 1920}}>
						<Stage t={1} pal={paperPal}>
							<ellipse cx={540} cy={1560} rx={150} ry={20} fill={paperPal.ink} opacity={0.18} />
							<PaperHero x={540} y={1560} scale={0.95} pose={{blank: true, earbuds: false, wave: 0.8, wavePhase: 1}} />
						</Stage>
					</div>
					<Label n={both ? '3' : '2'} text="Кагаз" />
				</div>
			) : null}
		</AbsoluteFill>
	);
};
