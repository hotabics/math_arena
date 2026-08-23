'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';

/**
 * /join — student enters class code + first name. No email, no password.
 * Uses Supabase anonymous sign-in; the DB trigger creates the users row.
 */
export default function JoinPage() {
    const router = useRouter();
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError(null);
        const trimmedName = name.trim();
        if (trimmedName.length < 2) return setError('Ieraksti savu vārdu.');
        if (!/^[A-Za-z0-9]{4,8}$/.test(code.trim())) return setError('Klases kods ir 4–8 burti vai cipari.');

        setBusy(true);
        try {
            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                const { error: authError } = await supabase.auth.signInAnonymously({
                    options: { data: { display_name: trimmedName, grade: 7 } },
                });
                if (authError) {
                    setError('Neizdevās izveidot sesiju. Pajautā skolotājam (anonīmā pieteikšanās nav ieslēgta).');
                    return;
                }
            }
            const res = await fetch('/api/class/join', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: code.trim().toUpperCase() }),
            });
            const json = await res.json();
            if (!res.ok) {
                setError(json.error ?? 'Neizdevās pievienoties klasei.');
                return;
            }
            await supabase.from('users').update({ display_name: trimmedName }).eq('auth_id', (await supabase.auth.getUser()).data.user?.id ?? '');
            router.push('/diagnostic');
        } finally {
            setBusy(false);
        }
    };

    return (
        <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-b from-zinc-950 to-indigo-950/40">
            <motion.form
                onSubmit={handleSubmit}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-sm bg-zinc-900/70 border border-zinc-800 rounded-3xl p-8 space-y-5 shadow-2xl"
            >
                <div className="text-center space-y-1">
                    <div className="text-4xl">🏛️</div>
                    <h1 className="text-xl font-bold">Pievienojies klasei</h1>
                    <p className="text-sm text-zinc-400">Kodu pateiks skolotājs.</p>
                </div>

                <label className="block space-y-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Klases kods</span>
                    <input
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="piem. 7A2K9"
                        autoComplete="off"
                        className="w-full bg-zinc-800/70 border border-zinc-700 rounded-2xl px-4 py-3 text-lg tracking-[0.3em] text-center font-mono focus:outline-none focus:border-indigo-500"
                    />
                </label>

                <label className="block space-y-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Tavs vārds</span>
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Vārds"
                        className="w-full bg-zinc-800/70 border border-zinc-700 rounded-2xl px-4 py-3 focus:outline-none focus:border-indigo-500"
                    />
                </label>

                {error && <p className="text-sm text-rose-400 bg-rose-500/10 rounded-xl px-3 py-2">{error}</p>}

                <button
                    disabled={busy}
                    className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-semibold transition-colors"
                >
                    {busy ? 'Pievienojos…' : 'Ienākt'}
                </button>
            </motion.form>
        </main>
    );
}
