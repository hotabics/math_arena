'use client';

/**
 * Admin Dashboard — AI Content Studio
 *
 * 4-tab interface: AI Studio, Problem Bank, Daily Challenges, Content Overview
 */

import { useState, useEffect, useCallback } from 'react';
import { type Grade, DEFAULT_GRADE, GRADES } from '@/lib/grade';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Types ────────────────────────────────────────────
interface Problem {
    id: string;
    title: string;
    description: string;
    grade: number;
    topic: string;
    difficulty: number;
    problem_text: string;
    correct_answer: string;
    sophist_trap: string;
    hints: string[];
    is_active: boolean;
    boss_name: string;
    xp_reward: number;
    sympy_answer: string | null;
    boss_max_health: number;
    competency?: { code: string; name: string } | null;
}

interface GeneratedProblem {
    title: string;
    description: string;
    problemText: string;
    correctAnswer: string;
    sophistTrap: string;
    hints: string[];
    bossName: string;
    xpReward: number;
    bossMaxHealth: number;
    sympyAnswer?: string;
}

interface ContentStats {
    totalProblems: number;
    activeProblems: number;
    byGrade: Record<string, number>;
    byTopic: Record<string, number>;
    byDifficulty: Record<string, number>;
    competencyCoverage: { code: string; name: string; domain: string; problemCount: number }[];
    uncoveredCompetencies: { code: string; name: string; domain: string }[];
    dailyChallenges: { total: number; upcoming: number };
}

interface DailyChallenge {
    id: string;
    challenge_date: string;
    boss_level_id: string;
    bonus_xp: number;
    boss_level?: { title: string; boss_name: string; grade: number } | null;
}

type Tab = 'studio' | 'bank' | 'daily' | 'stats';

// ─── Helpers ──────────────────────────────────────────
async function adminAction(action: string, params: Record<string, unknown> = {}) {
    const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...params }),
    });
    return res.json();
}

