'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import { useCoopRoom } from '@/lib/coop/useCoopRoom';
import { TEAM_COMBOS } from '@/lib/coop/teamCards';
import { STRATAGEM_DECK } from '@/lib/stratagems/cards';
import type { CoopBossProblem } from '@/lib/coop/coopEngine';
import Whiteboard from '@/components/Whiteboard';
import MathRenderer from '@/components/MathRenderer';

type View = 'lobby' | 'waiting' | 'active';

interface XpResult {
    xpGained: number;
    coopBonus: boolean;
    newXp: number;
    newLevel: number;
    leveledUp: boolean;
    levelName: string;
}

export default function CoopPage() {
    const { profile } = useAuth();
    const [view, setView] = useState<View>('lobby');
    const [roomId, setRoomId] = useState<string | null>(null);
    const [roomCode, setRoomCode] = useState('');
    const [joinCode, setJoinCode] = useState('');
    const [error, setError] = useState('');
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [bossProblem, setBossProblem] = useState<CoopBossProblem | null>(null);
    const [revealedHints, setRevealedHints] = useState(0);
    const [pendingCard, setPendingCard] = useState<string | null>(null);
    const [showVictory, setShowVictory] = useState(false);
    const [victoryXp, setVictoryXp] = useState<XpResult | null>(null);
    const [comboCount, setComboCount] = useState(0);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const coop = useCoopRoom(
        roomId,
        profile?.id ?? null,
        profile?.display_name ?? 'Spēlētājs'
    );

    // Auto-scroll messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [coop.room?.messages]);

    // When room becomes active (guest joined), switch view
    useEffect(() => {
        if (coop.room?.status === 'active' && view === 'waiting') {
            setView('active');
        }
    }, [coop.room?.status, view]);

    // Detect victory
    useEffect(() => {
        if (coop.room?.status === 'completed' && !showVictory) {
            setShowVictory(true);
        }
    }, [coop.room?.status, showVictory]);

    // Track combo count
    useEffect(() => {
        if (coop.activeCombo) {
            setComboCount((c) => c + 1);
        }
    }, [coop.activeCombo]);

    // Track pending card visual
    useEffect(() => {
        if (!coop.room) return;
        const isHost = coop.room.hostId === profile?.id;
        const myCard = isHost ? coop.room.hostCard : coop.room.guestCard;
        setPendingCard(myCard);
    }, [coop.room, profile?.id]);

    // Create room
    const handleCreate = useCallback(async () => {
        if (!profile) return;
        setError('');

        const createRes = await fetch('/api/coop', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hostId: profile.id }),
        });

        const data = await createRes.json();
        if (data.error) {
            setError(data.error);
            return;
        }

        setRoomId(data.roomId);
        setRoomCode(data.roomCode);
        setBossProblem(data.bossProblem);
        setView('waiting');
    }, [profile]);

    // Join room
    const handleJoin = useCallback(async () => {
        if (!profile || !joinCode.trim()) return;
        setError('');

        const res = await fetch('/api/coop', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ guestId: profile.id, roomCode: joinCode.toUpperCase() }),
        });

        const data = await res.json();
        if (data.error) {
            setError(data.error);
            return;
        }

        setRoomId(data.room.id);
        setRoomCode(data.room.roomCode);
        setBossProblem(data.bossProblem);
        setView('active');
    }, [profile, joinCode]);

    // Send message
    const handleSend = useCallback(async () => {
        if (!input.trim() || !coop.room || !profile || isLoading) return;

        const userMsg = {
            role: 'user' as const,
            content: input.trim(),
            userId: profile.id,
            displayName: profile.display_name,
            timestamp: Date.now(),
        };

        await coop.sendMessage(userMsg);
        setInput('');
        setIsLoading(true);
        coop.setTyping(false);

        try {
            const res = await fetch('/api/coop/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: userMsg.content,
                    messages: coop.room.messages,
                    agentType: 'socrates',
                    hostCard: coop.room.hostCard,
                    guestCard: coop.room.guestCard,
                    userId: profile.id,
                    hostId: coop.room.hostId,
                    guestId: coop.room.guestId,
                    bossHealth: coop.room.bossHealth,
                    bossLevelId: coop.room.bossLevelId,
                }),
            });

            const data = await res.json();

            const agentMsg = {
                role: data.agentType as 'socrates' | 'sophist',
                content: data.message,
                timestamp: Date.now(),
            };

            await coop.sendMessage(agentMsg);

            if (data.bossHealthDamage) {
                await coop.updateBossHealth(coop.room.bossHealth - data.bossHealthDamage);
            }

            // Reset cards after AI responds
            if (coop.room.hostCard || coop.room.guestCard) {
                await coop.resetCards();
            }

            // Track XP for victory
            if (data.xp) {
                setVictoryXp(data.xp as XpResult);
            }

            // Combo notification in chat
            if (data.combo) {
                await coop.sendMessage({
                    role: 'system',
                    content: `⚡ KOMBO: ${data.combo.name}! (${data.combo.damageMultiplier}× kaitējums)`,
                    timestamp: Date.now(),
                });
            }
        } catch {
            await coop.sendMessage({
                role: 'system',
                content: '⚠️ Kļūda savienojumā',
                timestamp: Date.now(),
            });
        } finally {
            setIsLoading(false);
        }
    }, [input, coop, profile, isLoading]);

    // Play card
    const handlePlayCard = useCallback(async (effect: string) => {
        if (!profile || !coop.room) return;
        await coop.playCard(profile.id, effect);
    }, [profile, coop]);

    // Leave room
    const handleLeave = useCallback(async () => {
        if (!profile || !roomId) return;
        await fetch('/api/coop', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: profile.id, roomId }),
        });
        setView('lobby');
        setRoomId(null);
        setRoomCode('');
        setBossProblem(null);
        setShowVictory(false);
        setVictoryXp(null);
        setComboCount(0);
        setRevealedHints(0);
        setPendingCard(null);
    }, [profile, roomId]);

    const partner = coop.presence.find((p) => p.userId !== profile?.id);
    const isHost = coop.room?.hostId === profile?.id;
    const partnerCard = isHost ? coop.room?.guestCard : coop.room?.hostCard;

    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100">
            {/* Ambient */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-0 left-1/4 w-[600px] h-[400px] bg-indigo-600/5 rounded-full blur-[140px]" />
                <div className="absolute bottom-0 right-1/4 w-[500px] h-[300px] bg-purple-600/5 rounded-full blur-[120px]" />
            </div>

            <div className="relative max-w-5xl mx-auto px-4 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200 transition-colors">
                        ← Arēna
                    </Link>
                    <h1 className="text-xl font-bold">🤝 Co-op Režīms</h1>
                    <div className="w-16" />
                </div>

                {/* ─── LOBBY ─── */}
                {view === 'lobby' && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-6"
                    >
                        {/* Create */}
                        <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-6">
                            <h2 className="text-lg font-bold mb-2">🏠 Izveidot istabu</h2>
                            <p className="text-sm text-zinc-400 mb-4">
                                Izveido jaunu co-op istabu un uzaicini draugu ar kodu. Boss tiks izvēlēts automātiski.
                            </p>
                            <button
                                onClick={handleCreate}
                                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors shadow-lg shadow-indigo-600/20"
                            >
                                Izveidot istabu ⚔️
                            </button>
                        </div>

                        {/* Join */}
                        <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-6">
                            <h2 className="text-lg font-bold mb-2">🚪 Pievienoties istabai</h2>
                            <p className="text-sm text-zinc-400 mb-4">
                                Ievadi 6 burtu istabas kodu, lai pievienotos.
                            </p>
                            <div className="flex gap-3">
                                <input
                                    type="text"
                                    value={joinCode}
                                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                                    maxLength={6}
                                    placeholder="ABCDEF"
                                    className="flex-1 px-4 py-3 bg-zinc-800/50 border border-zinc-700/50 rounded-xl text-center font-mono text-lg tracking-[0.3em] placeholder-zinc-600 focus:outline-none focus:border-indigo-500 uppercase"
                                />
                                <button
                                    onClick={handleJoin}
                                    disabled={joinCode.length !== 6}
                                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white font-bold rounded-xl transition-colors"
                                >
                                    Pievienoties
                                </button>
                            </div>
                        </div>

                        {/* Team combos info */}
                        <div className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-6">
                            <h3 className="text-sm font-bold text-zinc-300 mb-3">⚡ Komandu Kombo</h3>
                            <div className="space-y-2">
                                {TEAM_COMBOS.map((combo) => (
                                    <div key={combo.id} className="flex items-center gap-3 text-sm">
                                        <span className="text-lg">{combo.icon}</span>
                                        <div>
                                            <span className="text-zinc-200 font-medium">{combo.name}</span>
                                            <span className="text-zinc-500 ml-2">{combo.description}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {error && (
                            <p className="text-sm text-red-400 text-center">{error}</p>
                        )}
                    </motion.div>
                )}

                {/* ─── WAITING ─── */}
                {view === 'waiting' && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-col items-center justify-center py-16"
                    >
                        <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-8 text-center max-w-sm w-full">
                            <div className="animate-pulse text-4xl mb-4">⏳</div>
                            <h2 className="text-lg font-bold mb-2">Gaida partneri...</h2>
                            <p className="text-sm text-zinc-400 mb-6">Dalies ar šo kodu:</p>

                            <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl px-6 py-4 mb-6">
                                <span className="text-3xl font-mono font-bold tracking-[0.4em] text-indigo-400">
                                    {roomCode}
                                </span>
                            </div>

                            <button
                                onClick={() => navigator.clipboard.writeText(roomCode)}
                                className="text-sm text-zinc-400 hover:text-zinc-200 transition-colors mb-4"
                            >
                                📋 Kopēt kodu
                            </button>

                            {/* Preview the boss problem */}
                            {bossProblem && (
                                <div className="mt-6 text-left bg-zinc-800/30 border border-zinc-700/30 rounded-xl p-4">
                                    <p className="text-[10px] text-zinc-500 mb-1">Boss:</p>
                                    <p className="text-sm font-bold text-zinc-200">{bossProblem.bossName}</p>
                                    <p className="text-xs text-zinc-400 mt-1">{bossProblem.title}</p>
                                    <div className="flex items-center gap-2 mt-2">
                                        <span className="text-[10px] px-2 py-0.5 bg-zinc-700 rounded-full text-zinc-300">
                                            Grūtība: {'⭐'.repeat(bossProblem.difficulty)}
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 bg-zinc-700 rounded-full text-zinc-300">
                                            ×1.5 HP
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div className="mt-6">
                                <button
                                    onClick={handleLeave}
                                    className="text-sm text-zinc-500 hover:text-red-400 transition-colors"
                                >
                                    Atcelt
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* ─── ACTIVE ROOM ─── */}
                {view === 'active' && coop.room && (
                    <div className="space-y-4">
                        {/* Boss problem panel */}
                        {bossProblem && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="bg-gradient-to-r from-red-950/40 to-zinc-900/60 backdrop-blur-xl border border-red-900/30 rounded-2xl p-4"
                            >
                                <div className="flex items-start gap-3">
                                    <span className="text-2xl mt-0.5">📜</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-sm font-bold text-red-300">{bossProblem.bossName}</span>
                                            <span className="text-[10px] px-2 py-0.5 bg-red-900/40 border border-red-800/30 rounded-full text-red-300">
                                                {'⭐'.repeat(bossProblem.difficulty)}
                                            </span>
                                            <span className="text-[10px] px-2 py-0.5 bg-indigo-900/40 border border-indigo-800/30 rounded-full text-indigo-300">
                                                {bossProblem.topic}
                                            </span>
                                        </div>
                                        <div className="text-sm text-zinc-200">
                                            <MathRenderer content={bossProblem.problemText} />
                                        </div>

                                        {/* Progressive hints */}
                                        {bossProblem.hints.length > 0 && (
                                            <div className="mt-3">
                                                {bossProblem.hints.slice(0, revealedHints).map((hint, i) => (
                                                    <motion.div
                                                        key={i}
                                                        initial={{ opacity: 0, height: 0 }}
                                                        animate={{ opacity: 1, height: 'auto' }}
                                                        className="text-xs text-amber-300/80 bg-amber-900/20 border border-amber-800/20 rounded-lg px-3 py-2 mt-1"
                                                    >
                                                        💡 <MathRenderer content={hint} />
                                                    </motion.div>
                                                ))}
                                                {revealedHints < bossProblem.hints.length && (
                                                    <button
                                                        onClick={() => setRevealedHints((h) => h + 1)}
                                                        className="text-[10px] text-amber-500 hover:text-amber-400 mt-1 transition-colors"
                                                    >
                                                        Atklāt mājienu ({revealedHints}/{bossProblem.hints.length})
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Boss health bar */}
                        <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">👹</span>
                                    <span className="text-sm font-bold text-zinc-200">
                                        {bossProblem?.bossName ?? 'Sofists Duo'}
                                    </span>
                                    <span className="text-[10px] text-zinc-500 px-2 py-0.5 bg-zinc-800 rounded-full">
                                        CO-OP ×1.5
                                    </span>
                                </div>
                                <span className="text-sm font-mono text-zinc-400">
                                    {coop.room.bossHealth}/{coop.room.bossMaxHealth}
                                </span>
                            </div>
                            <div className="w-full h-3 bg-zinc-800 rounded-full overflow-hidden">
                                <motion.div
                                    className="h-full bg-gradient-to-r from-red-600 to-red-400 rounded-full"
                                    animate={{ width: `${(coop.room.bossHealth / coop.room.bossMaxHealth) * 100}%` }}
                                    transition={{ duration: 0.5 }}
                                />
                            </div>
                        </div>

                        {/* Combo activation banner */}
                        <AnimatePresence>
                            {coop.activeCombo && (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.9, y: -10 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.9, y: -10 }}
                                    className="bg-gradient-to-r from-amber-900/60 to-orange-900/60 backdrop-blur-xl border border-amber-600/40 rounded-2xl p-4 text-center shadow-lg shadow-amber-600/10"
                                >
                                    <div className="text-3xl mb-1">{coop.activeCombo.icon}</div>
                                    <div className="text-lg font-black text-amber-300">
                                        ⚡ {coop.activeCombo.name}!
                                    </div>
                                    <div className="text-xs text-amber-200/70 mt-1">
                                        {coop.activeCombo.description}
                                        {coop.activeCombo.damageMultiplier > 1 && (
                                            <span className="ml-2 font-bold text-amber-400">
                                                ({coop.activeCombo.damageMultiplier}× kaitējums!)
                                            </span>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Presence + partner info */}
                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse" />
                                <span className="text-xs text-zinc-400">
                                    {profile?.display_name}
                                    <span className="text-zinc-600 ml-1">({isHost ? 'host' : 'guest'})</span>
                                    {pendingCard && (
                                        <span className="ml-1 text-indigo-400">
                                            [{STRATAGEM_DECK.find(c => c.effect === pendingCard)?.icon ?? '🃏'}]
                                        </span>
                                    )}
                                </span>
                            </div>
                            {partner && (
                                <div className="flex items-center gap-2">
                                    <div className={`w-3 h-3 rounded-full ${partner.online ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-600'}`} />
                                    <span className="text-xs text-zinc-400">
                                        {partner.displayName}
                                        {partner.isTyping && <span className="text-indigo-400 ml-1">raksta...</span>}
                                        {partnerCard && (
                                            <span className="ml-1 text-purple-400">
                                                [{STRATAGEM_DECK.find(c => c.effect === partnerCard)?.icon ?? '🃏'}]
                                            </span>
                                        )}
                                    </span>
                                </div>
                            )}

                            <div className="ml-auto flex items-center gap-2">
                                <span className="text-[10px] text-zinc-600 font-mono">{roomCode}</span>
                                <button
                                    onClick={handleLeave}
                                    className="text-xs text-zinc-500 hover:text-red-400 transition-colors"
                                >
                                    Iziet
                                </button>
                            </div>
                        </div>

                        {/* Chat + Whiteboard layout */}
                        <div className="flex flex-col lg:flex-row gap-4">
                            {/* Chat area */}
                            <div className="flex-1 bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl flex flex-col h-[420px]">
                                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                    {/* Victory message */}
                                    {coop.room.status === 'completed' && (
                                        <div className="text-center py-6">
                                            <span className="text-4xl">🎉</span>
                                            <p className="text-lg font-bold text-amber-400 mt-2">Boss uzvarēts!</p>
                                        </div>
                                    )}

                                    {coop.room.messages.map((msg, i) => (
                                        <div
                                            key={i}
                                            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                        >
                                            <div
                                                className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${msg.role === 'user'
                                                    ? msg.userId === profile?.id
                                                        ? 'bg-indigo-600/20 border border-indigo-500/20 text-zinc-200'
                                                        : 'bg-purple-600/20 border border-purple-500/20 text-zinc-200'
                                                    : msg.role === 'system'
                                                        ? 'bg-zinc-800/50 border border-zinc-700/30 text-zinc-400 text-xs'
                                                        : 'bg-zinc-800/50 border border-zinc-700/30 text-zinc-200'
                                                    }`}
                                            >
                                                {msg.displayName && msg.role === 'user' && (
                                                    <p className="text-[10px] text-zinc-500 mb-1">{msg.displayName}</p>
                                                )}
                                                {msg.role !== 'user' && msg.role !== 'system' && (
                                                    <p className="text-[10px] text-zinc-500 mb-1">
                                                        {msg.role === 'socrates' ? '🏛️ Sokrāts' : '😈 Sofists'}
                                                    </p>
                                                )}
                                                <MathRenderer content={msg.content} />
                                            </div>
                                        </div>
                                    ))}

                                    {isLoading && (
                                        <div className="flex justify-start">
                                            <div className="bg-zinc-800/50 border border-zinc-700/30 rounded-2xl px-4 py-2.5 text-sm text-zinc-400">
                                                <span className="animate-pulse">Domā...</span>
                                            </div>
                                        </div>
                                    )}

                                    <div ref={messagesEndRef} />
                                </div>

                                {/* Input */}
                                <div className="p-3 border-t border-zinc-800/50">
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={input}
                                            onChange={(e) => {
                                                setInput(e.target.value);
                                                coop.setTyping(e.target.value.length > 0);
                                            }}
                                            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
                                            placeholder="Ieraksti atbildi..."
                                            disabled={coop.room.status === 'completed' || isLoading}
                                            className="flex-1 px-4 py-2.5 bg-zinc-800/50 border border-zinc-700/50 rounded-xl text-sm placeholder-zinc-600 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                                        />
                                        <button
                                            onClick={handleSend}
                                            disabled={!input.trim() || isLoading || coop.room.status === 'completed'}
                                            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 text-white rounded-xl text-sm font-bold transition-colors"
                                        >
                                            →
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Right panel: Whiteboard */}
                            <div className="lg:w-80 shrink-0 space-y-3">
                                <Whiteboard
                                    playerColor={isHost ? '#6366f1' : '#f43f5e'}
                                    userId={profile?.id ?? ''}
                                    onStroke={coop.sendWhiteboardStroke}
                                    onClear={coop.sendWhiteboardClear}
                                    incomingStroke={coop.incomingStroke}
                                    remoteClear={coop.onWhiteboardClear}
                                />
                            </div>
                        </div>

                        {/* ─── STRATAGEM CARD BAR ─── */}
                        <div className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-3">
                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-xs font-bold text-zinc-400">🃏 Stratagēmas</span>
                                {pendingCard && (
                                    <span className="text-[10px] text-indigo-400 bg-indigo-900/30 px-2 py-0.5 rounded-full">
                                        Tava karte: {STRATAGEM_DECK.find(c => c.effect === pendingCard)?.name}
                                    </span>
                                )}
                                {partnerCard && (
                                    <span className="text-[10px] text-purple-400 bg-purple-900/30 px-2 py-0.5 rounded-full">
                                        Partnera karte: {STRATAGEM_DECK.find(c => c.effect === partnerCard)?.name}
                                    </span>
                                )}
                            </div>
                            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                                {STRATAGEM_DECK.map((card) => {
                                    const isPlayed = pendingCard === card.effect;
                                    const isPartnerPlayed = partnerCard === card.effect;
                                    const isComboReady = isPlayed && isPartnerPlayed;

                                    return (
                                        <button
                                            key={card.id}
                                            onClick={() => handlePlayCard(card.effect)}
                                            disabled={!!pendingCard || coop.room?.status === 'completed' || isLoading}
                                            className={`flex-shrink-0 px-3 py-2 rounded-xl text-xs font-medium transition-all border ${isComboReady
                                                    ? 'bg-amber-600/30 border-amber-500/50 text-amber-300 shadow-lg shadow-amber-500/20 animate-pulse'
                                                    : isPlayed
                                                        ? 'bg-indigo-600/30 border-indigo-500/50 text-indigo-300'
                                                        : isPartnerPlayed
                                                            ? 'bg-purple-600/20 border-purple-500/30 text-purple-300'
                                                            : 'bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:border-zinc-600'
                                                } disabled:opacity-40 disabled:cursor-not-allowed`}
                                        >
                                            <span className="text-base mr-1">{card.icon}</span>
                                            {card.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* ─── VICTORY OVERLAY ─── */}
                <AnimatePresence>
                    {showVictory && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md"
                        >
                            <motion.div
                                initial={{ scale: 0.8, y: 30 }}
                                animate={{ scale: 1, y: 0 }}
                                transition={{ type: 'spring', damping: 15 }}
                                className="bg-zinc-900/90 border border-amber-600/40 rounded-3xl p-8 max-w-md w-full mx-4 text-center shadow-2xl shadow-amber-600/10"
                            >
                                <motion.div
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ delay: 0.2, type: 'spring' }}
                                    className="text-6xl mb-4"
                                >
                                    🏆
                                </motion.div>

                                <h2 className="text-2xl font-black text-amber-400 mb-2">
                                    Boss Uzvarēts!
                                </h2>
                                <p className="text-sm text-zinc-400 mb-6">
                                    {bossProblem?.bossName ?? 'Sofists Duo'} ir sakauts komandā!
                                </p>

                                {/* Stats */}
                                <div className="grid grid-cols-2 gap-3 mb-6">
                                    <div className="bg-zinc-800/50 rounded-xl p-3">
                                        <p className="text-[10px] text-zinc-500">CO-OP BONUSS</p>
                                        <p className="text-lg font-bold text-indigo-400">×1.25 XP</p>
                                    </div>
                                    <div className="bg-zinc-800/50 rounded-xl p-3">
                                        <p className="text-[10px] text-zinc-500">KOMBO</p>
                                        <p className="text-lg font-bold text-amber-400">{comboCount}×</p>
                                    </div>
                                    {victoryXp && (
                                        <>
                                            <div className="bg-zinc-800/50 rounded-xl p-3">
                                                <p className="text-[10px] text-zinc-500">XP IEGŪTS</p>
                                                <p className="text-lg font-bold text-emerald-400">+{victoryXp.xpGained}</p>
                                            </div>
                                            <div className="bg-zinc-800/50 rounded-xl p-3">
                                                <p className="text-[10px] text-zinc-500">LĪMENIS</p>
                                                <p className="text-lg font-bold text-zinc-200">
                                                    Lv.{victoryXp.newLevel}
                                                    {victoryXp.leveledUp && (
                                                        <span className="text-amber-400 ml-1">⬆️</span>
                                                    )}
                                                </p>
                                            </div>
                                        </>
                                    )}
                                </div>

                                {victoryXp?.leveledUp && (
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.5 }}
                                        className="bg-amber-900/30 border border-amber-700/30 rounded-xl p-3 mb-4"
                                    >
                                        <p className="text-sm font-bold text-amber-300">
                                            🎖️ Jauns līmenis: {victoryXp.levelName}!
                                        </p>
                                    </motion.div>
                                )}

                                <button
                                    onClick={handleLeave}
                                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors"
                                >
                                    Atpakaļ uz arēnu
                                </button>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
