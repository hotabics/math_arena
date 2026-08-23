'use client';

import { use, useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import LearnChat from '@/components/learn/LearnChat';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import type { BlockId } from '@/lib/generators';
import { buildLearnScenario } from '@/lib/learn/buildLearnScenario';
import { LEARN_MODE_CARDS, STRATAGEM_DECK } from '@/lib/stratagems/cards';
import { useStratagemDeck } from '@/lib/stratagems/useStratagemDeck';

const isBlock = (s: string): s is BlockId => /^[AB][1-5]$/.test(s);
const newSeed = () => `learn-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export default function LearnBlockPage({ params }: { params: Promise<{ blockId: string }> }) {
    const { blockId } = use(params);
    const { profile } = useAuth();
    const [seed, setSeed] = useState(newSeed);
    const [solvedCount, setSolvedCount] = useState(0);
    const [solved, setSolved] = useState(false);
    const deck = useStratagemDeck({ allowedIds: LEARN_MODE_CARDS });

    const problem = useMemo(() => (isBlock(blockId) ? buildLearnScenario(blockId, seed).problem : null), [blockId, seed]);
    const onSolved = useCallback(() => { setSolved(true); setSolvedCount((n) => n + 1); }, []);
    const nextProblem = () => { setSeed(newSeed()); setSolved(false); };

    if (!isBlock(blockId) || !problem) return <main className="min-h-screen grid place-items-center text-zinc-400">Nezināms bloks.</main>;
    const meta = BLOCKS[blockId];

    return (
        <main className="min-h-screen bg-gradient-to-b from-zinc-950 to-violet-950/20 p-4 md:p-8">
            <div className="max-w-2xl mx-auto space-y-4">
                <header className="flex items-center justify-between">
                    <div>
                        <Link href="/learn" className="text-xs text-zinc-400 hover:text-zinc-200">← Tēmas</Link>
                        <h1 className="text-xl font-bold">{meta.icon} {meta.name}</h1>
                    </div>
                    <div className="text-sm text-zinc-400">Atrisināti: <span className="text-violet-300 font-semibold">{solvedCount}</span></div>
                </header>

                <LearnChat
                    key={seed}
                    blockId={blockId}
                    seed={seed}
                    userId={profile?.id}
                    statementLatex={problem.statementLatex}
                    activeCardEffect={deck.activeEffect}
                    onCardConsumed={deck.consumeEffect}
                    onTick={deck.tickCooldowns}
                    onSolved={onSolved}
                />

                <div className="flex flex-wrap items-center gap-2">
                    {deck.cards.map((state) => {
                        const card = STRATAGEM_DECK.find((c) => c.id === state.id)!;
                        const playable = deck.isPlayable(state.id);
                        return (
                            <button key={card.id} onClick={() => deck.playCard(card.id)} disabled={!playable} title={card.description}
                                className={`px-3 py-2 rounded-xl border text-sm transition-all ${playable ? 'bg-amber-500/10 border-amber-500/40 hover:bg-amber-500/20' : 'bg-zinc-900 border-zinc-800 text-zinc-600'}`}>
                                {card.icon} {card.name}{state.cooldownRemaining > 0 && <span className="ml-1 text-xs text-zinc-500">({state.cooldownRemaining})</span>}
                            </button>
                        );
                    })}
                    <div className="flex-1" />
                    {solved ? (
                        <motion.button initial={{ scale: 0.9 }} animate={{ scale: 1 }} onClick={nextProblem} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm">
                            ✅ Nākamais uzdevums →
                        </motion.button>
                    ) : (
                        <button onClick={nextProblem} className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300">Citu uzdevumu</button>
                    )}
                </div>
            </div>
        </main>
    );
}
