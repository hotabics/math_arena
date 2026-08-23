'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';

/** /diagnostic — calm start screen. Creates a session and redirects to the test. */
export default function DiagnosticStartPage() {
    const router = useRouter();
    const { profile } = useAuth();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const grade = profile?.grade === 8 ? 8 : 7;

    const start = async () => {
        setBusy(true);
        setError(null);
        const res = await fetch('/api/diagnostic', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'start', grade }),
        });
        const json = await res.json();
        if (!res.ok) {
            setError(json.error ?? 'Neizdevās sākt.');
            setBusy(false);
            return;
        }
        router.push(`/diagnostic/${json.code}`);
    };

    return (
        <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-b from-zinc-950 to-sky-950/30">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full bg-zinc-900/70 border border-zinc-800 rounded-3xl p-8 space-y-5">
                <h1 className="text-2xl font-bold">Prasmju radars · {grade}. klase</h1>
                <ul className="text-sm text-zinc-300 space-y-2 list-disc pl-5">
                    <li>10 jautājumi, 5 tēmas. Nav laika limita.</li>
                    <li>Tas nav kontroldarbs — rezultāts palīdz saprast, ar ko strādāt.</li>
                    <li>Blakus var atvērt tāfeli aprēķiniem.</li>
                    <li>Katram ir savi skaitļi — kaimiņa atbilde nederēs.</li>
                </ul>
                {error && <p className="text-sm text-rose-400">{error}</p>}
                <button onClick={start} disabled={busy} className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 font-semibold">
                    {busy ? 'Gatavoju…' : 'Sākt'}
                </button>
                <Link href="/" className="block text-center text-xs text-zinc-500 hover:text-zinc-300">← Uz Arēnu</Link>
            </motion.div>
        </main>
    );
}