// ─── Main Component ───────────────────────────────────
export default function AdminPage() {
    const [tab, setTab] = useState<Tab>('studio');

    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100">
            {/* Header */}
            <header className="border-b border-zinc-800 px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div>
                        <h1 className="text-xl font-bold">🛡️ Admin — Satura Studija</h1>
                        <p className="text-sm text-zinc-500">AI-powered content management</p>
                    </div>
                    <Link href="/" className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors">
                        ← Arēna
                    </Link>
                </div>
            </header>

            {/* Tab bar */}
            <div className="max-w-7xl mx-auto px-6 pt-4">
                <div className="flex gap-1 bg-zinc-900/40 p-1 rounded-xl">
                    {([
                        { key: 'studio', label: '🧠 AI Studija', desc: 'Ģenerēt saturu' },
                        { key: 'bank', label: '📋 Uzdevumi', desc: 'Uzdevumu banka' },
                        { key: 'daily', label: '📅 Dienas', desc: 'Izaicinājumi' },
                        { key: 'stats', label: '📊 Pārskats', desc: 'Satura stats' },
                    ] as { key: Tab; label: string; desc: string }[]).map((t) => (
                        <button
                            key={t.key}
                            onClick={() => setTab(t.key)}
                            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === t.key
                                    ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                                    : 'text-zinc-500 hover:text-zinc-300'
                                }`}
                        >
                            <div>{t.label}</div>
                            <div className="text-[10px] opacity-50">{t.desc}</div>
                        </button>
                    ))}
                </div>
            </div>

            <main className="max-w-7xl mx-auto px-6 py-6">
                {tab === 'studio' && <AIStudioTab />}
                {tab === 'bank' && <ProblemBankTab />}
                {tab === 'daily' && <DailyChallengesTab />}
                {tab === 'stats' && <ContentStatsTab />}
            </main>
        </div>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TAB 1: AI STUDIO
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function AIStudioTab() {
    const [grade, setGrade] = useState<Grade>(DEFAULT_GRADE);
    const [topic, setTopic] = useState('');
    const [difficulty, setDifficulty] = useState(2);
    const [bossName, setBossName] = useState('');
    const [generating, setGenerating] = useState(false);
    const [preview, setPreview] = useState<GeneratedProblem | null>(null);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [improveText, setImproveText] = useState('');
    const [improving, setImproving] = useState(false);

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setGenerating(true);
        setMessage(null);
        setPreview(null);

        const data = await adminAction('generate_problem', {
            grade, topic: topic.trim(), difficulty, bossName: bossName.trim() || undefined,
        });

        if (data.problem) {
            setPreview(data.problem);
            setMessage('✅ Uzdevums ģenerēts! Pārskati un saglabā.');
        } else {
            setMessage('❌ ' + (data.error || 'Ģenerēšana neizdevās'));
        }
        setGenerating(false);
    };

    const handleSave = async () => {
        if (!preview) return;
        setSaving(true);
        const data = await adminAction('save_problem', {
            problem: preview, grade, topic: topic.trim(), difficulty,
        });

        if (data.saved) {
            setMessage('✅ Uzdevums saglabāts datubāzē!');
            setPreview(null);
        } else {
            setMessage('❌ ' + (data.error || 'Saglabāšana neizdevās'));
        }
        setSaving(false);
    };

    const handleImprove = async () => {
        if (!preview || !improveText.trim()) return;
        setImproving(true);
        const data = await adminAction('improve_problem', {
            problemText: preview.problemText,
            correctAnswer: preview.correctAnswer,
            sophistTrap: preview.sophistTrap,
            hints: preview.hints,
            instructions: improveText.trim(),
        });
        if (data.problem) {
            setPreview(data.problem);
            setMessage('✅ Uzdevums uzlabots ar AI!');
            setImproveText('');
        } else {
            setMessage('❌ Uzlabošana neizdevās');
        }
        setImproving(false);
    };

    const TOPICS = [
        'Logaritmi un eksponenciālās funkcijas',
        'Kvadrātfunkcija un parabola',
        'Lineāri vienādojumi un nevienādības',
        'Trigonometrija',
        'Ģeometriskās figūras un laukumi',
        'Varbūtība un statistika',
        'Skaitļu teorija',
        'Vektori un koordinātu ģeometrija',
        'Procentu aprēķini',
        'Funkciju analīze',
    ];

    return (
        <div className="space-y-6">
            {/* Generator form */}
            <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-6">
                <h2 className="text-sm font-bold text-zinc-300 uppercase tracking-wider mb-4">
                    🧠 Jauna Uzdevuma Ģenerators
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                    {/* Grade */}
                    <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Klase</label>
                        <select
                            value={grade}
                            onChange={(e) => setGrade(parseInt(e.target.value) as Grade)}
                            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                        >
                            {GRADES.map((g) => (
                                <option key={g} value={g}>{g}. klase</option>
                            ))}
                        </select>
                    </div>

                    {/* Topic */}
                    <div className="md:col-span-2">
                        <label className="text-xs text-zinc-500 mb-1 block">Tēma</label>
                        <div className="flex gap-2">
                            <select
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                            >
                                <option value="">Izvēlieties tēmu...</option>
                                {TOPICS.map((t) => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                            <input
                                type="text"
                                placeholder="Vai brīvs teksts..."
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                    {/* Difficulty */}
                    <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Grūtība: {difficulty}/5</label>
                        <input
                            type="range"
                            min={1}
                            max={5}
                            value={difficulty}
                            onChange={(e) => setDifficulty(parseInt(e.target.value))}
                            className="w-full accent-amber-500"
                        />
                        <div className="flex justify-between text-[10px] text-zinc-600">
                            <span>Viegls</span><span>Grūts</span>
                        </div>
                    </div>
                </div>

                {/* Boss name */}
                <div className="mb-4">
                    <label className="text-xs text-zinc-500 mb-1 block">Boss vārds (neobligāts)</label>
                    <input
                        type="text"
                        placeholder="Piem. 'Sofists Algebriskais'"
                        value={bossName}
                        onChange={(e) => setBossName(e.target.value)}
                        className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm max-w-md"
                    />
                </div>

                {/* Generate button */}
                <button
                    onClick={handleGenerate}
                    disabled={generating || !topic.trim()}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white text-sm font-bold rounded-xl transition-all"
                >
                    {generating ? '⏳ Ģenerē ar AI...' : '🧠 Ģenerēt Uzdevumu'}
                </button>
            </div>

            {/* Status message */}
            <AnimatePresence>
                {message && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm"
                    >
                        {message}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Preview */}
            <AnimatePresence>
                {preview && (
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="bg-zinc-900/60 backdrop-blur-xl border border-indigo-500/30 rounded-2xl p-6 space-y-4"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider">
                                📋 Priekšskatījums
                            </h3>
                            <div className="flex gap-2">
                                <button
                                    onClick={handleSave}
                                    disabled={saving}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 text-white text-sm font-bold rounded-xl transition-all"
                                >
                                    {saving ? '⏳ Saglabā...' : '💾 Saglabāt DB'}
                                </button>
                                <button
                                    onClick={() => setPreview(null)}
                                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm rounded-xl transition-all"
                                >
                                    ✕ Atmest
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Field label="Boss Vārds" value={preview.bossName} />
                            <Field label="Nosaukums" value={preview.title} />
                            <Field label="Apraksts" value={preview.description} full />
                            <Field label="Uzdevuma Teksts" value={preview.problemText} full />
                            <Field label="Pareizā Atbilde" value={preview.correctAnswer} accent="emerald" />
                            <Field label="Sofista Lamata" value={preview.sophistTrap} accent="red" />
                            <Field label="SymPy" value={preview.sympyAnswer || '—'} />
                            <Field label="XP / HP" value={`${preview.xpReward} XP · ${preview.bossMaxHealth} HP`} />
                        </div>

                        {/* Hints */}
                        <div>
                            <span className="text-xs text-zinc-500 font-bold uppercase">Padomi</span>
                            <ol className="mt-1 space-y-1">
                                {preview.hints.map((h, i) => (
                                    <li key={i} className="text-sm text-zinc-300 pl-4">
                                        <span className="text-amber-500 mr-2">{i + 1}.</span>{h}
                                    </li>
                                ))}
                            </ol>
                        </div>

                        {/* AI Improvement */}
                        <div className="border-t border-zinc-800 pt-4">
                            <label className="text-xs text-zinc-500 font-bold uppercase block mb-2">
                                ✨ Uzlabot ar AI
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Piem. 'Padari grūtāku' vai 'Pievieno vairāk soļus'"
                                    value={improveText}
                                    onChange={(e) => setImproveText(e.target.value)}
                                    className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                                />
                                <button
                                    onClick={handleImprove}
                                    disabled={improving || !improveText.trim()}
                                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-700 text-white text-sm font-bold rounded-xl transition-all"
                                >
                                    {improving ? '⏳' : '✨ Uzlabot'}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TAB 2: PROBLEM BANK
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function ProblemBankTab() {
    const [problems, setProblems] = useState<Problem[]>([]);
    const [loading, setLoading] = useState(true);
    const [filterGrade, setFilterGrade] = useState<number | null>(null);
    const [filterTopic, setFilterTopic] = useState('');
    const [expanded, setExpanded] = useState<string | null>(null);
    const [editing, setEditing] = useState<string | null>(null);
    const [editData, setEditData] = useState<Partial<Problem>>({});
    const [message, setMessage] = useState<string | null>(null);
    const [generating, setGenerating] = useState<string | null>(null);

    const fetchProblems = useCallback(async () => {
        const supabase = createClient();
        let query = supabase
            .from('boss_levels')
            .select('*, competency:competency_standards(code, name)')
            .order('grade')
            .order('difficulty');

        if (filterGrade) query = query.eq('grade', filterGrade);
        if (filterTopic) query = query.ilike('topic', `%${filterTopic}%`);

        const { data } = await query;
        setProblems((data as Problem[]) || []);
        setLoading(false);
    }, [filterGrade, filterTopic]);

    useEffect(() => {
        const id = requestAnimationFrame(() => fetchProblems());
        return () => cancelAnimationFrame(id);
    }, [fetchProblems]);

    const toggleActive = async (id: string, currentState: boolean) => {
        await adminAction('update_problem', { id, updates: { is_active: !currentState } });
        fetchProblems();
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Vai tiešām dzēst šo uzdevumu?')) return;
        await adminAction('delete_problem', { id });
        setMessage('🗑️ Uzdevums dzēsts');
        fetchProblems();
    };

    const handleSaveEdit = async (id: string) => {
        await adminAction('update_problem', { id, updates: editData });
        setMessage('✅ Izmaiņas saglabātas');
        setEditing(null);
        setEditData({});
        fetchProblems();
    };

    const handleGenerateVariation = async (templateId: string) => {
        setGenerating(templateId);
        const res = await fetch('/api/problems', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'generate', templateId }),
        });
        const data = await res.json();
        if (data.variation) {
            setMessage(`✅ Variācija ģenerēta: "${data.variation.problemText?.slice(0, 60)}..."`);
        } else {
            setMessage('❌ Variācijas ģenerēšana neizdevās');
        }
        setGenerating(null);
    };

    return (
        <div className="space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap gap-4">
                <select
                    value={filterGrade ?? ''}
                    onChange={(e) => setFilterGrade(e.target.value ? parseInt(e.target.value) : null)}
                    className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                >
                    <option value="">Visas klases</option>
                    <option value="9">9. klase</option>
                    <option value="12">12. klase</option>
                </select>
                <input
                    type="text"
                    placeholder="Meklēt pēc tēmas..."
                    value={filterTopic}
                    onChange={(e) => setFilterTopic(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm w-64"
                />
                <span className="ml-auto text-sm text-zinc-500 flex items-center">
                    {problems.length} uzdevumi
                </span>
            </div>

            {message && (
                <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm">
                    {message}
                </div>
            )}

            {loading ? (
                <div className="text-center py-20 text-zinc-500">Ielādē...</div>
            ) : (
                <div className="space-y-2">
                    {problems.map((p) => (
                        <div
                            key={p.id}
                            className="bg-zinc-900/60 border border-zinc-800/50 rounded-xl overflow-hidden"
                        >
                            {/* Row */}
                            <div className="px-4 py-3 flex items-center gap-3">
                                <button
                                    onClick={() => setExpanded(expanded === p.id ? null : p.id)}
                                    className="text-zinc-500 hover:text-zinc-300 transition-colors"
                                >
                                    {expanded === p.id ? '▼' : '▶'}
                                </button>
                                <div className="flex-1 min-w-0">
                                    <span className="font-medium text-sm">{p.boss_name}</span>
                                    <span className="text-xs text-zinc-500 ml-2">{p.title}</span>
                                </div>
                                <span className="px-2 py-0.5 rounded-full text-xs bg-zinc-800 border border-zinc-700">
                                    {p.grade}. kl.
                                </span>
                                <div className="flex gap-0.5">
                                    {[1, 2, 3, 4, 5].map((d) => (
                                        <div key={d} className={`w-2 h-2 rounded-full ${d <= p.difficulty ? 'bg-amber-500' : 'bg-zinc-800'}`} />
                                    ))}
                                </div>
                                {p.competency && (
                                    <span className="px-2 py-0.5 rounded text-xs bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                                        {p.competency.code}
                                    </span>
                                )}
                                <button
                                    onClick={() => toggleActive(p.id, p.is_active)}
                                    className={`px-2 py-0.5 rounded-full text-xs transition-colors ${p.is_active
                                            ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30'
                                            : 'bg-red-600/20 text-red-400 border border-red-500/30'
                                        }`}
                                >
                                    {p.is_active ? 'Aktīvs' : 'Neaktīvs'}
                                </button>
                                <button
                                    onClick={() => handleGenerateVariation(p.id)}
                                    disabled={generating === p.id}
                                    className="px-3 py-1 text-xs bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 text-white rounded-lg transition-colors"
                                >
                                    {generating === p.id ? '⏳' : '🎲'}
                                </button>
                                <button
                                    onClick={() => { setEditing(p.id); setEditData(p); }}
                                    className="px-3 py-1 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors"
                                >
                                    ✏️
                                </button>
                                <button
                                    onClick={() => handleDelete(p.id)}
                                    className="px-3 py-1 text-xs bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg transition-colors"
                                >
                                    🗑️
                                </button>
                            </div>

                            {/* Expanded detail */}
                            <AnimatePresence>
                                {expanded === p.id && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="border-t border-zinc-800/50 px-4 py-4 bg-zinc-950/50"
                                    >
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                                            <Field label="Uzdevums" value={p.problem_text} full />
                                            <Field label="Pareizā Atbilde" value={p.correct_answer} accent="emerald" />
                                            <Field label="Sofista Lamata" value={p.sophist_trap} accent="red" />
                                            <Field label="SymPy" value={p.sympy_answer || '—'} />
                                            <Field label="XP / HP" value={`${p.xp_reward} XP · ${p.boss_max_health} HP`} />
                                        </div>
                                        {p.hints && p.hints.length > 0 && (
                                            <div className="mt-3">
                                                <span className="text-xs text-zinc-500 font-bold">Padomi:</span>
                                                <ol className="mt-1 space-y-1">
                                                    {p.hints.map((h, i) => (
                                                        <li key={i} className="text-xs text-zinc-400 pl-3">
                                                            {i + 1}. {h}
                                                        </li>
                                                    ))}
                                                </ol>
                                            </div>
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    ))}
                </div>
            )}

            {/* Edit modal */}
            <AnimatePresence>
                {editing && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                        onClick={() => setEditing(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 20 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto"
                        >
                            <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider mb-4">
                                ✏️ Rediģēt Uzdevumu
                            </h3>
                            <div className="space-y-3">
                                <EditField label="Nosaukums" field="title" editData={editData} setEditData={setEditData} />
                                <EditField label="Boss Vārds" field="boss_name" editData={editData} setEditData={setEditData} />
                                <EditField label="Tēma" field="topic" editData={editData} setEditData={setEditData} />
                                <EditField label="Uzdevuma Teksts" field="problem_text" editData={editData} setEditData={setEditData} multiline />
                                <EditField label="Pareizā Atbilde" field="correct_answer" editData={editData} setEditData={setEditData} multiline />
                                <EditField label="Sofista Lamata" field="sophist_trap" editData={editData} setEditData={setEditData} multiline />
                                <EditField label="SymPy Atbilde" field="sympy_answer" editData={editData} setEditData={setEditData} />
                            </div>
                            <div className="flex gap-3 mt-5">
                                <button
                                    onClick={() => handleSaveEdit(editing)}
                                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-xl"
                                >
                                    💾 Saglabāt
                                </button>
                                <button
                                    onClick={() => setEditing(null)}
                                    className="px-5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm rounded-xl"
                                >
                                    Atcelt
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TAB 3: DAILY CHALLENGES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function DailyChallengesTab() {
    const [dailies, setDailies] = useState<DailyChallenge[]>([]);
    const [problems, setProblems] = useState<Pick<Problem, 'id' | 'title' | 'boss_name' | 'grade'>[]>([]);
    const [loading, setLoading] = useState(true);
    const [newDate, setNewDate] = useState('');
    const [selectedBoss, setSelectedBoss] = useState('');
    const [message, setMessage] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        const supabase = createClient();

        const { data: dData } = await supabase
            .from('daily_challenges')
            .select('*, boss_level:boss_levels(title, boss_name, grade)')
            .order('challenge_date', { ascending: false })
            .limit(30);

        setDailies((dData as DailyChallenge[]) || []);

        const { data: pData } = await supabase
            .from('boss_levels')
            .select('id, title, boss_name, grade')
            .eq('is_active', true)
            .order('title');

        setProblems(pData || []);
        setLoading(false);
    }, []);

    useEffect(() => {
        const id = requestAnimationFrame(() => fetchData());
        return () => cancelAnimationFrame(id);
    }, [fetchData]);

    const handleAssign = async () => {
        if (!newDate) return;
        const data = await adminAction('assign_daily', {
            date: newDate,
            bossLevelId: selectedBoss || undefined,
        });
        if (data.daily) {
            setMessage(`✅ Dienas izaicinājums piešķirts: ${newDate}`);
            setNewDate('');
            setSelectedBoss('');
            fetchData();
        } else {
            setMessage('❌ ' + (data.error || 'Neizdevās'));
        }
    };

    const today = new Date().toISOString().split('T')[0];

    return (
        <div className="space-y-6">
            {/* Add new */}
            <div className="bg-zinc-900/60 border border-zinc-800/50 rounded-2xl p-6">
                <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider mb-4">
                    📅 Piešķirt Dienas Izaicinājumu
                </h3>
                <div className="flex flex-wrap gap-3 items-end">
                    <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Datums</label>
                        <input
                            type="date"
                            value={newDate}
                            onChange={(e) => setNewDate(e.target.value)}
                            className="bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                        />
                    </div>
                    <div className="min-w-[240px]">
                        <label className="text-xs text-zinc-500 mb-1 block">Boss (vai random)</label>
                        <select
                            value={selectedBoss}
                            onChange={(e) => setSelectedBoss(e.target.value)}
                            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                        >
                            <option value="">🎲 Nejaušs</option>
                            {problems.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.boss_name} — {p.title} ({p.grade}. kl.)
                                </option>
                            ))}
                        </select>
                    </div>
                    <button
                        onClick={handleAssign}
                        disabled={!newDate}
                        className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 text-white text-sm font-bold rounded-xl transition-all"
                    >
                        📅 Piešķirt
                    </button>
                </div>
            </div>

            {message && (
                <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm">{message}</div>
            )}

            {/* Calendar list */}
            {loading ? (
                <div className="text-center py-12 text-zinc-500">Ielādē...</div>
            ) : (
                <div className="bg-zinc-900/60 border border-zinc-800/50 rounded-2xl overflow-hidden">
                    <div className="px-6 py-3 border-b border-zinc-800/50">
                        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                            Pēdējie 30 Izaicinājumi
                        </h3>
                    </div>
                    {dailies.length === 0 ? (
                        <div className="p-8 text-center text-zinc-500 text-sm">Nav izaicinājumu</div>
                    ) : (
                        <div className="divide-y divide-zinc-800/50">
                            {dailies.map((d) => (
                                <div
                                    key={d.id}
                                    className={`px-6 py-3 flex items-center gap-4 ${d.challenge_date === today ? 'bg-amber-600/5' : ''
                                        }`}
                                >
                                    <span className="text-sm font-mono text-zinc-300 w-24">
                                        {d.challenge_date}
                                    </span>
                                    {d.challenge_date === today && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-600/20 text-amber-400 border border-amber-500/30 font-bold">
                                            ŠODIEN
                                        </span>
                                    )}
                                    <span className="text-sm text-zinc-400 flex-1">
                                        {d.boss_level?.boss_name || '?'} — {d.boss_level?.title || '?'}
                                    </span>
                                    <span className="text-xs text-zinc-600">{d.boss_level?.grade}. kl.</span>
                                    <span className="text-xs text-amber-400 font-mono">+{d.bonus_xp} XP</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TAB 4: CONTENT OVERVIEW / STATS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function ContentStatsTab() {
    const [stats, setStats] = useState<ContentStats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetch = async () => {
            const data = await adminAction('content_stats');
            setStats(data.stats || null);
            setLoading(false);
        };
        const id = requestAnimationFrame(() => fetch());
        return () => cancelAnimationFrame(id);
    }, []);

    if (loading) return <div className="text-center py-20 text-zinc-500">Ielādē statistiku...</div>;
    if (!stats) return <div className="text-center py-20 text-zinc-500">Nav datu</div>;

    return (
        <div className="space-y-6">
            {/* Overview cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                    { icon: '📋', label: 'Kopā uzdevumi', value: stats.totalProblems },
                    { icon: '✅', label: 'Aktīvi', value: stats.activeProblems },
                    { icon: '📅', label: 'Dienas izaicinājumi', value: stats.dailyChallenges.total },
                    { icon: '🔜', label: 'Tuvojošies', value: stats.dailyChallenges.upcoming },
                ].map((s) => (
                    <div key={s.label} className="bg-zinc-900/60 border border-zinc-800/50 rounded-xl p-4 text-center">
                        <span className="text-lg">{s.icon}</span>
                        <div className="text-2xl font-black text-zinc-100 font-mono mt-1">{s.value}</div>
                        <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mt-1">{s.label}</div>
                    </div>
                ))}
            </div>

            {/* By Grade */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-zinc-900/60 border border-zinc-800/50 rounded-2xl p-5">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
                        📊 Pa Klasēm
                    </h3>
                    {Object.entries(stats.byGrade).map(([grade, count]) => (
                        <div key={grade} className="flex items-center gap-3 mb-2">
                            <span className="text-sm text-zinc-300 w-16">{grade}. klase</span>
                            <div className="flex-1 h-4 bg-zinc-800 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-indigo-500 rounded-full"
                                    style={{ width: `${Math.min(100, (count / Math.max(1, stats.totalProblems)) * 100)}%` }}
                                />
                            </div>
                            <span className="text-sm font-mono text-zinc-400 w-8 text-right">{count}</span>
                        </div>
                    ))}
                </div>

                <div className="bg-zinc-900/60 border border-zinc-800/50 rounded-2xl p-5">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
                        📊 Pa Grūtību
                    </h3>
                    {[1, 2, 3, 4, 5].map((d) => {
                        const count = stats.byDifficulty[d] || 0;
                        return (
                            <div key={d} className="flex items-center gap-3 mb-2">
                                <div className="w-16 flex gap-0.5">
                                    {[1, 2, 3, 4, 5].map((i) => (
                                        <div key={i} className={`w-2 h-2 rounded-full ${i <= d ? 'bg-amber-500' : 'bg-zinc-800'}`} />
                                    ))}
                                </div>
                                <div className="flex-1 h-4 bg-zinc-800 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-amber-500 rounded-full"
                                        style={{ width: `${Math.min(100, (count / Math.max(1, stats.totalProblems)) * 100)}%` }}
                                    />
                                </div>
                                <span className="text-sm font-mono text-zinc-400 w-8 text-right">{count}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Topics heatmap */}
            <div className="bg-zinc-900/60 border border-zinc-800/50 rounded-2xl p-5">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
                    🗂️ Pa Tēmām
                </h3>
                <div className="flex flex-wrap gap-2">
                    {Object.entries(stats.byTopic)
                        .sort(([, a], [, b]) => b - a)
                        .map(([topic, count]) => {
                            const intensity = Math.min(count * 20, 100);
                            return (
                                <div
                                    key={topic}
                                    className="px-3 py-2 rounded-xl border border-zinc-700/50 text-xs"
                                    style={{ backgroundColor: `rgba(99, 102, 241, ${intensity / 300})` }}
                                >
                                    <span className="text-zinc-300">{topic}</span>
                                    <span className="ml-1.5 font-mono text-indigo-400 font-bold">{count}</span>
                                </div>
                            );
                        })}
                </div>
            </div>

            {/* Competency coverage */}
            <div className="bg-zinc-900/60 border border-zinc-800/50 rounded-2xl p-5">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
                    🎯 Kompetences Pārklājums
                </h3>
                {stats.competencyCoverage.length === 0 ? (
                    <p className="text-sm text-zinc-600">Nav kompetenču datu</p>
                ) : (
                    <div className="space-y-2">
                        {stats.competencyCoverage.map((c) => (
                            <div key={c.code} className="flex items-center gap-3">
                                <span className={`px-2 py-0.5 rounded text-xs font-mono ${c.problemCount > 0
                                        ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30'
                                        : 'bg-red-600/20 text-red-400 border border-red-500/30'
                                    }`}>
                                    {c.code}
                                </span>
                                <span className="text-xs text-zinc-400 flex-1 truncate">{c.name}</span>
                                <span className="text-[10px] text-zinc-600">{c.domain}</span>
                                <span className="text-xs font-mono text-zinc-400 w-6 text-right">{c.problemCount}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Uncovered competencies */}
            {stats.uncoveredCompetencies.length > 0 && (
                <div className="bg-red-600/5 border border-red-500/20 rounded-2xl p-5">
                    <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider mb-3">
                        ⚠️ Neaptvertos Standarti ({stats.uncoveredCompetencies.length})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {stats.uncoveredCompetencies.map((c) => (
                            <span
                                key={c.code}
                                className="px-2 py-1 rounded-lg text-xs bg-red-600/10 text-red-300 border border-red-500/20"
                                title={c.name}
                            >
                                {c.code} — {c.name}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SHARED COMPONENTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function Field({ label, value, accent, full }: {
    label: string;
    value: string;
    accent?: 'emerald' | 'red';
    full?: boolean;
}) {
    const color = accent === 'emerald'
        ? 'text-emerald-300 bg-emerald-900/15 border-emerald-700/30'
        : accent === 'red'
            ? 'text-red-300 bg-red-900/15 border-red-700/30'
            : 'text-zinc-300 bg-zinc-800/40 border-zinc-700/30';

    return (
        <div className={full ? 'md:col-span-2' : ''}>
            <span className="text-[10px] text-zinc-500 font-bold uppercase">{label}</span>
            <div className={`mt-1 text-sm px-3 py-2 rounded-lg border ${color}`}>
                {value}
            </div>
        </div>
    );
}

function EditField({ label, field, editData, setEditData, multiline }: {
    label: string;
    field: string;
    editData: Record<string, unknown>;
    setEditData: (d: Record<string, unknown>) => void;
    multiline?: boolean;
}) {
    const Tag = multiline ? 'textarea' : 'input';
    return (
        <div>
            <label className="text-xs text-zinc-500 mb-1 block">{label}</label>
            <Tag
                value={(editData[field] as string) || ''}
                onChange={(e) => setEditData({ ...editData, [field]: e.target.value })}
                className={`w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm ${multiline ? 'min-h-[80px] resize-y' : ''
                    }`}
                rows={multiline ? 3 : undefined}
            />
        </div>
    );
}
