'use client';

/**
 * misconceptionTag → visual explanation. Falls back to a short text.
 */
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import MathRenderer from '@/components/MathRenderer';

interface Ctx {
    params: Readonly<Record<string, number>>;
    correct: string;
}

/** Number line: −A − (−B) as "start at −A, then move B to the right". */
function NumberLine({ params }: Ctx) {
    const a = params.a ?? 5;
    const b = params.b ?? 3;
    const lo = Math.min(-a, b - a) - 2;
    const hi = Math.max(0, b - a) + 2;
    const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    const W = 560;
    const x = (v: number) => 30 + ((v - lo) / (hi - lo)) * (W - 60);
    return (
        <div className="space-y-2">
            <p className="text-sm text-zinc-300">
                Sākam no <b>−{a}</b>. Atņemt <b>(−{b})</b> ir tas pats, kas pieskaitīt <b>{b}</b> — ejam pa labi.
            </p>
            <svg viewBox={`0 0 ${W} 70`} className="w-full max-w-xl">
                <line x1={20} y1={40} x2={W - 20} y2={40} stroke="#71717a" strokeWidth={2} />
                {ticks.map((t) => (
                    <g key={t}>
                        <line x1={x(t)} y1={35} x2={x(t)} y2={45} stroke="#71717a" />
                        {(t % 5 === 0 || t === -a || t === b - a) && (
                            <text x={x(t)} y={62} fontSize={10} textAnchor="middle" fill="#a1a1aa">{t}</text>
                        )}
                    </g>
                ))}
                <circle cx={x(-a)} cy={40} r={5} fill="#f43f5e" />
                <motion.line
                    x1={x(-a)} y1={22} x2={x(b - a)} y2={22}
                    stroke="#10b981" strokeWidth={3} markerEnd="url(#arrow)"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1 }}
                />
                <circle cx={x(b - a)} cy={40} r={5} fill="#10b981" />
                <defs>
                    <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                        <path d="M0,0 L8,4 L0,8 z" fill="#10b981" />
                    </marker>
                </defs>
            </svg>
            <MathRenderer content={`$-${a} - (-${b}) = -${a} + ${b} = ${b - a}$`} className="text-sm" />
        </div>
    );
}

function Bar({ n, den, color }: { n: number; den: number; color: string }) {
    return (
        <div className="flex h-7 w-full max-w-md rounded overflow-hidden border border-zinc-700">
            {Array.from({ length: den }, (_, i) => (
                <div key={i} className={`flex-1 border-r border-zinc-800 ${i < n ? color : 'bg-zinc-900'}`} />
            ))}
        </div>
    );
}

/** Two bars split into b and d parts; then both split into the common denominator. */
function FractionBars({ params }: Ctx) {
    const { a = 1, b = 2, c = 1, d = 3 } = params;
    const g = (x: number, y: number): number => (y === 0 ? x : g(y, x % y));
    const common = (b * d) / g(b, d);
    return (
        <div className="space-y-3 text-sm text-zinc-300">
            <p>Daļas var saskaitīt tikai tad, ja gabaliņi ir vienāda lieluma. Tāpēc vajag <b>kopsaucēju</b>.</p>
            <div className="grid gap-2">
                <MathRenderer content={`$\\frac{${a}}{${b}}$ — ${b} gabaliņi`} /> <Bar n={a} den={b} color="bg-indigo-500" />
                <MathRenderer content={`$\\frac{${c}}{${d}}$ — ${d} gabaliņi`} /> <Bar n={c} den={d} color="bg-emerald-500" />
            </div>
            <p>Sadalām abas uz <b>{common}</b> vienādiem gabaliņiem:</p>
            <div className="grid gap-2">
                <Bar n={(a * common) / b} den={common} color="bg-indigo-500" />
                <Bar n={(c * common) / d} den={common} color="bg-emerald-500" />
            </div>
            <MathRenderer content={`$\\frac{${(a * common) / b}}{${common}} + \\frac{${(c * common) / d}}{${common}} = \\frac{${(a * common) / b + (c * common) / d}}{${common}}$`} />
        </div>
    );
}

/** Inequality: test with a concrete number to see why the sign flips. */
function InequalityFlip({ params }: Ctx) {
    const { a = 2, k = 3 } = params;
    return (
        <div className="space-y-2 text-sm text-zinc-300">
            <p>Pārbaudām ar skaitli. Vai <b>x = 0</b> der nevienādībai <MathRenderer content={`$-${a}x \\leq ${a * k}$`} className="inline" />?</p>
            <MathRenderer content={`$-${a} \\cdot 0 = 0 \\leq ${a * k}$ — jā, der.`} />
            <p>Ja zīmi <em>neapgrieztu</em>, sanāktu <MathRenderer content={`$x \\leq -${k}$`} className="inline" /> — bet 0 tur neietilpst. Pretruna!</p>
            <p>Tātad, dalot ar negatīvu skaitli, zīme apgriežas: <MathRenderer content={`$x \\geq -${k}$`} className="inline" />.</p>
        </div>
    );
}

function Generic({ correct }: Ctx) {
    return (
        <p className="text-sm text-zinc-300">
            Pareizā atbilde: <MathRenderer content={`$${correct}$`} className="inline font-semibold text-emerald-300" />.
            Pārrunā šo soli ar skolotāju — šī kļūda ir ļoti izplatīta.
        </p>
    );
}

const BY_PREFIX: ReadonlyArray<[RegExp, (ctx: Ctx) => ReactNode]> = [
    [/^neg_/, (c) => <NumberLine {...c} />],
    [/^frac_/, (c) => <FractionBars {...c} />],
    [/^ineq_/, (c) => <InequalityFlip {...c} />],
];

export function Explanation({ tag, ...ctx }: Ctx & { tag: string | null }) {
    if (!tag) return null;
    const hit = BY_PREFIX.find(([re]) => re.test(tag));
    return <>{hit ? hit[1](ctx) : <Generic {...ctx} />}</>;
}
