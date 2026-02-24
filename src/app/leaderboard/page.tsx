'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import { getLevelForXp, LEVEL_NAMES } from '@/lib/progression/xpEngine';

interface LeaderboardEntry {
    rank: number;
    id: string;
    displayName: string;
    grade: number;
    xp: number;
    level: number;
}

export default function LeaderboardPage() {
    const { profile } = useAuth();
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [gradeFilter, setGradeFilter] = useState<number | null>(null);

    const fetchLeaderboard = useCallback(async () => {
        setLoading(true);
        const params = new URLSearchParams();
        if (gradeFilter) params.set('grade', String(gradeFilter));
        params.set('limit', '50');

        const res = await fetch(`/api/leaderboard?${params}`);
        const data = await res.json();
        setEntries(data.leaderboard || []);
        setLoading(false);
    }, [gradeFilter]);

    useEffect(() => {
        const id = requestAnimationFrame(() => fetchLeaderboard());
        return () => cancelAnimationFrame(id);
    }, [fetchLeaderboard]);

    const podium = entries.slice(0, 3);
    const rest = entries.slice(3);

    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100">
            {/* Ambient */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-amber-600/5 rounded-full blur-[150px]" />
            </div>

            <div className="relative max-w-3xl mx-auto px-4 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <Link
                        href="/"
                        className="text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
                    >
                        ← Arēna
                    </Link>
                    <h1 className="text-xl font-bold">🏆 Līderu Tabula</h1>
                    <Link
                        href="/profile"
                        className="text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
                    >
                        Profils →
                    </Link>
                </div>

                {/* Grade tabs */}
                <div className="flex gap-2 mb-6 justify-center">
                    {[
                        { label: 'Visi', value: null },
                        { label: '9. klase', value: 9 },
                        { label: '12. klase', value: 12 },
                    ].map((tab) => (
                        <button
                            key={tab.label}
                            onClick={() => setGradeFilter(tab.value)}
                            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${gradeFilter === tab.value
                                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/25'
                                : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="text-center py-20 text-zinc-500 animate-pulse">Ielādē...</div>
                ) : entries.length === 0 ? (
                    <div className="text-center py-20">
                        <span className="text-4xl block mb-4">🏜️</span>
                        <p className="text-zinc-400">Nav neviena dalībnieka</p>
                    </div>
                ) : (
                    <>
                        {/* Podium */}
                        <div className="flex items-end justify-center gap-3 mb-8 h-48">
                            {[1, 0, 2].map((idx) => {
                                const entry = podium[idx];
                                if (!entry) return <div key={idx} className="w-24" />;

                                const isMe = profile?.id === entry.id;
                                const heights = ['h-36', 'h-28', 'h-24'];
                                const medals = ['🥇', '🥈', '🥉'];
                                const glows = [
                                    'from-amber-500/20 to-amber-600/5 border-amber-500/30',
                                    'from-zinc-400/20 to-zinc-500/5 border-zinc-400/30',
                                    'from-orange-600/20 to-orange-700/5 border-orange-500/30',
                                ];

                                return (
                                    <motion.div
                                        key={entry.id}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.15 }}
                                        className={`flex flex-col items-center w-24`}
                                    >
                                        <span className="text-2xl mb-1">{medals[entry.rank - 1]}</span>
                                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center text-sm font-bold text-white mb-2">
                                            {entry.displayName.charAt(0).toUpperCase()}
                                        </div>
                                        <div
                                            className={`w-full ${heights[entry.rank - 1]} rounded-t-xl bg-gradient-to-t ${glows[entry.rank - 1]} border border-b-0 flex flex-col items-center justify-end pb-3 ${isMe ? 'ring-2 ring-indigo-500' : ''}`}
                                        >
                                            <p className="text-xs font-bold truncate px-2 w-full text-center">
                                                {entry.displayName}
                                            </p>
                                            <p className="text-xs text-amber-400 font-mono">{entry.xp} XP</p>
                                            <p className="text-[10px] text-zinc-500">Lv.{entry.level}</p>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>

                        {/* Ranked list */}
                        <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden">
                            {rest.map((entry, i) => {
                                const isMe = profile?.id === entry.id;
                                const levelInfo = getLevelForXp(entry.xp);

                                return (
                                    <motion.div
                                        key={entry.id}
                                        initial={{ opacity: 0, x: -12 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.05 * i }}
                                        className={`flex items-center gap-4 px-5 py-3.5 border-b border-zinc-800/50 last:border-0 ${isMe ? 'bg-indigo-600/10 border-l-2 border-l-indigo-500' : 'hover:bg-zinc-800/30'
                                            } transition-colors`}
                                    >
                                        {/* Rank */}
                                        <span className="w-8 text-sm font-mono text-zinc-500 text-right">
                                            #{entry.rank}
                                        </span>

                                        {/* Avatar */}
                                        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-600/80 to-purple-600/80 flex items-center justify-center text-sm font-bold text-white shrink-0">
                                            {entry.displayName.charAt(0).toUpperCase()}
                                        </div>

                                        {/* Name + level */}
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-sm font-medium truncate ${isMe ? 'text-indigo-300' : 'text-zinc-200'}`}>
                                                {entry.displayName}
                                                {isMe && <span className="text-[10px] ml-2 text-indigo-400">(TU)</span>}
                                            </p>
                                            <p className="text-[10px] text-zinc-500 truncate">
                                                {LEVEL_NAMES[entry.level - 1] || `Līmenis ${entry.level}`}
                                            </p>
                                        </div>

                                        {/* Level badge */}
                                        <div className="shrink-0 text-center">
                                            <div className="text-xs font-bold text-amber-400">Lv.{entry.level}</div>
                                            {/* Progress bar */}
                                            <div className="w-16 h-1 bg-zinc-800 rounded-full mt-1 overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full"
                                                    style={{ width: `${levelInfo.progressPercent}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* XP */}
                                        <span className="w-16 text-right text-sm font-mono text-zinc-300 tabular-nums">
                                            {entry.xp}
                                        </span>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
