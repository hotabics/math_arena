'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import type { RadarColor } from '@/lib/diagnostics/radar';
import type { BlockId } from '@/lib/generators';

interface Latest { session_code: string; grade: number; radar: Partial<Record<BlockId, RadarColor>> }

const STYLE: Record<RadarColor | 'none', string> = {
    green: 'border-emerald-500/40 bg-emerald-500/5',
    yellow: 'border-amber-500/50 bg-amber-500/10',
    red: 'border-rose-500/60 bg-rose-500/10',
    none: 'border-zinc-800 bg-zinc-900/60',
};
const LABEL: Record<RadarColor, string> = { green: '🟢 Droši — nostiprini', yellow: '🟡 Jātrenējas', red: '🔴 Sāc šeit' };

export default function LearnPage() {
    const { profile } = useAuth();
    const [latest, setLatest] = useState<Latest | null | undefined>(undefined);

    useEffect(() => {
        fetch('/api/diagnostic?latest=1').then((r) => (r.ok ? r.json() : { latest: null })).then((j) => setLatest(j.latest)).catch(() => setLatest(null));
    }, []);

    const grade = latest?.grade === 8 || (latest === null && profile?.grade === 8) ? 8 : 7;
    const blocks = (grade === 8 ? ['B1', 'B2', 'B3', 'B4', 'B5'] : ['A1', 'A2', 'A3', 'A4', 'A5']) as BlockId[];
    const order = (b: BlockId) => ({ red: 0, yellow: 1, green: 2 }[latest?.radar?.[b] ?? 'green'] ?? 1);
    const sorted = [...blocks].sort((a, b) => order(a) - order(b));

    return (
        <main className="min-h-screen bg-gradient-to-b from-zinc-950 to-violet-950/20 p-4 md:p-8">
            <div className="max-w-2xl mx-auto space-y-6">
                <header className="flex items-end justify-between">
                    <div>
                        <h1 className="text-2xl font-bold">📚 Apgūsti · {grade}. klase</h1>
                        <p className="text-sm text-zinc-400">Sokrāts ved soli pa solim. Bez Sofista, bez laika.</p>
                    </div>
                    <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">← Arēna</Link>
                </header>

                {latest === null && (
                    <p className="text-sm text-zinc-400 bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
                        Vēl nav prasmju radara. <Link href="/diagnostic" className="text-sky-300 underline">Izpildi diagnostiku</Link> — tad šeit redzēsi, ar ko sākt.
                    </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                    {sorted.map((b, i) => {
                        const color = latest?.radar?.[b];
                        return (
                            <motion.div key={b} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                                <Link href={`/learn/${b}`} className={`block rounded-2xl border p-4 hover:scale-[1.02] transition-transform ${STYLE[color ?? 'none']}`}>
                                    <div className="text-2xl">{BLOCKS[b].icon}</div>
                                    <div className="font-semibold">{BLOCKS[b].name}</div>
                                    <div className="text-xs text-zinc-400 mt-1">{color ? LABEL[color] : 'Nav diagnosticēts'}</div>
                                </Link>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </main>
    );
}
