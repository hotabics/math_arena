'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import MathRenderer from '@/components/MathRenderer';
import { Explanation } from '@/components/diagnostics/explanations';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import { microGoalFor } from '@/lib/diagnostics/microGoals';
import { summarizeBlocks, type BlockSummary, type DiagnosticAnswer, type RadarColor } from '@/lib/diagnostics/radar';
import { answerToLatex } from '@/lib/generators/a2Fractions';
import { radarDelta, summarizeDelta, TREND_ICON } from '@/lib/diagnostics/delta';
import type { BlockId } from '@/lib/generators';

interface SessionData {
    session_code: string;
    grade: number;
    answers: DiagnosticAnswer[];
    total_ms: number | null;
    finished_at: string | null;
    user?: { display_name: string } | null;
    radar?: Partial<Record<BlockId, RadarColor>> | null;
    previous?: { session_code: string; radar: Partial<Record<BlockId, RadarColor>>; finished_at: string } | null;
}

const COLOR: Record<RadarColor, { dot: string; label: string; ring: string }> = {
    green: { dot: '🟢', label: 'Droši', ring: 'border-emerald-500/50 bg-emerald-500/10' },
    yellow: { dot: '🟡', label: 'Jātrenējas', ring: 'border-amber-500/50 bg-amber-500/10' },
    red: { dot: '🔴', label: 'Vajadzīgs mentora atbalsts', ring: 'border-rose-500/50 bg-rose-500/10' },
};

export default function DiagnosticResultPage({ params }: { params: Promise<{ code: string }> }) {
    const { code } = use(params);
    const { profile } = useAuth();
    const [session, setSession] = useState<SessionData | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetch(`/api/diagnostic?code=${encodeURIComponent(code)}`)
            .then(async (r) => (r.ok ? r.json() : Promise.reject(await r.json())))
            .then(setSession)
            .catch((e) => setError(e?.error ?? 'Neizdevās ielādēt rezultātu.'));
    }, [code]);

    if (error) return <main className="min-h-screen grid place-items-center text-rose-400">{error}</main>;
    if (!session) return <main className="min-h-screen grid place-items-center text-zinc-400">Ielādēju…</main>;

    const summary = summarizeBlocks(session.answers);
    const wrong = session.answers.filter((a) => !a.isCorrect);
    const weakest = [...summary].sort((a, b) => a.correct / a.total - b.correct / b.total)[0];
    const goal = microGoalFor(weakest?.topMisconception ?? null);
    const minutes = session.total_ms ? Math.round(session.total_ms / 60000) : null;
    const deltas = session.previous && session.radar ? radarDelta(session.previous.radar, session.radar) : null;
    const deltaSummary = deltas ? summarizeDelta(deltas) : null;

    return (
        <main className="min-h-screen bg-gradient-to-b from-zinc-950 to-sky-950/20 p-4 md:p-8 print:bg-white print:text-black">
            <div className="max-w-3xl mx-auto space-y-8">
                <header className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold">Mans prasmju radars</h1>
                        <p className="text-sm text-zinc-400 print:text-zinc-700">
                            {session.user?.display_name ?? profile?.display_name ?? 'Skolēns'} · {session.grade}. klase · <span className="font-mono">{session.session_code}</span>
                            {session.finished_at && ` · ${new Date(session.finished_at).toLocaleDateString('lv-LV')}`}
                            {minutes !== null && ` · ${minutes} min`}
                        </p>
                    </div>
                    <div className="flex gap-2 print:hidden">
                        <button onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm">🖨️ Drukāt / PDF</button>
                        <Link href="/" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold">⚔️ Uz Arēnu</Link>
                    </div>
                </header>

                <section className="grid gap-3 sm:grid-cols-5">
                    {summary.map((s, i) => <RadarCard key={s.blockId} s={s} delay={i * 0.08} />)}
                </section>

                {deltas && deltaSummary && (
                    <section className="bg-zinc-900/70 border border-zinc-800 rounded-3xl p-6 print:border-zinc-300 space-y-3">
                        <h2 className="text-sm uppercase tracking-wider text-zinc-400">
                            Salīdzinājums ar {new Date(session.previous!.finished_at).toLocaleDateString('lv-LV')}
                        </h2>
                        <div className="flex flex-wrap gap-2">
                            {deltas.map((d) => (
                                <span key={d.blockId} className={`px-3 py-1.5 rounded-xl text-sm border ${d.trend === 'up' ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : d.trend === 'down' ? 'border-rose-500/50 bg-rose-500/10 text-rose-200' : 'border-zinc-700 bg-zinc-800/50 text-zinc-300'}`}>
                                    {BLOCKS[d.blockId].icon} {BLOCKS[d.blockId].name} {d.before ? `${COLOR[d.before].dot}→` : ''}{COLOR[d.after].dot} <b>{TREND_ICON[d.trend]}</b>
                                </span>
                            ))}
                        </div>
                        <p className="text-sm text-zinc-300">
                            {deltaSummary.up > 0 ? `Pieaugums ${deltaSummary.up} tēmā${deltaSummary.up > 1 ? 's' : ''}. ` : ''}
                            {deltaSummary.down > 0 ? `Kritums ${deltaSummary.down} tēmā${deltaSummary.down > 1 ? 's' : ''} — pārrunā ar skolotāju. ` : ''}
                            {deltaSummary.up === 0 && deltaSummary.down === 0 ? 'Stabili — tāpat kā iepriekš.' : ''}
                        </p>
                    </section>
                )}

                <section className="bg-zinc-900/70 border border-zinc-800 rounded-3xl p-6 print:border-zinc-300">
                    <h2 className="text-sm uppercase tracking-wider text-zinc-400 mb-2">Mans mikro-mērķis nākamajai sarunai</h2>
                    <p className="text-lg">{goal}</p>
                </section>

                {wrong.length > 0 && (
                    <section className="space-y-4">
                        <h2 className="text-lg font-semibold">Kur radās kļūdas — un kāpēc</h2>
                        {wrong.map((a) => (
                            <article key={a.index} className="bg-zinc-900/70 border border-zinc-800 rounded-3xl p-6 space-y-3 print:border-zinc-300 print:break-inside-avoid">
                                <div className="text-xs uppercase tracking-wider text-zinc-500">{BLOCKS[a.blockId].icon} {BLOCKS[a.blockId].name} · jaut. {a.index + 1}</div>
                                <p className="text-sm">
                                    Tu izvēlējies <MathRenderer content={`$${answerToLatex(a.chosen)}$`} className="text-rose-300" />, pareizi ir <MathRenderer content={`$${answerToLatex(a.correct)}$`} className="text-emerald-300" />.
                                </p>
                                <Explanation tag={a.misconceptionTag} params={a.params} correct={a.correct} />
                            </article>
                        ))}
                    </section>
                )}

                {wrong.length === 0 && (
                    <p className="text-center text-emerald-300">Visi jautājumi pareizi. Arēnā tevi gaida Sofists. ⚔️</p>
                )}
            </div>
        </main>
    );
}

function RadarCard({ s, delay }: { s: BlockSummary; delay: number }) {
    const c = COLOR[s.color];
    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay }}
            className={`rounded-2xl border p-4 space-y-1 ${c.ring}`}
        >
            <div className="text-2xl">{BLOCKS[s.blockId].icon}</div>
            <div className="text-sm font-semibold leading-tight">{BLOCKS[s.blockId].name}</div>
            <div className="text-xs text-zinc-400 print:text-zinc-700">{s.correct}/{s.total}</div>
            <div className="text-xs">{c.dot} {c.label}</div>
        </motion.div>
    );
}
