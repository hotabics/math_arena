'use client';

import { motion } from 'framer-motion';

interface BossFightLayoutProps {
    bossName: string;
    bossHealth: number;
    maxHealth: number;
    bossLevel: string;
    topic: string;
    children: React.ReactNode;
}

export default function BossFightLayout({
    bossName,
    bossHealth,
    maxHealth,
    bossLevel,
    topic,
    children,
}: BossFightLayoutProps) {
    const healthPercent = Math.max(0, Math.min(100, (bossHealth / maxHealth) * 100));
    const isLowHealth = healthPercent < 30;
    const isCritical = healthPercent < 15;

    return (
        <div className="flex flex-col h-full">
            {/* Boss Bar — top section */}
            <div className="shrink-0 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
                {/* Boss entrance animation */}
                <motion.div
                    initial={{ y: -60, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    className="px-4 py-4 md:px-6"
                >
                    {/* Boss info row */}
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                            {/* Boss avatar */}
                            <motion.div
                                className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl border ${isCritical
                                        ? 'bg-red-900/40 border-red-500/60'
                                        : isLowHealth
                                            ? 'bg-amber-900/30 border-amber-500/40'
                                            : 'bg-red-900/20 border-red-600/30'
                                    }`}
                                animate={
                                    isCritical
                                        ? { scale: [1, 1.05, 1], rotate: [0, -2, 2, 0] }
                                        : {}
                                }
                                transition={{ duration: 0.8, repeat: Infinity }}
                            >
                                👹
                            </motion.div>

                            <div>
                                <h2 className="text-base font-bold text-zinc-100">{bossName}</h2>
                                <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/20">
                                        BOSS
                                    </span>
                                    <span className="text-[11px] text-zinc-500">{bossLevel}</span>
                                </div>
                            </div>
                        </div>

                        {/* Topic badge */}
                        <div className="hidden md:block text-right">
                            <span className="text-[11px] text-zinc-500 block">Tēma</span>
                            <span className="text-xs text-zinc-300 font-medium">{topic}</span>
                        </div>
                    </div>

                    {/* Health bar */}
                    <div className="relative">
                        <div className="flex justify-between items-center mb-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                                HP
                            </span>
                            <span
                                className={`text-xs font-mono tabular-nums ${isCritical ? 'text-red-400' : isLowHealth ? 'text-amber-400' : 'text-zinc-400'
                                    }`}
                            >
                                {bossHealth} / {maxHealth}
                            </span>
                        </div>

                        <div className="h-3 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                            <motion.div
                                className={`h-full rounded-full relative ${isCritical
                                        ? 'bg-gradient-to-r from-red-700 to-red-500'
                                        : isLowHealth
                                            ? 'bg-gradient-to-r from-amber-700 to-amber-500'
                                            : 'bg-gradient-to-r from-red-800 to-red-500'
                                    }`}
                                initial={{ width: '100%' }}
                                animate={{ width: `${healthPercent}%` }}
                                transition={{ duration: 0.6, ease: 'easeOut' }}
                            >
                                {/* Shimmer effect */}
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                            </motion.div>
                        </div>

                        {/* Damage flash */}
                        {isLowHealth && (
                            <motion.div
                                className="absolute inset-0 bg-red-500/5 rounded-full"
                                animate={{ opacity: [0, 0.3, 0] }}
                                transition={{ duration: 1.5, repeat: Infinity }}
                            />
                        )}
                    </div>
                </motion.div>
            </div>

            {/* Chat area */}
            <div className="flex-1 overflow-hidden">{children}</div>
        </div>
    );
}
