'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { getLevelForXp, LEVEL_NAMES } from '@/lib/progression/xpEngine';
import { BADGES } from '@/lib/achievements/badges';
import Link from 'next/link';

interface ChatSession {
    id: string;
    title: string;
    status: string;
    score: number;
    agent_type: string;
    created_at: string;
    updated_at: string;
}

interface Stats {
    totalSessions: number;
    completedSessions: number;
    averageScore: number;
    totalXp: number;
}

function BadgeStrip({ userId }: { userId: string }) {
    const [earnedIds, setEarnedIds] = useState<string[]>([]);
    const supabase = createClient();

    useEffect(() => {
        const fetchBadges = async () => {
            const { data } = await supabase
                .from('achievements')
                .select('badge_id')
                .eq('user_id', userId)
                .order('earned_at', { ascending: false })
                .limit(5);
            setEarnedIds((data || []).map((d) => d.badge_id));
        };
        const id = requestAnimationFrame(() => fetchBadges());
        return () => cancelAnimationFrame(id);
    }, [userId, supabase]);

    const badges = earnedIds
        .map((id) => BADGES.find((b) => b.id === id))
        .filter(Boolean);

    if (badges.length === 0) return null;

    return (
        <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl px-6 py-4">
            <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">🏅 Nozīmītes</h3>
                <Link href="/achievements" className="text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors">
                    Visas →
                </Link>
            </div>
            <div className="flex gap-2">
                {badges.map((b) => (
                    <span key={b!.id} className="text-2xl" title={b!.name}>
                        {b!.icon}
                    </span>
                ))}
            </div>
        </div>
    );
}

