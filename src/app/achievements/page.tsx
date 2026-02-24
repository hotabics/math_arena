'use client';

/**
 * Achievements — Progress Dashboard with Badges, Cosmetics, and Stats.
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { getLevelForXp } from '@/lib/progression/xpEngine';
import { BADGES, RARITY_COLORS, type BadgeRarity } from '@/lib/achievements/badges';
import { ALL_COSMETICS, type CosmeticType } from '@/lib/achievements/cosmetics';
import type { UserStats } from '@/lib/achievements/badges';

interface BadgeDisplay {
    id: string;
    name: string;
    description: string;
    icon: string;
    rarity: BadgeRarity;
    earned: boolean;
    earnedAt: string | null;
}

type Tab = 'badges' | 'cosmetics' | 'stats';

export default function AchievementsPage() {
    const { profile } = useAuth();
    const [tab, setTab] = useState<Tab>('badges');
    const [badges, setBadges] = useState<BadgeDisplay[]>([]);
    const [stats, setStats] = useState<UserStats | null>(null);
    const [unlockedCosmeticIds, setUnlockedCosmeticIds] = useState<string[]>([]);
    const [equipped, setEquipped] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState(true);
    const [newBadges, setNewBadges] = useState<string[]>([]);
    const [selectedBadge, setSelectedBadge] = useState<BadgeDisplay | null>(null);

    const fetchData = useCallback(async () => {
        if (!profile) return;
        setLoading(true);

        try {
            // Fetch achievements data
            const res = await fetch(`/api/achievements?userId=${profile.id}`);
            const data = await res.json();

            setBadges(data.badges || []);
            setStats(data.stats || null);
            setUnlockedCosmeticIds((data.cosmetics?.unlocked || []).map((c: { id: string }) => c.id));
            setEquipped(data.cosmetics?.equipped || {});

            // Check for new badges
            const checkRes = await fetch('/api/achievements', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: profile.id }),
            });
            const checkData = await checkRes.json();

            if (checkData.newBadges?.length > 0) {
                setNewBadges(checkData.newBadges.map((b: { id: string }) => b.id));
                // Refresh badges
                const res2 = await fetch(`/api/achievements?userId=${profile.id}`);
                const data2 = await res2.json();
                setBadges(data2.badges || []);
            }
        } catch (err) {
            console.error('Failed to fetch achievements:', err);
        }

        setLoading(false);
    }, [profile]);

    useEffect(() => {
        if (profile) {
            const id = requestAnimationFrame(() => fetchData());
            return () => cancelAnimationFrame(id);
        }
    }, [profile, fetchData]);

    const handleEquip = async (cosmeticId: string) => {
        if (!profile) return;
        const isCurrentlyEquipped = equipped[cosmeticId] ?? false;

        await fetch('/api/achievements', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: profile.id,
                cosmeticId,
                equip: !isCurrentlyEquipped,
            }),
        });

        // Optimistic update — unequip same type, then toggle
        const cosmetic = ALL_COSMETICS.find((c) => c.id === cosmeticId);
        if (cosmetic) {
            const newEquipped = { ...equipped };
            ALL_COSMETICS
                .filter((c) => c.type === cosmetic.type)
                .forEach((c) => { newEquipped[c.id] = false; });
            newEquipped[cosmeticId] = !isCurrentlyEquipped;
            setEquipped(newEquipped);
        }
    };

    const earnedCount = badges.filter((b) => b.earned).length;
    const totalCount = BADGES.length;
    const lvl = profile ? getLevelForXp(profile.xp) : null;

    if (!profile) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-zinc-950">
                <div className="animate-pulse text-zinc-500">Ielādē...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100">
            {/* Ambient */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-0 right-1/3 w-[600px] h-[400px] bg-amber-600/4 rounded-full blur-[140px]" />
                <div className="absolute bottom-0 left-1/3 w-[500px] h-[300px] bg-indigo-600/4 rounded-full blur-[120px]" />
            </div>

            <div className="relative max-w-5xl mx-auto px-4 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200 transition-colors">
                        ← Arēna
                    </Link>
                    <h1 className="text-xl font-bold">🏅 Sasniegumi</h1>
                    <div className="w-16" />
                </div>

                {/* Overview strip */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                    <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-4 text-center">
                        <p className="text-2xl font-black text-amber-400 font-mono">{earnedCount}/{totalCount}</p>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mt-1">Nozīmītes</p>
                    </div>
                    <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-4 text-center">
                        <p className="text-2xl font-black text-indigo-400 font-mono">Lv.{lvl?.level ?? 1}</p>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mt-1">Līmenis</p>
                    </div>
                    <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-4 text-center">
                        <p className="text-2xl font-black text-emerald-400 font-mono">{profile.xp}</p>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mt-1">Kopā XP</p>
                    </div>
                </div>

                {/* Tab bar */}
                <div className="flex gap-1 bg-zinc-900/40 p-1 rounded-xl mb-6">
                    {([
                        { key: 'badges', label: '🏅 Nozīmītes', count: `${earnedCount}/${totalCount}` },
                        { key: 'cosmetics', label: '🎨 Kosmētika', count: `${unlockedCosmeticIds.length}` },
                        { key: 'stats', label: '📊 Statistika' },
                    ] as { key: Tab; label: string; count?: string }[]).map((t) => (
                        <button
                            key={t.key}
                            onClick={() => setTab(t.key)}
                            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === t.key
                                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                                : 'text-zinc-500 hover:text-zinc-300'
                                }`}
                        >
                            {t.label}
                            {t.count && (
                                <span className="ml-1.5 text-[10px] opacity-60">{t.count}</span>
                            )}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-pulse text-zinc-500">Ielādē sasniegumu datus...</div>
                    </div>
                ) : (
                    <>
                        {/* ─── BADGES TAB ─── */}
                        {tab === 'badges' && (
                            <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-6"
                            >
                                {/* By rarity */}
                                {(['legendary', 'epic', 'rare', 'common'] as BadgeRarity[]).map((rarity) => {
                                    const group = badges.filter((b) => b.rarity === rarity);
                                    if (group.length === 0) return null;
                                    const colors = RARITY_COLORS[rarity];

                                    return (
                                        <div key={rarity}>
                                            <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ${colors.text}`}>
                                                {rarity === 'common' && '⬜ Pamata'}
                                                {rarity === 'rare' && '🔵 Retas'}
                                                {rarity === 'epic' && '🟣 Episkās'}
                                                {rarity === 'legendary' && '🟡 Leģendāras'}
                                            </h3>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                                                {group.map((badge) => {
                                                    const isNew = newBadges.includes(badge.id);
                                                    return (
                                                        <motion.button
                                                            key={badge.id}
                                                            onClick={() => setSelectedBadge(badge)}
                                                            whileHover={{ scale: 1.03 }}
                                                            whileTap={{ scale: 0.97 }}
                                                            className={`relative p-4 rounded-2xl border text-center transition-all ${badge.earned
                                                                ? `${colors.bg} ${colors.border} shadow-lg ${colors.glow}`
                                                                : 'bg-zinc-900/30 border-zinc-800/40 opacity-50 grayscale'
                                                                }`}
                                                        >
                                                            {isNew && (
                                                                <motion.div
                                                                    initial={{ scale: 0 }}
                                                                    animate={{ scale: 1 }}
                                                                    className="absolute -top-1 -right-1 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center text-[8px] font-bold text-black"
                                                                >
                                                                    ✨
                                                                </motion.div>
                                                            )}
                                                            <span className={`text-3xl block mb-2 ${badge.earned ? '' : 'opacity-40'}`}>
                                                                {badge.earned ? badge.icon : '🔒'}
                                                            </span>
                                                            <p className={`text-xs font-bold ${badge.earned ? 'text-zinc-200' : 'text-zinc-600'}`}>
                                                                {badge.name}
                                                            </p>
                                                        </motion.button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </motion.div>
                        )}

                        {/* ─── COSMETICS TAB ─── */}
                        {tab === 'cosmetics' && (
                            <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-6"
                            >
                                {(['theme', 'card_art', 'avatar'] as CosmeticType[]).map((type) => {
                                    const items = ALL_COSMETICS.filter((c) => c.type === type);
                                    const title = type === 'theme' ? '🌙 Čata Tēmas'
                                        : type === 'card_art' ? '🃏 Karšu Stils'
                                            : '👤 Avatārs';

                                    return (
                                        <div key={type}>
                                            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
                                                {title}
                                            </h3>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                                {items.map((cosmetic) => {
                                                    const unlocked = unlockedCosmeticIds.includes(cosmetic.id);
                                                    const isEquipped = equipped[cosmetic.id] ?? false;

                                                    return (
                                                        <button
                                                            key={cosmetic.id}
                                                            onClick={() => unlocked && handleEquip(cosmetic.id)}
                                                            disabled={!unlocked}
                                                            className={`relative p-4 rounded-2xl border text-left transition-all ${isEquipped
                                                                ? 'bg-indigo-600/15 border-indigo-500/40 ring-2 ring-indigo-500/20'
                                                                : unlocked
                                                                    ? 'bg-zinc-900/40 border-zinc-800/50 hover:border-zinc-700/50'
                                                                    : 'bg-zinc-900/20 border-zinc-800/30 opacity-40 cursor-not-allowed'
                                                                }`}
                                                        >
                                                            {isEquipped && (
                                                                <div className="absolute top-2 right-2 w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center text-[10px] text-white font-bold">
                                                                    ✓
                                                                </div>
                                                            )}

                                                            <span className="text-2xl block mb-2">{cosmetic.icon}</span>
                                                            <p className="text-sm font-bold text-zinc-200">{cosmetic.name}</p>
                                                            <p className="text-[10px] text-zinc-500 mt-0.5">{cosmetic.description}</p>

                                                            {/* Preview swatch */}
                                                            {type === 'avatar' && cosmetic.preview.gradient && (
                                                                <div
                                                                    className={`mt-2 w-8 h-8 rounded-lg bg-gradient-to-br ${cosmetic.preview.gradient}`}
                                                                />
                                                            )}
                                                            {type === 'theme' && cosmetic.preview.accent && (
                                                                <div
                                                                    className="mt-2 w-full h-2 rounded-full"
                                                                    style={{ backgroundColor: cosmetic.preview.accent }}
                                                                />
                                                            )}

                                                            {!unlocked && (
                                                                <p className="text-[9px] text-zinc-600 mt-2">🔒 Atvienojams</p>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </motion.div>
                        )}

                        {/* ─── STATS TAB ─── */}
                        {tab === 'stats' && stats && (
                            <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-4"
                            >
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    {[
                                        { label: 'Boss Uzvarēti', value: stats.bossesDefeated, icon: '👹' },
                                        { label: 'Labākā Sērija', value: stats.bestStreak, icon: '🔥' },
                                        { label: 'Pašreizējā Sērija', value: stats.currentStreak, icon: '⚡' },
                                        { label: 'Co-op Uzvaras', value: stats.coopWins, icon: '🤝' },
                                        { label: 'Kombo Aktivizēti', value: stats.combosTriggered, icon: '💥' },
                                        { label: 'Dienas Izaicinājumi', value: stats.dailyChallengesCompleted, icon: '📅' },
                                        { label: 'Kopā Sesijas', value: stats.totalSessions, icon: '💬' },
                                        { label: 'Pabeigtas Sesijas', value: stats.completedSessions, icon: '✅' },
                                        { label: 'Apgūtas Prasmes', value: stats.masteredSkills.length, icon: '🧠' },
                                    ].map((stat) => (
                                        <div
                                            key={stat.label}
                                            className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-4"
                                        >
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-lg">{stat.icon}</span>
                                                <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">
                                                    {stat.label}
                                                </span>
                                            </div>
                                            <p className="text-2xl font-black text-zinc-100 font-mono">{stat.value}</p>
                                        </div>
                                    ))}
                                </div>

                                {/* Mastered domains */}
                                <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-5">
                                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
                                        🎓 Apgūtie Domēni
                                    </h3>
                                    {stats.masteredDomains.length > 0 ? (
                                        <div className="flex flex-wrap gap-2">
                                            {stats.masteredDomains.map((domain) => (
                                                <span
                                                    key={domain}
                                                    className="px-3 py-1.5 bg-emerald-900/30 border border-emerald-700/30 text-emerald-300 text-xs font-bold rounded-xl"
                                                >
                                                    ✅ {domain}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-sm text-zinc-600">
                                            Vēl nav pilnīgi apgūtu domēnu. Turpini mācīties! 📚
                                        </p>
                                    )}
                                </div>

                                {/* Level progress */}
                                {lvl && (
                                    <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-5">
                                        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
                                            📈 Līmeņa Progress
                                        </h3>
                                        <div className="flex items-center gap-4">
                                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-2xl font-black text-black">
                                                {lvl.level}
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-sm font-bold text-zinc-200 mb-1">{lvl.levelName}</p>
                                                <div className="w-full h-3 bg-zinc-800 rounded-full overflow-hidden">
                                                    <motion.div
                                                        className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full"
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${lvl.progressPercent}%` }}
                                                        transition={{ duration: 0.8 }}
                                                    />
                                                </div>
                                                <p className="text-[10px] text-zinc-500 mt-1 font-mono">
                                                    {profile.xp - lvl.currentLevelXp} / {lvl.nextLevelXp - lvl.currentLevelXp} XP līdz nākamajam līmenim
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        )}
                    </>
                )}

                {/* Badge detail modal */}
                <AnimatePresence>
                    {selectedBadge && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                            onClick={() => setSelectedBadge(null)}
                        >
                            <motion.div
                                initial={{ scale: 0.9, y: 20 }}
                                animate={{ scale: 1, y: 0 }}
                                exit={{ scale: 0.9, y: 20 }}
                                onClick={(e) => e.stopPropagation()}
                                className={`bg-zinc-900/95 border rounded-3xl p-8 max-w-sm w-full mx-4 text-center shadow-2xl ${RARITY_COLORS[selectedBadge.rarity].border
                                    } ${RARITY_COLORS[selectedBadge.rarity].glow}`}
                            >
                                <span className={`text-6xl block mb-3 ${selectedBadge.earned ? '' : 'grayscale opacity-50'}`}>
                                    {selectedBadge.earned ? selectedBadge.icon : '🔒'}
                                </span>
                                <h3 className={`text-lg font-black mb-1 ${selectedBadge.earned ? 'text-zinc-100' : 'text-zinc-500'
                                    }`}>
                                    {selectedBadge.name}
                                </h3>
                                <p className={`text-xs uppercase tracking-wider font-bold mb-3 ${RARITY_COLORS[selectedBadge.rarity].text
                                    }`}>
                                    {selectedBadge.rarity === 'common' && 'Pamata'}
                                    {selectedBadge.rarity === 'rare' && 'Reta'}
                                    {selectedBadge.rarity === 'epic' && 'Episka'}
                                    {selectedBadge.rarity === 'legendary' && 'Leģendāra'}
                                </p>
                                <p className="text-sm text-zinc-400 mb-4">{selectedBadge.description}</p>

                                {selectedBadge.earned && selectedBadge.earnedAt && (
                                    <p className="text-[10px] text-zinc-600">
                                        Iegūta: {new Date(selectedBadge.earnedAt).toLocaleDateString('lv-LV')}
                                    </p>
                                )}
                                {!selectedBadge.earned && (
                                    <p className="text-[10px] text-zinc-600">
                                        🔒 Vēl nav iegūta
                                    </p>
                                )}

                                <button
                                    onClick={() => setSelectedBadge(null)}
                                    className="mt-5 px-5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm rounded-xl transition-colors"
                                >
                                    Aizvērt
                                </button>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
