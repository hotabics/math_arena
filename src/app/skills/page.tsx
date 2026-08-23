'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Grade } from '@/lib/grade';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import { DOMAIN_COLORS, type SkillDomain } from '@/lib/progression/skillTreeData';

interface MathNode {
    code: string;
    name: string;
    description: string;
    icon: string;
    domain: SkillDomain;
    grade: Grade;
    x: number;
    y: number;
    prerequisites: string[];
    mastery: number;
    unlocked: boolean;
    mastered: boolean;
}

interface StratagemNode {
    cardId: string;
    name: string;
    icon: string;
    description: string;
    unlockLevel: number;
    x: number;
    y: number;
    prerequisiteCardId: string | null;
    unlocked: boolean;
}

type Tab = 'math' | 'stratagems';

export default function SkillsPage() {
    const { profile } = useAuth();
    const [tab, setTab] = useState<Tab>('math');
    const [mathNodes, setMathNodes] = useState<MathNode[]>([]);
    const [stratagemNodes, setStratagemNodes] = useState<StratagemNode[]>([]);
    const [selectedNode, setSelectedNode] = useState<MathNode | StratagemNode | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchTree = useCallback(async () => {
        if (!profile) return;
        setLoading(true);
        const band = profile.grade <= 8 ? 'basic' : 'secondary';
        const res = await fetch(`/api/skills?userId=${profile.id}&level=${profile.level}&band=${band}`);
        const data = await res.json();
        setMathNodes(data.mathNodes || []);
        setStratagemNodes(data.stratagemNodes || []);
        setLoading(false);
    }, [profile]);

    useEffect(() => {
        if (profile) {
            const id = requestAnimationFrame(() => fetchTree());
            return () => cancelAnimationFrame(id);
        }
    }, [profile, fetchTree]);

    const masteredCount = mathNodes.filter((n) => n.mastered).length;
    const unlockedStratagems = stratagemNodes.filter((n) => n.unlocked).length;

    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100">
            {/* Ambient */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-0 left-1/3 w-[600px] h-[400px] bg-purple-600/5 rounded-full blur-[140px]" />
                <div className="absolute bottom-0 right-1/3 w-[500px] h-[300px] bg-indigo-600/5 rounded-full blur-[120px]" />
            </div>

            <div className="relative max-w-4xl mx-auto px-4 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200 transition-colors">
                        ← Arēna
                    </Link>
                    <h1 className="text-xl font-bold">🌳 Prasmju Koks</h1>
                    <Link href="/profile" className="text-sm text-zinc-400 hover:text-zinc-200 transition-colors">
                        Profils →
                    </Link>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 mb-6 justify-center">
                    {([
                        { id: 'math' as Tab, label: '📐 Matemātika', count: `${masteredCount}/${mathNodes.length}` },
                        { id: 'stratagems' as Tab, label: '🃏 Stratagēmas', count: `${unlockedStratagems}/${stratagemNodes.length}` },
                    ]).map((t) => (
                        <button
                            key={t.id}
                            onClick={() => { setTab(t.id); setSelectedNode(null); }}
                            className={`px-5 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === t.id
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                                    : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                                }`}
                        >
                            {t.label}
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tab === t.id ? 'bg-white/20' : 'bg-zinc-800'
                                }`}>
                                {t.count}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Domain legend (math tab) */}
                {tab === 'math' && (
                    <div className="flex flex-wrap gap-3 justify-center mb-4">
                        {Object.entries(DOMAIN_COLORS).map(([domain, cfg]) => (
                            <div key={domain} className="flex items-center gap-1.5">
                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cfg.fill }} />
                                <span className="text-[10px] text-zinc-400 uppercase tracking-wider">{cfg.label}</span>
                            </div>
                        ))}
                    </div>
                )}

                {loading ? (
                    <div className="text-center py-20 text-zinc-500 animate-pulse">Ielādē prasmju koku...</div>
                ) : (
                    <div className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-4 overflow-x-auto">
                        {tab === 'math' ? (
                            <MathTreeSVG nodes={mathNodes} onSelect={setSelectedNode} selected={selectedNode} />
                        ) : (
                            <StratagemTreeSVG nodes={stratagemNodes} onSelect={setSelectedNode} selected={selectedNode} />
                        )}
                    </div>
                )}

                {/* Detail popover */}
                <AnimatePresence>
                    {selectedNode && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 10 }}
                            className="mt-4 bg-zinc-900/80 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-5"
                        >
                            <div className="flex items-center gap-3 mb-3">
                                <span className="text-2xl">{'icon' in selectedNode ? selectedNode.icon : '🃏'}</span>
                                <div>
                                    <h3 className="font-bold text-zinc-100">{selectedNode.name}</h3>
                                    <p className="text-xs text-zinc-500">{selectedNode.description}</p>
                                </div>
                                <button
                                    onClick={() => setSelectedNode(null)}
                                    className="ml-auto text-zinc-500 hover:text-zinc-300 text-sm"
                                >✕</button>
                            </div>

                            {'mastery' in selectedNode ? (
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs text-zinc-400">
                                        <span>Meistarība</span>
                                        <span className="font-mono">{selectedNode.mastery}%</span>
                                    </div>
                                    <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                                        <div
                                            className="h-full rounded-full transition-all duration-700"
                                            style={{
                                                width: `${selectedNode.mastery}%`,
                                                backgroundColor: selectedNode.mastered ? '#f59e0b' : DOMAIN_COLORS[selectedNode.domain].fill,
                                            }}
                                        />
                                    </div>
                                    <div className="flex justify-between text-[10px] text-zinc-500">
                                        <span>{selectedNode.grade}. klase · {DOMAIN_COLORS[selectedNode.domain].label}</span>
                                        <span>{selectedNode.unlocked ? (selectedNode.mastered ? '⭐ Apgūts' : '🔓 Atvērts') : '🔒 Bloķēts'}</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex justify-between text-xs text-zinc-400">
                                    <span>Nepieciešamais līmenis: <strong className="text-zinc-200">{selectedNode.unlockLevel}</strong></span>
                                    <span>{selectedNode.unlocked ? '🔓 Atvērts' : '🔒 Bloķēts'}</span>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}

// ─── Math Tree SVG ───────────────────────────────────────────
function MathTreeSVG({
    nodes,
    onSelect,
    selected,
}: {
    nodes: MathNode[];
    onSelect: (n: MathNode) => void;
    selected: MathNode | StratagemNode | null;
}) {
    const nodeR = 24;

    return (
        <svg viewBox="0 0 640 480" className="w-full h-auto min-w-[500px]">
            <defs>
                {Object.entries(DOMAIN_COLORS).map(([domain, cfg]) => (
                    <filter key={domain} id={`glow-${domain}`}>
                        <feGaussianBlur stdDeviation="4" result="blur" />
                        <feFlood floodColor={cfg.glow} />
                        <feComposite in2="blur" operator="in" />
                        <feMerge>
                            <feMergeNode />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                ))}
                <filter id="glow-gold">
                    <feGaussianBlur stdDeviation="6" result="blur" />
                    <feFlood floodColor="rgba(245,158,11,0.5)" />
                    <feComposite in2="blur" operator="in" />
                    <feMerge>
                        <feMergeNode />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
            </defs>

            {/* Edges */}
            {nodes.map((node) =>
                node.prerequisites.map((prereqCode) => {
                    const prereq = nodes.find((n) => n.code === prereqCode);
                    if (!prereq) return null;
                    return (
                        <line
                            key={`${prereqCode}-${node.code}`}
                            x1={prereq.x}
                            y1={prereq.y}
                            x2={node.x}
                            y2={node.y}
                            stroke={node.unlocked ? DOMAIN_COLORS[node.domain].stroke : '#3f3f46'}
                            strokeWidth={node.unlocked ? 2 : 1}
                            strokeDasharray={node.unlocked ? undefined : '4,4'}
                            opacity={node.unlocked ? 0.6 : 0.3}
                        />
                    );
                })
            )}

            {/* Nodes */}
            {nodes.map((node) => {
                const colors = DOMAIN_COLORS[node.domain];
                const isSelected = selected && 'code' in selected && selected.code === node.code;

                return (
                    <g
                        key={node.code}
                        onClick={() => onSelect(node)}
                        className="cursor-pointer"
                        filter={node.mastered ? 'url(#glow-gold)' : node.unlocked ? `url(#glow-${node.domain})` : undefined}
                    >
                        {/* Background circle */}
                        <circle
                            cx={node.x}
                            cy={node.y}
                            r={nodeR}
                            fill={node.unlocked ? colors.fill : '#27272a'}
                            stroke={isSelected ? '#fff' : node.mastered ? '#f59e0b' : node.unlocked ? colors.stroke : '#3f3f46'}
                            strokeWidth={isSelected ? 3 : 2}
                            opacity={node.unlocked ? 1 : 0.5}
                        />

                        {/* Mastery ring */}
                        {node.unlocked && node.mastery > 0 && (
                            <circle
                                cx={node.x}
                                cy={node.y}
                                r={nodeR + 4}
                                fill="none"
                                stroke={node.mastered ? '#f59e0b' : colors.stroke}
                                strokeWidth={2}
                                strokeDasharray={`${(node.mastery / 100) * 2 * Math.PI * (nodeR + 4)} ${2 * Math.PI * (nodeR + 4)}`}
                                strokeDashoffset={0.25 * 2 * Math.PI * (nodeR + 4)}
                                opacity={0.6}
                            />
                        )}

                        {/* Icon */}
                        <text
                            x={node.x}
                            y={node.y + 1}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="16"
                            opacity={node.unlocked ? 1 : 0.4}
                        >
                            {node.unlocked ? node.icon : '🔒'}
                        </text>

                        {/* Label */}
                        <text
                            x={node.x}
                            y={node.y + nodeR + 14}
                            textAnchor="middle"
                            fontSize="9"
                            fill={node.unlocked ? '#d4d4d8' : '#52525b'}
                            fontWeight="500"
                        >
                            {node.name}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}

// ─── Stratagem Tree SVG ──────────────────────────────────────
function StratagemTreeSVG({
    nodes,
    onSelect,
    selected,
}: {
    nodes: StratagemNode[];
    onSelect: (n: StratagemNode) => void;
    selected: MathNode | StratagemNode | null;
}) {
    const nodeR = 28;

    return (
        <svg viewBox="0 0 400 420" className="w-full h-auto max-w-[400px] mx-auto">
            <defs>
                <filter id="glow-stratagem">
                    <feGaussianBlur stdDeviation="5" result="blur" />
                    <feFlood floodColor="rgba(99,102,241,0.4)" />
                    <feComposite in2="blur" operator="in" />
                    <feMerge>
                        <feMergeNode />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
            </defs>

            {/* Edges */}
            {nodes.map((node) => {
                if (!node.prerequisiteCardId) return null;
                const prereq = nodes.find((n) => n.cardId === node.prerequisiteCardId);
                if (!prereq) return null;
                return (
                    <line
                        key={`${prereq.cardId}-${node.cardId}`}
                        x1={prereq.x}
                        y1={prereq.y}
                        x2={node.x}
                        y2={node.y}
                        stroke={node.unlocked ? '#6366f1' : '#3f3f46'}
                        strokeWidth={node.unlocked ? 2 : 1}
                        strokeDasharray={node.unlocked ? undefined : '4,4'}
                        opacity={node.unlocked ? 0.6 : 0.3}
                    />
                );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
                const isSelected = selected && 'cardId' in selected && selected.cardId === node.cardId;

                return (
                    <g
                        key={node.cardId}
                        onClick={() => onSelect(node)}
                        className="cursor-pointer"
                        filter={node.unlocked ? 'url(#glow-stratagem)' : undefined}
                    >
                        <circle
                            cx={node.x}
                            cy={node.y}
                            r={nodeR}
                            fill={node.unlocked ? '#4f46e5' : '#27272a'}
                            stroke={isSelected ? '#fff' : node.unlocked ? '#818cf8' : '#3f3f46'}
                            strokeWidth={isSelected ? 3 : 2}
                            opacity={node.unlocked ? 1 : 0.5}
                        />

                        <text
                            x={node.x}
                            y={node.y + 1}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="20"
                            opacity={node.unlocked ? 1 : 0.4}
                        >
                            {node.unlocked ? node.icon : '🔒'}
                        </text>

                        <text
                            x={node.x}
                            y={node.y + nodeR + 16}
                            textAnchor="middle"
                            fontSize="10"
                            fill={node.unlocked ? '#d4d4d8' : '#52525b'}
                            fontWeight="500"
                        >
                            {node.name}
                        </text>

                        <text
                            x={node.x}
                            y={node.y + nodeR + 28}
                            textAnchor="middle"
                            fontSize="8"
                            fill="#71717a"
                        >
                            Lv.{node.unlockLevel}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}
