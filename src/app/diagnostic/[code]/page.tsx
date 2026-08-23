'use client';

import { use, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import MathRenderer from '@/components/MathRenderer';
import Whiteboard from '@/components/Whiteboard';
import { useAuth } from '@/components/AuthProvider';
import { useDiagnosticRun } from '@/lib/diagnostics/useDiagnosticRun';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import { answerToLatex } from '@/lib/generators/a2Fractions';

const noop = () => { };

export default function DiagnosticRunPage({ params }: { params: Promise<{ code: string }> }) {
    const { code } = use(params);
    const router = useRouter();
    const { profile } = useAuth();
    const onFinished = useCallback(() => router.replace(`/diagnostic/${code}/result`), [router, code]);
    const run = useDiagnosticRun(code, onFinished);

    if (!run.grade) {
        return <main className="min-h-screen grid place-items-center text-zinc-400">Nederīgs testa kods.</main>;
    }
    if (!run.current) {
        return <main className="min-h-screen grid place-items-center text-zinc-400">Saglabāju rezultātu…</main>;
    }

    const item = run.current;
    const block = BLOCKS[item.blockId];
    const progress = (run.answers.length / run.items.length) * 100;

    return (
        <main className="min-h-screen bg-gradient-to-b from-zinc-950 to-sky-950/20 p-4 md:p-8">
            <div className="max-w-2xl mx-auto space-y-5">
                <header className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Jautājums {run.answers.length + 1} no {run.items.length}</span>
                        <span className="font-mono">{code}</span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                        <motion.div className="h-full bg-sky-500" animate={{ width: `${progress}%` }} transition={{ type: 'spring', stiffness: 80 }} />
                    </div>
                </header>

                <AnimatePresence mode="wait">
                    <motion.section
                        key={item.index}
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        className="bg-zinc-900/70 border border-zinc-800 rounded-3xl p-6 space-y-5"
                    >
                        <div className="text-xs uppercase tracking-wider text-zinc-500">{block.icon} {block.name}</div>
                        <MathRenderer content={item.statementLatex} className="block text-lg leading-relaxed" />

                        <div className="grid gap-3 sm:grid-cols-2">
                            {item.options.map((opt) => {
                                const active = run.selected === opt;
                                return (
                                    <button
                                        key={opt}
                                        onClick={() => run.select(opt)}
                                        className={`text-left px-4 py-3 rounded-2xl border transition-all ${active
                                            ? 'bg-sky-600/20 border-sky-500 text-sky-100'
                                            : 'bg-zinc-800/50 border-zinc-700 hover:border-zinc-500'}`}
                                    >
                                        <MathRenderer content={`$${answerToLatex(opt)}$`} />
                                    </button>
                                );
                            })}
                        </div>

                        {run.error && <p className="text-sm text-rose-400">{run.error}</p>}

                        <div className="flex items-center justify-between gap-3">
                            <Whiteboard playerColor="#6366f1" userId={profile?.id ?? 'anon'} onStroke={noop} incomingStroke={null} />
                            <button
                                onClick={run.next}
                                disabled={run.selected === null || run.finishing}
                                className="px-6 py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 font-semibold"
                            >
                                {run.isLast ? 'Pabeigt' : 'Tālāk →'}
                            </button>
                        </div>
                    </motion.section>
                </AnimatePresence>
            </div>
        </main>
    );
}
