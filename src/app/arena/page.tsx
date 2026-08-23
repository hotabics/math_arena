'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import type { RadarColor } from '@/lib/diagnostics/radar';
import type { BlockId } from '@/lib/generators';
import { CARDS_BY_RADAR, STRATAGEM_DECK } from '@/lib/stratagems/cards';

interface Latest { grade: number; radar: Partial<Record<BlockId, RadarColor>> }
const DOT: Record<RadarColor, string> = { green: '🟢', yellow: '🟡', red: '🔴' };

export default function ArenaPickPage() {
    const { profile } = useAuth();
    const [latest, setLatest] = useState<Latest | null | undefined>(undefined);
    useEffect(() => {
        fetch('/api/diagnostic?latest=1').then((r) => (r.ok ? r.json() : { latest: null })).then((j) => setLatest(j.latest)).catch(() => setLatest(null));
    }, []);
    const grade = latest?.grade === 8 || (latest === null && profile?.grade === 8) ? 8 : 7;
    const blocks = (grade === 8 ? ['B1', 'B2', 'B3', 'B4', 'B5'] : ['A1', 'A2', 'A3', 'A4', 'A5']) as BlockId[];

    return (
        <main className="min-h-screen bg-gradient-to-b from-zinc-950 to-amber-950/20 p-4 md:p-8">
            <div className="max-w-2xl mx-auto space-y-6">
                <header className="flex items-end justify-between">
                    <div>
                        <h1 className="text-2xl font-bold">⚔️ Bosi · {grade}. klase</h1>
                        <p className="text-sm text-zinc-400">Sofists aizstāv tipisku kļūdu. Atmasko to. Kārtis — pēc tava radara.</p>
                    </div>
                    <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">← Arēna</Link>
                </header>
                <div className="grid gap-3 sm:grid-cols-2">
                    {blocks.map((b, i) => {
                        const color = latest?.radar?.[b] ?? 'green';
                        const cards = STRATAGEM_DECK.filter((c) => CARDS_BY_RADAR[color].includes(c.id));
                        return (
                            <motion.div key={b} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                                <Link href={`/arena/${b}`} className="block rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 hover:border-amber-500/50 hover:scale-[1.02] transition-all">
                                    <div className="flex items-center justify-between">
                                        <div className="text-2xl">{BLOCKS[b].icon}</div>
                                        <div className="text-sm">{latest?.radar?.[b] ? DOT[color] : '–'}</div>
                                    </div>
                                    <div className="font-semibold">{BLOCKS[b].name}</div>
                                    <div className="text-xs text-zinc-500 mt-1">Kārtis: {cards.map((c) => c.icon).join(' ')}</div>
                                </Link>
                            </motion.div>
                        );
                    })}
                </div>
                {latest === null && <p className="text-xs text-zinc-500">Bez diagnostikas visas kārtis ir atvērtas. <Link href="/diagnostic" className="text-sky-300 underline">Izpildi radaru</Link>, lai kārtis atspoguļotu prasmes.</p>}
            </div>
        </main>
    );
}
