'use client';

/**
 * /arena/[blockId] — 7.–8. klase boss fight on a GENERATED problem.
 * The Sophist defends the generator's top distractor (sophistLine);
 * the card deck is gated by the student's radar colour for this block.
 */
import { use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { DndContext, type DragEndEvent } from '@dnd-kit/core';
import { AnimatePresence, motion } from 'framer-motion';
import BossFightLayout from '@/components/BossFightLayout';
import ChatInterface, { type Message } from '@/components/ChatInterface';
import StratagemCards from '@/components/StratagemCards';
import { useAuth } from '@/components/AuthProvider';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import type { RadarColor } from '@/lib/diagnostics/radar';
import type { BlockId } from '@/lib/generators';
import { buildLearnScenario } from '@/lib/learn/buildLearnScenario';
import { CARDS_BY_RADAR } from '@/lib/stratagems/cards';
import { useStratagemDeck } from '@/lib/stratagems/useStratagemDeck';

const isBlock = (s: string): s is BlockId => /^[AB][1-5]$/.test(s);
const newSeed = () => `boss-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
const BOSS_NAMES: Record<string, string> = { A: 'Sofists Skaitļotājs', B: 'Sofists Algebrists' };

export default function ArenaBlockPage({ params }: { params: Promise<{ blockId: string }> }) {
    const { blockId } = use(params);
    const { profile } = useAuth();
    const [radarColor, setRadarColor] = useState<RadarColor | null>(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        fetch('/api/diagnostic?latest=1')
            .then((r) => (r.ok ? r.json() : { latest: null }))
            .then((j) => setRadarColor(j.latest?.radar?.[blockId] ?? null))
            .catch(() => setRadarColor(null))
            .finally(() => setReady(true));
    }, [blockId]);

    if (!isBlock(blockId)) return <main className="min-h-screen grid place-items-center text-zinc-400">Nezināms bloks.</main>;
    if (!ready) return <main className="min-h-screen grid place-items-center text-zinc-400">Sofists gatavojas…</main>;
    return <Fight blockId={blockId} radarColor={radarColor ?? 'green'} userId={profile?.id} />;
}

function Fight({ blockId, radarColor, userId }: { blockId: BlockId; radarColor: RadarColor; userId?: string }) {
    const [seed, setSeed] = useState(newSeed);
    const [wins, setWins] = useState(0);
    const deck = useStratagemDeck({ allowedIds: CARDS_BY_RADAR[radarColor] });
    const { problem, scenario } = useMemo(() => buildLearnScenario(blockId, seed), [blockId, seed]);
    const [bossHealth, setBossHealth] = useState(scenario.bossMaxHealth);
    const defeated = bossHealth <= 0;
    const meta = BLOCKS[blockId];
    const bossName = BOSS_NAMES[blockId[0]] ?? 'Sofists';

    const initialMessages = useMemo<Message[]>(() => [{
        role: 'system',
        content: `⚔️ ${bossName} apgalvo: "${problem.distractors[0].sophistLine}" — uzdevums: ${problem.statementLatex}. Vai viņam ir taisnība? Pamato!`,
        timestamp: 0,
    }], [bossName, problem]);

    const onDamage = useCallback((damage: number) => setBossHealth((h) => Math.max(0, h - damage)), []);

    // Record the victory once per boss (skill tree mastery for this block's competency).
    useEffect(() => {
        if (!defeated || !userId) return;
        void fetch('/api/skills', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, competencyCode: problem.competencyCode, isVictory: true }),
        });
    }, [defeated, userId, problem.competencyCode]);
    const handleDragEnd = useCallback((e: DragEndEvent) => {
        if (e.over?.id === 'stratagem-drop-zone' && e.active?.id) deck.playCard(e.active.id as string);
    }, [deck]);

    const nextBoss = () => { if (defeated) setWins((w) => w + 1); setSeed(newSeed()); setBossHealth(scenario.bossMaxHealth); };

    return (
        <DndContext onDragEnd={handleDragEnd}>
            <div className="h-screen flex flex-col bg-zinc-950">
                <header className="shrink-0 border-b border-zinc-800/50 px-4 py-3 flex items-center justify-between max-w-5xl w-full mx-auto">
                    <div>
                        <Link href="/arena" className="text-xs text-zinc-400 hover:text-zinc-200">← Bosi</Link>
                        <h1 className="text-sm font-bold">{meta.icon} {meta.name}</h1>
                    </div>
                    <div className="text-xs text-zinc-400">
                        Radars: {radarColor === 'green' ? '🟢' : radarColor === 'yellow' ? '🟡' : '🔴'} · Uzvaras: <span className="text-amber-300 font-semibold">{wins + (defeated ? 1 : 0)}</span>
                    </div>
                </header>

                <main className="flex-1 overflow-hidden max-w-5xl w-full mx-auto flex flex-col">
                    <BossFightLayout bossName={bossName} bossHealth={bossHealth} maxHealth={scenario.bossMaxHealth} bossLevel={`${scenario.grade}. klase`} topic={meta.name}>
                        <ChatInterface
                            key={seed}
                            initialMessages={initialMessages}
                            onBossHealthChange={onDamage}
                            activeCardEffect={deck.activeEffect}
                            onCardConsumed={deck.consumeEffect}
                            onTickCooldowns={deck.tickCooldowns}
                            requestExtras={{ userId, mode: 'arena_generated', learn: { blockId, seed } }}
                        />
                    </BossFightLayout>
                </main>

                <StratagemCards cardStates={deck.cards} isPlayable={deck.isPlayable} />

                <AnimatePresence>
                    {defeated && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/80 backdrop-blur">
                            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="bg-zinc-900 border border-amber-500/40 rounded-3xl p-8 text-center space-y-4 max-w-sm">
                                <div className="text-5xl">🏆</div>
                                <h2 className="text-xl font-bold">{bossName} sakauts!</h2>
                                <p className="text-sm text-zinc-400">Pareizā atbilde bija <span className="text-emerald-300 font-mono">{problem.correctAnswer}</span>.</p>
                                <div className="flex gap-2 justify-center">
                                    <button onClick={nextBoss} className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 font-semibold text-sm">Nākamais boss →</button>
                                    <Link href="/arena" className="px-5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm">Cita tēma</Link>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </DndContext>
    );
}