export default function ProfilePage() {
    const { user, profile, signOut, refreshProfile } = useAuth();
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [stats, setStats] = useState<Stats>({
        totalSessions: 0,
        completedSessions: 0,
        averageScore: 0,
        totalXp: 0,
    });
    const [editingName, setEditingName] = useState(false);
    const [newName, setNewName] = useState('');
    const [saving, setSaving] = useState(false);
    const [loadingSessions, setLoadingSessions] = useState(true);

    const supabase = createClient();

    const fetchSessions = useCallback(async () => {
        if (!profile) return;

        setLoadingSessions(true);
        const { data } = await supabase
            .from('chat_sessions')
            .select('*')
            .eq('user_id', profile.id)
            .order('created_at', { ascending: false })
            .limit(20);

        if (data) {
            setSessions(data);

            const completed = data.filter((s) => s.status === 'completed');
            const totalScore = data.reduce((sum, s) => sum + (s.score || 0), 0);

            setStats({
                totalSessions: data.length,
                completedSessions: completed.length,
                averageScore: data.length > 0 ? Math.round(totalScore / data.length) : 0,
                totalXp: profile.xp,
            });
        }

        setLoadingSessions(false);
    }, [profile, supabase]);

    useEffect(() => {
        if (profile) {
            // Deferred to avoid synchronous setState in effect body
            const id = requestAnimationFrame(() => fetchSessions());
            return () => cancelAnimationFrame(id);
        }
    }, [profile, fetchSessions]);

    const handleUpdateName = async () => {
        if (!profile || !newName.trim()) return;

        setSaving(true);
        await supabase
            .from('users')
            .update({ display_name: newName.trim(), updated_at: new Date().toISOString() })
            .eq('id', profile.id);

        await refreshProfile();
        setEditingName(false);
        setSaving(false);
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('lv-LV', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const statusLabels: Record<string, { text: string; color: string }> = {
        active: { text: 'Aktīva', color: 'text-amber-400 bg-amber-400/10 border-amber-400/20' },
        completed: { text: 'Pabeigta', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' },
        abandoned: { text: 'Pamesta', color: 'text-zinc-400 bg-zinc-400/10 border-zinc-400/20' },
    };

    const agentIcons: Record<string, string> = {
        socrates: '🏛️',
        sophist: '🎭',
        plato: '📐',
    };

    if (!profile) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-zinc-950">
                <div className="animate-pulse text-zinc-500">Ielādē profilu...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-zinc-950 overflow-y-auto">
            {/* Ambient glow */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 right-1/4 w-[500px] h-[500px] bg-indigo-600/6 rounded-full blur-[120px]" />
                <div className="absolute bottom-1/4 left-1/4 w-[400px] h-[400px] bg-purple-600/4 rounded-full blur-[100px]" />
            </div>

            <div className="relative max-w-4xl mx-auto px-4 py-8 space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <Link
                        href="/"
                        className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
                    >
                        <span>←</span>
                        <span>Atpakaļ uz arēnu</span>
                    </Link>
                    <button
                        onClick={signOut}
                        className="px-4 py-2 text-sm text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/15 border border-red-500/20 rounded-xl transition-all"
                    >
                        Iziet
                    </button>
                </div>

                {/* Profile Card */}
                <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-6 md:p-8">
                    <div className="flex flex-col md:flex-row md:items-center gap-6">
                        {/* Avatar */}
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center text-3xl font-bold text-white shadow-lg shadow-indigo-600/20 shrink-0">
                            {profile.display_name.charAt(0).toUpperCase()}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-1">
                                {editingName ? (
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={newName}
                                            onChange={(e) => setNewName(e.target.value)}
                                            className="px-3 py-1.5 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                                            autoFocus
                                        />
                                        <button
                                            onClick={handleUpdateName}
                                            disabled={saving}
                                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm rounded-lg transition-colors"
                                        >
                                            {saving ? '...' : '✓'}
                                        </button>
                                        <button
                                            onClick={() => setEditingName(false)}
                                            className="px-3 py-1.5 text-zinc-400 hover:text-zinc-300 text-sm"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <h1 className="text-2xl font-bold text-zinc-100 truncate">
                                            {profile.display_name}
                                        </h1>
                                        <button
                                            onClick={() => {
                                                setNewName(profile.display_name);
                                                setEditingName(true);
                                            }}
                                            className="text-zinc-500 hover:text-zinc-300 transition-colors text-sm"
                                        >
                                            ✏️
                                        </button>
                                    </>
                                )}
                            </div>
                            <p className="text-zinc-500 text-sm">
                                {user?.email} · {profile.grade}. klase
                            </p>
                            <p className="text-zinc-600 text-xs mt-1">
                                Pievienojies: {formatDate(profile.created_at)}
                            </p>
                        </div>

                        {/* XP + Level with progress */}
                        <div className="shrink-0 min-w-[140px]">
                            {(() => {
                                const lvl = getLevelForXp(profile.xp);
                                return (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-2 justify-end">
                                            <span className="text-xs text-zinc-500 uppercase tracking-wider font-bold">Lv. {lvl.level}</span>
                                            <span className="text-lg font-bold text-amber-400 font-mono">{profile.xp}</span>
                                            <span className="text-[10px] text-zinc-500 uppercase font-semibold">XP</span>
                                        </div>
                                        <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full transition-all duration-700"
                                                style={{ width: `${lvl.progressPercent}%` }}
                                            />
                                        </div>
                                        <p className="text-[10px] text-zinc-500 text-right truncate" title={LEVEL_NAMES[lvl.level - 1]}>
                                            {LEVEL_NAMES[lvl.level - 1] || `Līmenis ${lvl.level}`}
                                        </p>
                                        <p className="text-[10px] text-zinc-600 text-right font-mono">
                                            {profile.xp - lvl.currentLevelXp} / {lvl.nextLevelXp - lvl.currentLevelXp} XP
                                        </p>
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                        { label: 'Sesijas', value: stats.totalSessions, icon: '💬' },
                        { label: 'Pabeigtas', value: stats.completedSessions, icon: '✅' },
                        { label: 'Vid. punkti', value: stats.averageScore, icon: '📊' },
                        { label: 'Kopā XP', value: stats.totalXp, icon: '⚡' },
                    ].map((stat) => (
                        <div
                            key={stat.label}
                            className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-xl p-4 text-center"
                        >
                            <span className="text-lg">{stat.icon}</span>
                            <div className="text-xl font-bold text-zinc-100 font-mono mt-1">
                                {stat.value}
                            </div>
                            <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">
                                {stat.label}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Earned Badges Mini-Strip */}
                <BadgeStrip userId={profile.id} />

                {/* Session History */}
                <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-zinc-800/50">
                        <h2 className="text-sm font-bold text-zinc-300 uppercase tracking-wider">
                            Sesiju vēsture
                        </h2>
                    </div>

                    {loadingSessions ? (
                        <div className="p-8 text-center text-zinc-500 animate-pulse">
                            Ielādē sesijas...
                        </div>
                    ) : sessions.length === 0 ? (
                        <div className="p-8 text-center">
                            <span className="text-3xl mb-3 block">⚔️</span>
                            <p className="text-zinc-400 text-sm">Nav nevienas sesijas</p>
                            <p className="text-zinc-600 text-xs mt-1">
                                Sāc savu pirmo cīņu arēnā!
                            </p>
                            <Link
                                href="/"
                                className="inline-block mt-4 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-colors"
                            >
                                Uz arēnu
                            </Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-zinc-800/50">
                            {sessions.map((session) => {
                                const status = statusLabels[session.status] || statusLabels.active;
                                return (
                                    <div
                                        key={session.id}
                                        className="px-6 py-4 flex items-center gap-4 hover:bg-zinc-800/20 transition-colors"
                                    >
                                        <span className="text-lg shrink-0">
                                            {agentIcons[session.agent_type] || '🏛️'}
                                        </span>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-zinc-200 truncate">
                                                {session.title}
                                            </p>
                                            <p className="text-xs text-zinc-500 mt-0.5">
                                                {formatDate(session.created_at)}
                                            </p>
                                        </div>
                                        <span
                                            className={`text-[10px] uppercase tracking-wider font-bold px-2.5 py-1 rounded-lg border ${status.color}`}
                                        >
                                            {status.text}
                                        </span>
                                        <span className="text-sm font-mono text-zinc-400 tabular-nums w-12 text-right">
                                            {session.score}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
