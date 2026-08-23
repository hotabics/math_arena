'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import StratagemDropZone from '@/components/StratagemDropZone';
import MathRenderer from '@/components/MathRenderer';
import type { CardEffect } from '@/lib/stratagems/cards';
import { STRATAGEM_DECK } from '@/lib/stratagems/cards';
import 'katex/dist/katex.min.css';

export interface Message {
    role: 'user' | 'socrates' | 'sophist' | 'system';
    content: string;
    timestamp: number;
}

interface ChatInterfaceProps {
    onBossHealthChange?: (damage: number) => void;
    onProgressChange?: (progress: number) => void;
    /** External message injected from voice transcription. */
    externalMessage?: string | null;
    /** Called after externalMessage has been consumed. */
    onExternalMessageConsumed?: () => void;
    /** Called when an agent responds — used to trigger TTS. */
    onAgentResponse?: (text: string) => void;
    /** Active card effect from the stratagem deck */
    activeCardEffect?: CardEffect | null;
    /** Called after the card effect has been consumed by the API call */
    onCardConsumed?: () => void;
    /** Called after each AI exchange to tick card cooldowns */
    onTickCooldowns?: () => void;
    /** Pre-loaded messages from a saved session */
    initialMessages?: Message[];
    /** Callback to save messages after each exchange */
    onSaveSession?: (messages: Message[], metadata: { agentType: string }) => void;
    /** Called when XP is gained after an exchange */
    onXpGained?: (xpData: { xpGained: number; multiplier: number; leveledUp: boolean; levelName: string }) => void;
    /** Extra fields merged into every /api/chat request body (userId, generated scenario, …) */
    requestExtras?: Record<string, unknown>;
}

const agentStyles: Record<string, { bg: string; border: string; label: string; icon: string }> = {
    user: {
        bg: 'bg-indigo-600/20',
        border: 'border-indigo-500/30',
        label: 'Tu',
        icon: '🧑‍🎓',
    },
    socrates: {
        bg: 'bg-emerald-600/20',
        border: 'border-emerald-500/30',
        label: 'Sokrāts',
        icon: '🏛️',
    },
    sophist: {
        bg: 'bg-red-600/20',
        border: 'border-red-500/30',
        label: 'Sofists',
        icon: '👹',
    },
    system: {
        bg: 'bg-zinc-700/30',
        border: 'border-zinc-600/30',
        label: 'Sistēma',
        icon: '⚙️',
    },
    card: {
        bg: 'bg-indigo-600/10',
        border: 'border-indigo-500/20',
        label: 'Stratagēma',
        icon: '🃏',
    },
};

const DEFAULT_MESSAGES: Message[] = [
    {
        role: 'system',
        content: '⚔️ Boss Fight sākas! Sofists apgalvo: "log₂(8) = 2, jo 2² = 8." Vai viņam ir taisnība? Pamato savu atbildi!',
        timestamp: Date.now(),
    },
];

