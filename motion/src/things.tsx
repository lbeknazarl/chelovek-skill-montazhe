// Предметтер (SVG) — сөзгө жараша сахнага коюлат: lock (кулпу), passport, card (банк карта), laptop, phone, doc, money.
// Мульт стилинде — кара контур, Кагаз стилинде — контурсуз, көлөкө менен (paper=true). Координаттар: борбору (0,0), ≈ 300 px.
import React from 'react';
import type {Pal} from './palette';

export const THINGS = ['lock', 'passport', 'card', 'laptop', 'phone', 'doc', 'money'] as const;

export const Thing: React.FC<{name: string; pal: Pal; k?: number; paper?: boolean; bad?: boolean}> = ({name, pal, k = 1, paper, bad}) => {
	// k — анимация 0→1 (кулпу жабылат, барак чыгат ж.б.)
	const st = paper ? {} : {stroke: pal.ink, strokeWidth: 9, strokeLinejoin: 'round' as const};
	const f = paper ? 'url(#psh)' : undefined;
	if (name === 'lock') {
		const up = (1 - k) * 46;
		return (
			<g filter={f}>
				<path d={`M-70 ${-40 - up} L-70 ${-95 - up} A70 70 0 0 1 70 ${-95 - up} L70 ${-40 - up * 0.2}`} fill="none" stroke={paper ? '#8E99A8' : pal.ink} strokeWidth={paper ? 30 : 34} strokeLinecap="round" />
				{!paper ? <path d={`M-70 ${-40 - up} L-70 ${-95 - up} A70 70 0 0 1 70 ${-95 - up} L70 ${-40 - up * 0.2}`} fill="none" stroke="#B9C2CE" strokeWidth={18} strokeLinecap="round" /> : null}
				<rect x={-120} y={-50} width={240} height={190} rx={30} fill={bad ? '#E5484D' : '#F2B33D'} {...st} />
				<circle cx={0} cy={30} r={24} fill={pal.ink} />
				<rect x={-9} y={36} width={18} height={50} rx={8} fill={pal.ink} />
			</g>
		);
	}
	if (name === 'passport')
		return (
			<g filter={f} transform="rotate(-6)">
				<rect x={-110} y={-150} width={220} height={300} rx={18} fill="#7A1F2B" {...st} />
				<circle cx={0} cy={-25} r={52} fill="none" stroke="#E8C66A" strokeWidth={9} />
				<path d="M-30 -25 L30 -25 M0 -55 L0 5" stroke="#E8C66A" strokeWidth={8} strokeLinecap="round" />
				<rect x={-70} y={60} width={140} height={14} rx={7} fill="#E8C66A" />
				<rect x={-50} y={90} width={100} height={12} rx={6} fill="#E8C66A" opacity={0.7} />
			</g>
		);
	if (name === 'card')
		return (
			<g filter={f} transform="rotate(-8)">
				<rect x={-160} y={-100} width={320} height={200} rx={24} fill={pal.deep} {...st} />
				<rect x={-160} y={-55} width={320} height={34} fill={pal.ink} opacity={0.6} />
				<rect x={-120} y={5} width={58} height={44} rx={8} fill="#E8C66A" />
				<rect x={-40} y={60} width={160} height={14} rx={7} fill="#fff" opacity={0.8} />
			</g>
		);
	if (name === 'laptop')
		return (
			<g filter={f}>
				<rect x={-150} y={-130} width={300} height={190} rx={16} fill="#2A2E36" {...st} />
				<rect x={-130} y={-112} width={260} height={152} rx={8} fill={pal.light} />
				<rect x={-110} y={-92} width={150 * k} height={18} rx={9} fill={pal.a} />
				<rect x={-110} y={-60} width={200 * k} height={14} rx={7} fill={pal.soft} />
				<rect x={-110} y={-36} width={120 * k} height={14} rx={7} fill={pal.soft} />
				<path d="M-190 60 L190 60 L165 100 L-165 100 Z" fill="#C9CED6" {...st} />
			</g>
		);
	if (name === 'phone')
		return (
			<g filter={f} transform="rotate(6)">
				<rect x={-85} y={-160} width={170} height={320} rx={30} fill="#15161A" {...st} />
				<rect x={-70} y={-140} width={140} height={280} rx={20} fill={pal.light} />
				<rect x={-50} y={-100} width={100} height={30} rx={12} fill={pal.a} />
				<rect x={-50} y={-55} width={70} height={30} rx={12} fill={pal.soft} />
			</g>
		);
	if (name === 'money')
		return (
			<g filter={f}>
				{[0, 1, 2].map((i) => (
					<g key={i} transform={`translate(${i * 14 - 14} ${-i * 16}) rotate(${-6 + i * 5})`}>
						<rect x={-150} y={-80} width={300} height={160} rx={14} fill="#5FB36B" {...st} />
						<circle r={44} fill="none" stroke="#2E7D3A" strokeWidth={8} />
					</g>
				))}
			</g>
		);
	// doc — барак
	return (
		<g filter={f} transform="rotate(4)">
			<path d="M-110 -150 L60 -150 L110 -100 L110 150 L-110 150 Z" fill="#FFFDF7" {...st} />
			{[0, 1, 2, 3, 4].map((i) => (
				<rect key={i} x={-75} y={-90 + i * 44} width={i === 4 ? 90 : 150 * Math.min(1, k * 1.2)} height={14} rx={7} fill={i === 0 ? pal.a : '#C7CDD6'} />
			))}
		</g>
	);
};

/** ✓ же ✗ белги (тегерек) */
export const Mark: React.FC<{ok: boolean; s?: number; pal: Pal; paper?: boolean}> = ({ok, s = 1, pal, paper}) => (
	<g transform={`scale(${s})`} filter={paper ? 'url(#pshS)' : undefined}>
		<circle r={56} fill={ok ? pal.a : '#E5484D'} stroke={paper ? undefined : pal.ink} strokeWidth={paper ? 0 : 8} />
		{ok ? (
			<path d="M-24 2 L-6 20 L26 -16" stroke="#fff" strokeWidth={13} fill="none" strokeLinecap="round" strokeLinejoin="round" />
		) : (
			<path d="M-20 -20 L20 20 M20 -20 L-20 20" stroke="#fff" strokeWidth={13} strokeLinecap="round" />
		)}
	</g>
);
