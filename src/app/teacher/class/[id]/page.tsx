'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import type { RadarColor } from '@/lib/diagnostics/radar';
import type { BlockId } from '@/lib/generators';
import { microGoalFor } from '@/lib/diagnostics/microGoals';
import { toCsv, type StudentRow } from '@/lib/teacher/export';
import { trendOf, TREND_ICON } from '@/lib/diagnostics/delta';

interface Payload { class: { id: string; name: string; grade: number; joinCode: string }; students: StudentRow[] }

const CELL: Record<RadarColor, string> = {
    green: 'bg-emerald-500/30 text-emerald-200',
    yellow: 'bg-amber-500/30 text-amber-200',
    red: 'bg-rose-500/30 text-rose-200',
};
const DOT: Record<RadarColor, string> = { green: '🟢', yellow: '🟡', red: '🔴' };

export default function ClassPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const [data, setData] = useState<Payload | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetch(`/api/teacher?classId=${id}`)
            .then(async (r) => (r.ok ? r.json() : Promise.reject(await r.json())))
            .then(setData)
            .catch((e) => setError(e?.error ?? 'Neizdevās ielādēt.'));
    }, [id]);

    const blocks = useMemo<BlockId[]>(
        () => (data?.class.grade === 8 ? ['B1', 'B2', 'B3', 'B4', 'B5'] : ['A1', 'A2', 'A3', 'A4', 'A5']),
        [data?.class.grade]
    );

    const blockStats = useMemo(() => {
        if (!data) return [];
        return blocks.map((b) => {
            const done = data.students.filter((s) => s.radar[b]);
            const red = done.filter((s) => s.radar[b] === 'red').length;
            const counts = new Map<string, number>();
            for (const s of done) for (const a of s.answers) if (a.blockId === b && a.misconceptionTag) counts.set(a.misconceptionTag, (counts.get(a.misconceptionTag) ?? 0) + 1);
            const top = [...counts.entries()].sort((x, y) => y[1] - x[1])[0];
            return { b, done: done.length, red, top: top?.[0] ?? null, topCount: top?.[1] ?? 0 };
        });
    }, [data, blocks]);

    const downloadCsv = () => {
        if (!data) return;
        const blob = new Blob([toCsv(data.students, blocks)], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `radars-${data.class.name}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    if (error) return <main className="min-h-screen grid place-items-center text-rose-400">{error}</main>;
    if (!data) return <main className="min-h-screen grid place-items-center text-zinc-400">Ielādēju…</main>;

    const finished = data.students.filter((s) => s.sessionCode).length;

    return (
        <main className="min-h-screen bg-gradient-to-b from-zinc-950 to-emerald-950/20 p-4 md:p-8">
            <div className="max-w-5xl mx-auto space-y-6">
                <header className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <Link href="/teacher" className="text-xs text-zinc-400 hover:text-zinc-200">← Klases</Link>
                        <h1 className="text-2xl font-bold">{data.class.name} · {data.class.grade}. klase</h1>
                        <p className="text-sm text-zinc-400">Kods <span className="font-mono text-emerald-300">{data.class.joinCode}</span> · {finished}/{data.students.length} pabeiguši diagnostiku · ↑↓ = izmaiņa pret iepriekšējo reizi</p>
                    </div>
                    <button onClick={downloadCsv} disabled={!data.students.length} className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm disabled:opacity-40">⬇️ CSV</button>
                </header>

                <section className="grid gap-2 sm:grid-cols-5">
                    {blockStats.map((s) => (
                        <div key={s.b} className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-3 space-y-1">
                            <div className="text-xs font-semibold">{BLOCKS[s.b].icon} {BLOCKS[s.b].name}</div>
                            <div className="text-xs text-zinc-400">🔴 {s.red} no {s.done}</div>
                            {s.top && <div className="text-[11px] text-zinc-500" title={microGoalFor(s.top)}>{s.top} ×{s.topCount}</div>}
                        </div>
                    ))}
                </section>

                <div className="overflow-x-auto rounded-2xl border border-zinc-800">
                    <table className="w-full text-sm">
                        <thead className="bg-zinc-900 text-xs uppercase tracking-wider text-zinc-400">
                            <tr>
                                <th className="text-left px-3 py-2">Skolēns</th>
                                {blocks.map((b) => <th key={b} className="px-2 py-2" title={BLOCKS[b].name}>{b}</th>)}
                                <th className="px-2 py-2">Min</th>
                                <th className="px-2 py-2">Mikro-mērķis</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.students.map((s) => {
                                const counts = new Map<string, number>();
                                for (const a of s.answers) if (a.misconceptionTag) counts.set(a.misconceptionTag, (counts.get(a.misconceptionTag) ?? 0) + 1);
                                const top = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
                                return (
                                    <tr key={s.userId} className="border-t border-zinc-800/60 hover:bg-zinc-900/40">
                                        <td className="px-3 py-2">
                                            {s.sessionCode
                                                ? <Link href={`/diagnostic/${s.sessionCode}/result`} className="hover:text-emerald-300 underline-offset-2 hover:underline">{s.displayName}</Link>
                                                : <span className="text-zinc-500">{s.displayName}</span>}
                                        </td>
                                        {blocks.map((b) => {
                                            const c = s.radar[b];
                                            const t = c && s.previousRadar ? trendOf(s.previousRadar[b], c) : null;
                                            const arrow = t && t !== 'new' && t !== 'same' ? TREND_ICON[t] : '';
                                            return (
                                                <td key={b} className={`text-center px-2 py-2 ${c ? CELL[c] : 'text-zinc-600'}`} title={t ? `Iepriekš: ${s.previousRadar?.[b] ?? '–'}` : undefined}>
                                                    {c ? DOT[c] : '–'}{arrow && <span className={`ml-0.5 text-xs ${t === 'up' ? 'text-emerald-300' : 'text-rose-300'}`}>{arrow}</span>}
                                                </td>
                                            );
                                        })}
                                        <td className="text-center px-2 py-2 text-zinc-400">{s.totalMs ? Math.round(s.totalMs / 60000) : '–'}</td>
                                        <td className="px-2 py-2 text-xs text-zinc-400 max-w-xs">{s.sessionCode ? microGoalFor(top) : ''}</td>
                                    </tr>
                                );
                            })}
                            {data.students.length === 0 && (
                                <tr><td colSpan={blocks.length + 3} className="px-3 py-6 text-center text-zinc-500">Vēl neviens nav pievienojies. Kods: <span className="font-mono">{data.class.joinCode}</span></td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </main>
    );
}
