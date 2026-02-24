'use client';

import { useDroppable } from '@dnd-kit/core';
import { motion, AnimatePresence } from 'framer-motion';
import type { CardEffect } from '@/lib/stratagems/cards';
import { STRATAGEM_DECK } from '@/lib/stratagems/cards';

interface StratagemDropZoneProps {
    /** The effect of the last played card (for showing feedback) */
    lastPlayedEffect: CardEffect | null;
}

export default function StratagemDropZone({ lastPlayedEffect }: StratagemDropZoneProps) {
    const { isOver, setNodeRef, active } = useDroppable({
        id: 'stratagem-drop-zone',
    });

    const activeCard = active?.data?.current?.card;
    const lastPlayedCard = lastPlayedEffect
        ? STRATAGEM_DECK.find((c) => c.effect === lastPlayedEffect)
        : null;

    return (
        <div ref={setNodeRef} className="relative">
            {/* Drop zone — only visible when dragging */}
            <AnimatePresence>
                {active && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="px-4 pb-2"
                    >
                        <div
                            className={`rounded-xl border-2 border-dashed p-4 transition-all duration-200 text-center ${isOver
                                    ? 'border-indigo-500/60 bg-indigo-950/30 shadow-lg shadow-indigo-500/10'
                                    : 'border-zinc-700/40 bg-zinc-900/20'
                                }`}
                        >
                            <motion.div
                                animate={isOver ? { scale: [1, 1.05, 1] } : {}}
                                transition={{ duration: 0.5, repeat: Infinity }}
                            >
                                <span className="text-lg">{isOver ? '✨' : '🃏'}</span>
                                <p className={`text-xs mt-1 font-medium ${isOver ? 'text-indigo-300' : 'text-zinc-500'}`}>
                                    {isOver
                                        ? `Izspēlēt: ${activeCard?.name ?? 'kārti'}`
                                        : 'Nomet kārti šeit'}
                                </p>
                            </motion.div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Card played feedback */}
            <AnimatePresence>
                {lastPlayedCard && !active && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.3 }}
                        className="px-4 pb-2"
                    >
                        <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 px-4 py-2.5 flex items-center gap-2">
                            <span className="text-lg">{lastPlayedCard.icon}</span>
                            <div>
                                <p className="text-xs font-semibold text-indigo-300">
                                    Kārtis izspēlēta: {lastPlayedCard.name}
                                </p>
                                <p className="text-[10px] text-zinc-500">
                                    {lastPlayedCard.description}
                                </p>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
