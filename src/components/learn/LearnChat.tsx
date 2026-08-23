'use client';

/**
 * LearnChat — Socrates-only chat for one generated problem ("Apgūsti" mode).
 * Calls /api/chat with mode:'learn' so the server rebuilds the same problem from the seed.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import MathRenderer from '@/components/MathRenderer';
import { STRATAGEM_DECK, type CardEffect } from '@/lib/stratagems/cards';
import type { BlockId } from '@/lib/generators';

interface Msg { role: 'user' | 'socrates' | 'card'; content: string; timestamp: number }

interface Props {
    blockId: BlockId;
    seed: string;
    userId?: string;
    statementLatex: string;
    activeCardEffect: CardEffect | null;
    onCardConsumed: () => void;
    onTick: () => void;
    onSolved: () => void;
}

const CARD_ASK: Partial<Record<CardEffect, string>> = {
    worked_example: 'Parādi man paraugu.',
    reveal: 'Vai ir cits ceļš?',
    hint: 'Dod mājienu.',
};

export default function LearnChat({ blockId, seed, userId, statementLatex, activeCardEffect, onCardConsumed, onTick, onSolved }: Props) {
    const [messages, setMessages] = useState<Msg[]>([]);
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [solved, setSolved] = useState(false);
    const endRef = useRef<HTMLDivElement>(null);
    const sendRef = useRef<(text: string, card: CardEffect | null) => Promise<void>>(async () => { });

    useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

    const send = useCallback(async (text: string, cardEffect: CardEffect | null) => {
        setBusy(true);
        setError(null);
        const history = messages.filter((m) => m.role !== 'card');
        const card = cardEffect ? STRATAGEM_DECK.find((c) => c.effect === cardEffect) : null;
        const userMsg: Msg = { role: 'user', content: text, timestamp: Date.now() };
        const cardMsg: Msg | null = card ? { role: 'card', content: `${card.icon} ${card.name}`, timestamp: Date.now() } : null;
        setMessages((m) => [...m, ...(cardMsg ? [cardMsg] : []), userMsg]);
        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text, messages: history, mode: 'learn', learn: { blockId, seed }, agentType: 'socrates', cardEffect, userId }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'Kļūda');
            setMessages((m) => [...m, { role: 'socrates', content: data.message, timestamp: Date.now() }]);
            onTick();
            if (cardEffect) onCardConsumed();
            if (data.learnSolved && !solved) {
                setSolved(true);
                onSolved();
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Neizdevās nosūtīt.');
        } finally {
            setBusy(false);
        }
    }, [blockId, seed, userId, messages, onTick, onCardConsumed, onSolved, solved]);
    sendRef.current = send;

    // A played card sends itself as a request to Socrates.
    useEffect(() => {
        if (activeCardEffect) void sendRef.current(CARD_ASK[activeCardEffect] ?? 'Palīdzi.', activeCardEffect);
    }, [activeCardEffect]);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const t = input.trim();
        if (!t || busy) return;
        setInput('');
        void send(t, null);
    };

    return (
        <div className="flex flex-col h-[60vh] min-h-[380px] bg-zinc-900/70 border border-zinc-800 rounded-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-900/80">
                <MathRenderer content={statementLatex} className="block text-lg" />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 && <p className="text-sm text-zinc-500">Uzraksti savu pirmo soli vai atbildi — Sokrāts palīdzēs. Vari arī izspēlēt kārti.</p>}
                <AnimatePresence initial={false}>
                    {messages.map((m, i) => (
                        <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                            className={m.role === 'user' ? 'flex justify-end' : m.role === 'card' ? 'flex justify-center' : 'flex justify-start'}>
                            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'bg-violet-600/30 border border-violet-500/40' : m.role === 'card' ? 'bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200' : 'bg-zinc-800/80 border border-zinc-700'}`}>
                                {m.role === 'socrates' && <div className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1">🏛️ Sokrāts</div>}
                                <MathRenderer content={m.content} />
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
                {busy && <div className="text-xs text-zinc-500 animate-pulse">Sokrāts domā…</div>}
                {error && <p className="text-xs text-rose-400">{error}</p>}
                <div ref={endRef} />
            </div>
            <form onSubmit={submit} className="p-3 border-t border-zinc-800 flex gap-2">
                <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tavs solis vai atbilde…" disabled={busy}
                    className="flex-1 bg-zinc-800/70 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500" />
                <button disabled={busy || !input.trim()} className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-sm font-semibold">Sūtīt</button>
            </form>
        </div>
    );
}