export default function ChatInterface({
    onBossHealthChange,
    onProgressChange,
    externalMessage,
    onExternalMessageConsumed,
    onAgentResponse,
    activeCardEffect,
    onCardConsumed,
    onTickCooldowns,
    initialMessages,
    onSaveSession,
    onXpGained,
    requestExtras,
}: ChatInterfaceProps) {
    const [messages, setMessages] = useState<Message[]>(initialMessages ?? DEFAULT_MESSAGES);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [currentAgent, setCurrentAgent] = useState<'socrates' | 'sophist'>('sophist');
    const [lastPlayedEffect, setLastPlayedEffect] = useState<CardEffect | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Reset messages when initialMessages change (session switch)
    useEffect(() => {
        if (initialMessages) {
            setMessages(initialMessages);
        }
    }, [initialMessages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Show card play message when a card effect is activated
    useEffect(() => {
        if (activeCardEffect) {
            const card = STRATAGEM_DECK.find((c) => c.effect === activeCardEffect);
            if (card) {
                setLastPlayedEffect(activeCardEffect);
                setMessages((prev) => [
                    ...prev,
                    {
                        role: 'system',
                        content: `🃏 Kārtis izspēlēta: ${card.icon} ${card.name} — ${card.description}`,
                        timestamp: Date.now(),
                    },
                ]);
            }
        }
    }, [activeCardEffect]);

    // Clear the last played effect feedback after a few seconds
    useEffect(() => {
        if (lastPlayedEffect) {
            const timer = setTimeout(() => setLastPlayedEffect(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [lastPlayedEffect]);

    const sendMessage = useCallback(
        async (text: string) => {
            if (!text.trim() || isLoading) return;

            const userMessage: Message = {
                role: 'user',
                content: text.trim(),
                timestamp: Date.now(),
            };

            setMessages((prev) => [...prev, userMessage]);
            setInput('');
            setIsLoading(true);

            // Capture and consume the active card effect for this request
            const cardEffect = activeCardEffect || undefined;
            if (cardEffect) {
                onCardConsumed?.();
            }

            try {
                const response = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ...requestExtras,
                        message: userMessage.content,
                        messages: messages.filter((m) => m.role !== 'system'),
                        agentType: currentAgent,
                        isBossFightActive: true,
                        cardEffect: cardEffect ?? null,
                    }),
                });

                if (!response.ok) {
                    throw new Error('API request failed');
                }

                const data = await response.json();

                const agentMessage: Message = {
                    role: data.agentType as 'socrates' | 'sophist',
                    content: data.message,
                    timestamp: Date.now(),
                };

                const updatedMessages = [...messages, userMessage, agentMessage];
                setMessages(updatedMessages);
                const nextAgent = data.agentType === 'socrates' ? 'sophist' : 'socrates';
                setCurrentAgent(nextAgent);

                if (data.bossHealthDamage && onBossHealthChange) {
                    onBossHealthChange(data.bossHealthDamage);
                }
                if (data.platoEvaluation?.progress && onProgressChange) {
                    onProgressChange(data.platoEvaluation.progress);
                }

                // Save session after each exchange
                onSaveSession?.(updatedMessages, { agentType: nextAgent });

                // Notify parent of agent response (for TTS)
                onAgentResponse?.(data.message);

                // Tick cooldowns after each exchange
                onTickCooldowns?.();

                // Notify parent of XP gain
                if (data.xp) {
                    onXpGained?.(data.xp);
                }
            } catch {
                setMessages((prev) => [
                    ...prev,
                    {
                        role: 'system',
                        content: '⚠️ Kļūda savienojumā. Pārliecinies, ka OPENAI_API_KEY ir iestatīts .env.local failā.',
                        timestamp: Date.now(),
                    },
                ]);
            } finally {
                setIsLoading(false);
            }
        },
        [isLoading, messages, currentAgent, onBossHealthChange, onProgressChange, onAgentResponse, activeCardEffect, onCardConsumed, onTickCooldowns, onSaveSession, onXpGained, requestExtras]
    );

    // Handle external messages from voice transcription
    useEffect(() => {
        if (externalMessage && externalMessage.trim().length > 0 && !isLoading) {
            sendMessage(externalMessage);
            onExternalMessageConsumed?.();
        }
    }, [externalMessage, isLoading, sendMessage, onExternalMessageConsumed]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage(input);
        }
    };

    return (
        <div className="flex flex-col h-full">
            {/* Messages area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
                <AnimatePresence initial={false}>
                    {messages.map((msg, i) => {
                        const style = agentStyles[msg.role] ?? agentStyles.system;
                        const isUser = msg.role === 'user';
                        return (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -8 }}
                                transition={{ duration: 0.3, ease: 'easeOut' }}
                                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                            >
                                <div
                                    className={`max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-3 border ${style.bg} ${style.border} backdrop-blur-sm`}
                                >
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-base">{style.icon}</span>
                                        <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                                            {style.label}
                                        </span>
                                    </div>
                                    <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap">
                                        <MathRenderer content={msg.content} />
                                    </p>
                                </div>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>

                {isLoading && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex justify-start"
                    >
                        <div className="bg-zinc-800/50 border border-zinc-700/40 rounded-2xl px-4 py-3 backdrop-blur-sm">
                            <div className="flex items-center gap-2">
                                <span className="text-base">{agentStyles[currentAgent].icon}</span>
                                <div className="flex gap-1">
                                    {[0, 1, 2].map((dot) => (
                                        <motion.div
                                            key={dot}
                                            className="w-2 h-2 bg-zinc-400 rounded-full"
                                            animate={{ opacity: [0.3, 1, 0.3] }}
                                            transition={{
                                                duration: 1.2,
                                                repeat: Infinity,
                                                delay: dot * 0.2,
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Drop zone for stratagem cards */}
            <StratagemDropZone lastPlayedEffect={lastPlayedEffect} />

            {/* Input area */}
            <div className="border-t border-zinc-800 p-4 bg-zinc-950/80 backdrop-blur-md">
                <div className="flex items-center gap-3">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Raksti savu atbildi..."
                        rows={1}
                        className="flex-1 bg-zinc-900/50 border border-zinc-700/50 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-500 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/40 transition-all"
                    />
                    <button
                        onClick={() => sendMessage(input)}
                        disabled={!input.trim() || isLoading}
                        className="h-11 px-5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white font-medium text-sm rounded-xl transition-all duration-200 flex items-center gap-2 shrink-0"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 2L11 13" />
                            <path d="M22 2L15 22L11 13L2 9L22 2Z" />
                        </svg>
                        Sūtīt
                    </button>
                </div>
            </div>
        </div>
    );
}
