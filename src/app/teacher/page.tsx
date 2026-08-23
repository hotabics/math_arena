'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { GRADES, type Grade } from '@/lib/grade';

interface ClassRow { id: string; name: string; grade: number; joinCode: string; isActive: boolean; memberCount: number }

export default function TeacherPage() {
    const [classes, setClasses] = useState<ClassRow[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [grade, setGrade] = useState<Grade>(7);
    const [busy, setBusy] = useState(false);

    const load = useCallback(() =>
        fetch('/api/teacher')
            .then(async (res) => {
                const json = await res.json();
                if (!res.ok) throw new Error(res.status === 403 ? 'Šī lapa ir tikai skolotājiem. Lūdz administratoram piešķirt lomu.' : json.error);
                setClasses(json.classes);
            })
            .catch((e: Error) => setError(e.message)), []);
    useEffect(() => { load(); }, [load]);

    const create = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        const res = await fetch('/api/teacher', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create_class', name, grade }) });
        const json = await res.json();
        setBusy(false);
        if (!res.ok) return setError(json.error);
        setName('');
        await load();
    };

    const toggle = async (c: ClassRow) => {
        await fetch('/api/teacher', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'toggle_class', classId: c.id, isActive: !c.isActive }) });
        await load();
    };

    return (
        <main className="min-h-screen bg-gradient-to-b from-zinc-950 to-emerald-950/20 p-4 md:p-8">
            <div className="max-w-3xl mx-auto space-y-6">
                <header className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold">👩‍🏫 Manas klases</h1>
                    <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">← Arēna</Link>
                </header>

                {error && <p className="text-sm text-rose-400 bg-rose-500/10 rounded-xl px-3 py-2">{error}</p>}

                <form onSubmit={create} className="bg-zinc-900/70 border border-zinc-800 rounded-3xl p-5 flex flex-wrap gap-3 items-end">
                    <label className="flex-1 min-w-40 space-y-1">
                        <span className="text-xs uppercase tracking-wider text-zinc-400">Nosaukums</span>
                        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="7.a" className="w-full bg-zinc-800/70 border border-zinc-700 rounded-xl px-3 py-2" />
                    </label>
                    <label className="space-y-1">
                        <span className="text-xs uppercase tracking-wider text-zinc-400">Klase</span>
                        <select value={grade} onChange={(e) => setGrade(Number(e.target.value) as Grade)} className="bg-zinc-800/70 border border-zinc-700 rounded-xl px-3 py-2">
                            {GRADES.map((g) => <option key={g} value={g}>{g}.</option>)}
                        </select>
                    </label>
                    <button disabled={busy || !name.trim()} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 font-semibold">+ Izveidot</button>
                </form>

                {classes === null && !error && <p className="text-zinc-500 text-sm">Ielādēju…</p>}
                {classes?.length === 0 && <p className="text-zinc-500 text-sm">Vēl nav nevienas klases. Izveido pirmo un pasaki skolēniem kodu.</p>}

                <div className="grid gap-3">
                    {classes?.map((c, i) => (
                        <motion.div key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                            className={`bg-zinc-900/70 border rounded-2xl p-4 flex flex-wrap items-center gap-4 ${c.isActive ? 'border-zinc-800' : 'border-zinc-800/40 opacity-60'}`}>
                            <div className="flex-1 min-w-40">
                                <Link href={`/teacher/class/${c.id}`} className="text-lg font-semibold hover:text-emerald-300">{c.name}</Link>
                                <div className="text-xs text-zinc-400">{c.grade}. klase · {c.memberCount} skolēni</div>
                            </div>
                            <div className="text-center">
                                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Kods</div>
                                <div className="font-mono text-2xl tracking-[0.25em] text-emerald-300">{c.joinCode}</div>
                            </div>
                            <button onClick={() => toggle(c)} className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700">
                                {c.isActive ? 'Slēgt pievienošanos' : 'Atvērt'}
                            </button>
                        </motion.div>
                    ))}
                </div>

                <p className="text-xs text-zinc-500">Skolēni ienāk: <span className="font-mono">arena.scrim42.com/join</span> → kods + vārds.</p>
            </div>
        </main>
    );
}
