'use client';

import { useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { DndContext, type DragEndEvent } from '@dnd-kit/core';
import { motion, AnimatePresence } from 'framer-motion';
import BossFightLayout from '@/components/BossFightLayout';
import ChatInterface from '@/components/ChatInterface';
import type { Message } from '@/components/ChatInterface';
import VoiceInput from '@/components/VoiceInput';
import StratagemCards from '@/components/StratagemCards';
import SessionSidebar from '@/components/SessionSidebar';
import { getDefaultScenario } from '@/lib/ai/scenarios';
import { useVoiceChat } from '@/lib/voice/useVoiceChat';
import { useAuth } from '@/components/AuthProvider';
import { useStratagemDeck } from '@/lib/stratagems/useStratagemDeck';
import { useSession } from '@/lib/sessions/useSession';

export default function ArenaPage() {
  const { profile, signOut } = useAuth();
  const scenario = getDefaultScenario();
  const [bossHealth, setBossHealth] = useState(scenario.bossMaxHealth);
  const [progress, setProgress] = useState(0);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [xpToast, setXpToast] = useState<{
    xpGained: number; multiplier: number; leveledUp: boolean; levelName: string;
  } | null>(null);

  // Voice pipeline
  const voice = useVoiceChat({ silenceDurationMs: 1500, silenceThreshold: 0.01 });

  // Stratagem deck
  const deck = useStratagemDeck();

  // Session persistence
  const session = useSession();

  // Auto-resume or create session on login
  useEffect(() => {
    if (!profile?.id) return;

    const init = async () => {
      // Refresh session list
      await session.refreshSessions(profile.id);

      // If no active session, try to resume latest or create new
      if (!session.activeSession) {
        const { data } = await (await import('@/lib/supabase/client')).createClient()
          .from('chat_sessions')
          .select('id')
          .eq('user_id', profile.id)
          .eq('status', 'active')
          .order('updated_at', { ascending: false })
          .limit(1);

        if (data && data.length > 0) {
          const loaded = await session.loadSession(data[0].id);
          if (loaded) {
            setBossHealth(loaded.boss_health ?? scenario.bossMaxHealth);
            setProgress(loaded.progress ?? 0);
          }
        } else {
          await session.createSession(profile.id);
        }
      }
    };

    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const handleBossHealthChange = useCallback((damage: number) => {
    setBossHealth((prev) => Math.max(0, prev - damage));
  }, []);

  const handleProgressChange = useCallback(
    (newProgress: number) => {
      setProgress(newProgress);
      deck.unlockByProgress(newProgress);
    },
    [deck]
  );

  // Save session after each AI exchange
  const handleSaveSession = useCallback(
    (messages: Message[], metadata: { agentType: string }) => {
      session.saveMessages(messages, {
        bossHealth,
        progress,
        agentType: metadata.agentType,
      });
    },
    [session, bossHealth, progress]
  );

  // When ChatInterface consumes the voice transcript
  const handleExternalMessageConsumed = useCallback(() => {
    voice.clearTranscript();
  }, [voice]);

  // XP gain handler
  const handleXpGained = useCallback((xpData: {
    xpGained: number; multiplier: number; leveledUp: boolean; levelName: string;
  }) => {
    setXpToast(xpData);
    setTimeout(() => setXpToast(null), 4000);
  }, []);

  // When an AI agent responds — play via TTS if enabled
  const handleAgentResponse = useCallback(
    (text: string) => {
      if (ttsEnabled) {
        voice.playTTS(text);
      }
    },
    [ttsEnabled, voice]
  );

  const toggleTTS = useCallback(() => {
    if (voice.isSpeaking) {
      voice.cancelPlayback();
    }
    setTtsEnabled((prev) => !prev);
  }, [voice]);

  // Drag-and-drop handler
  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { over, active } = event;
      if (over?.id === 'stratagem-drop-zone' && active?.id) {
        deck.playCard(active.id as string);
      }
    },
    [deck]
  );

  // New session handler
  const handleNewSession = useCallback(async () => {
    if (!profile?.id) return;
    await session.createSession(profile.id);
    setBossHealth(scenario.bossMaxHealth);
    setProgress(0);
    await session.refreshSessions(profile.id);
  }, [profile?.id, session, scenario.bossMaxHealth]);

  // Resume session handler
  const handleResumeSession = useCallback(
    async (sessionId: string) => {
      const loaded = await session.loadSession(sessionId);
      if (loaded) {
        setBossHealth(loaded.boss_health ?? scenario.bossMaxHealth);
        setProgress(loaded.progress ?? 0);
      }
    },
    [session, scenario.bossMaxHealth]
  );

  // Derive initial messages from active session
  const initialMessages = session.activeSession?.messages as Message[] | undefined;

  return (
    <DndContext onDragEnd={handleDragEnd}>
      <div className="h-screen flex flex-col bg-zinc-950">
        {/* Session sidebar */}
        <SessionSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          sessions={session.sessions}
          activeSessionId={session.activeSession?.id ?? null}
          onNewSession={handleNewSession}
          onResumeSession={handleResumeSession}
          loading={session.loading}
        />

        {/* Header */}
        <header className="shrink-0 border-b border-zinc-800/50 bg-zinc-950/95 backdrop-blur-md px-4 py-3 md:px-6">
          <div className="flex items-center justify-between max-w-5xl mx-auto">
            <div className="flex items-center gap-3">
              {/* Session sidebar toggle */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-zinc-400 hover:text-zinc-200 transition-colors"
                title="Sesijas"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>

              <span className="text-xl">⚔️</span>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-zinc-100">
                  Sokrāta Arēna
                </h1>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-medium">
                  Matemātikas Stratagēmas
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Progress indicator */}
              <div className="hidden md:flex items-center gap-2">
                <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">
                  Progress
                </span>
                <div className="w-24 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="text-xs text-zinc-400 font-mono tabular-nums">
                  {progress}%
                </span>
              </div>

              {/* Voice input controls */}
              <VoiceInput
                isListening={voice.isListening}
                isTranscribing={voice.isTranscribing}
                isSpeaking={voice.isSpeaking}
                audioLevel={voice.audioLevel}
                recordingDuration={voice.recordingDuration}
                permissionDenied={voice.permissionDenied}
                ttsEnabled={ttsEnabled}
                onToggleTTS={toggleTTS}
                onStartListening={voice.startListening}
                onStopListening={voice.stopListening}
                onCancelPlayback={voice.cancelPlayback}
              />

              {/* User profile */}
              {profile && (
                <div className="flex items-center gap-2">
                  <Link
                    href="/profile"
                    className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center text-xs font-bold text-white hover:scale-105 transition-transform"
                    title={profile.display_name}
                  >
                    {profile.display_name.charAt(0).toUpperCase()}
                  </Link>
                  <Link
                    href="/leaderboard"
                    className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                    title="Līderu tabula"
                  >
                    🏆
                  </Link>
                  <Link
                    href="/skills"
                    className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                    title="Prasmju koks"
                  >
                    🌳
                  </Link>
                  <Link
                    href="/coop"
                    className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                    title="Co-op režīms"
                  >
                    🤝
                  </Link>
                  {(profile.role === 'teacher' || profile.role === 'admin') && (
                    <Link
                      href="/teacher"
                      className="w-8 h-8 rounded-lg bg-emerald-800/40 hover:bg-emerald-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                      title="Manas klases"
                    >
                      👩‍🏫
                    </Link>
                  )}
                  <Link
                    href="/arena"
                    className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                    title="Bosi 7.–8. klasei"
                  >
                    👹
                  </Link>
                  <Link
                    href="/learn"
                    className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                    title="Apgūsti"
                  >
                    📚
                  </Link>
                  <Link
                    href="/diagnostic"
                    className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                    title="Prasmju radars"
                  >
                    🎯
                  </Link>
                  <Link
                    href="/achievements"
                    className="w-8 h-8 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-sm hover:scale-105 transition-all"
                    title="Sasniegumi"
                  >
                    🏅
                  </Link>
                  <button
                    onClick={signOut}
                    className="text-zinc-500 hover:text-zinc-300 text-xs transition-colors hidden md:block"
                    title="Iziet"
                  >
                    ↗
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {profile && profile.grade <= 8 && (
          <div className="shrink-0 max-w-5xl w-full mx-auto px-4 pt-3">
            <Link href="/arena" className="block rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm hover:bg-amber-500/15 transition-colors">
              👹 <b>{profile.grade}. klases bosi</b> — Sofists ar tavas klases uzdevumiem un kārtīm pēc radara. Šis boss zemāk ir 12. klases treniņš.
            </Link>
          </div>
        )}

        {/* Main content */}
        <main className="flex-1 overflow-hidden max-w-5xl w-full mx-auto flex flex-col">
          <BossFightLayout
            bossName={scenario.bossName}
            bossHealth={bossHealth}
            maxHealth={scenario.bossMaxHealth}
            bossLevel={`${scenario.grade}. klase · Līmenis ${scenario.difficulty}`}
            topic={scenario.topic}
          >
            <ChatInterface
              onBossHealthChange={handleBossHealthChange}
              onProgressChange={handleProgressChange}
              externalMessage={voice.transcript}
              onExternalMessageConsumed={handleExternalMessageConsumed}
              onAgentResponse={handleAgentResponse}
              activeCardEffect={deck.activeEffect}
              onCardConsumed={deck.consumeEffect}
              onTickCooldowns={deck.tickCooldowns}
              initialMessages={initialMessages}
              onSaveSession={handleSaveSession}
              onXpGained={handleXpGained}
              requestExtras={{ userId: profile?.id }}
            />
          </BossFightLayout>
        </main>

        {/* Stratagem cards — bottom */}
        <StratagemCards cardStates={deck.cards} isPlayable={deck.isPlayable} />

        {/* XP Toast */}
        <AnimatePresence>
          {xpToast && (
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50"
            >
              <div className={`px-5 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl flex items-center gap-3 ${xpToast.leveledUp
                ? 'bg-amber-600/20 border-amber-500/40 shadow-amber-600/20'
                : 'bg-indigo-600/20 border-indigo-500/30 shadow-indigo-600/20'
                }`}>
                <span className="text-2xl">{xpToast.leveledUp ? '🎉' : '⚡'}</span>
                <div>
                  <p className="text-sm font-bold text-zinc-100">
                    +{xpToast.xpGained} XP
                    {xpToast.multiplier > 1 && (
                      <span className="ml-2 text-amber-400 text-xs">×{xpToast.multiplier}</span>
                    )}
                  </p>
                  {xpToast.leveledUp && (
                    <p className="text-xs text-amber-300">
                      🆙 {xpToast.levelName}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DndContext>
  );
}
