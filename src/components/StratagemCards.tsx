'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { STRATAGEM_DECK } from '@/lib/stratagems/cards';
import type { DeckCardState } from '@/lib/stratagems/useStratagemDeck';

interface StratagemCardsProps {
    cardStates: DeckCardState[];
    isPlayable: (id: string) => boolean;
}

function DraggableCard({
    card,
    state,
    playable,
    index,
}: {
    card: (typeof STRATAGEM_DECK)[number];
    state: DeckCardState;
    playable: boolean;
    index: number;
}) {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
        id: card.id,
        disabled: !playable,
        data: { card },
    });

    const style = transform
        ? {
            transform: CSS.Translate.toString(transform),
            zIndex: isDragging ? 50 : undefined,
        }
        : undefined;

    const isOnCooldown = state.unlocked && state.cooldownRemaining > 0;

    return (
        <motion.div
            ref={setNodeRef}
            style={style}
            {...listeners}
            {...attributes}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08, duration: 0.4 }}
            whileHover={playable ? { y: -6, scale: 1.05 } : {}}
            className={`shrink-0 w-28 rounded-xl border p-3 transition-all duration-200 select-none relative ${isDragging
                    ? 'bg-indigo-950/40 border-indigo-500/60 shadow-lg shadow-indigo-500/20 scale-105 opacity-90'
                    : playable
                        ? 'bg-zinc-900/60 border-zinc-700/50 hover:border-indigo-500/40 hover:bg-indigo-950/20 cursor-grab active:cursor-grabbing'
                        : isOnCooldown
                            ? 'bg-zinc-900/40 border-zinc-800/40 opacity-50 cursor-not-allowed'
                            : 'bg-zinc-900/30 border-zinc-800/30 opacity-35 cursor-not-allowed'
                }`}
        >
            {/* Cooldown overlay */}
            <AnimatePresence>
                {isOnCooldown && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 flex items-center justify-center bg-zinc-950/60 rounded-xl z-10"
                    >
                        <div className="text-center">
                            <span className="text-lg font-bold text-zinc-400 font-mono">
                                {state.cooldownRemaining}
                            </span>
                            <p className="text-[8px] text-zinc-500 uppercase tracking-wider">
                                gāj.
                            </p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Drag glow */}
            {isDragging && (
                <div className="absolute -inset-1 bg-indigo-500/10 rounded-2xl blur-md pointer-events-none" />
            )}

            <div className="text-2xl mb-2 text-center relative">
                {state.unlocked ? card.icon : '🔒'}
            </div>
            <p className="text-[11px] font-semibold text-zinc-300 text-center truncate">
                {card.name}
            </p>
            <p className="text-[9px] text-zinc-500 text-center mt-1 line-clamp-2">
                {card.description}
            </p>

            {/* Unlock threshold indicator for locked cards */}
            {!state.unlocked && card.unlockAt > 0 && (
                <p className="text-[8px] text-zinc-600 text-center mt-1.5 font-mono">
                    {card.unlockAt}%
                </p>
            )}

            {/* Times played indicator */}
            {state.timesPlayed > 0 && state.unlocked && (
                <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600/30 border border-indigo-500/30 flex items-center justify-center">
                    <span className="text-[8px] font-bold text-indigo-300">{state.timesPlayed}</span>
                </div>
            )}
        </motion.div>
    );
}

export default function StratagemCards({ cardStates, isPlayable }: StratagemCardsProps) {
    const unlockedCount = cardStates.filter((c) => c.unlocked).length;

    return (
        <div className="border-t border-zinc-800 bg-zinc-950/80 backdrop-blur-md">
            <div className="px-4 py-3 md:px-6">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <span className="text-sm">🃏</span>
                        <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                            Stratagēmu kārtis
                        </h3>
                    </div>
                    <span className="text-[10px] text-zinc-600 uppercase tracking-wider font-mono">
                        {unlockedCount}/{STRATAGEM_DECK.length} atslēgtas
                    </span>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                    {STRATAGEM_DECK.map((card, index) => {
                        const state = cardStates.find((s) => s.id === card.id) ?? {
                            id: card.id,
                            unlocked: false,
                            cooldownRemaining: 0,
                            timesPlayed: 0,
                        };

                        return (
                            <DraggableCard
                                key={card.id}
                                card={card}
                                state={state}
                                playable={isPlayable(card.id)}
                                index={index}
                            />
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
