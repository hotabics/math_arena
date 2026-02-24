'use client';

import { motion, AnimatePresence } from 'framer-motion';
import type { SessionListItem } from '@/lib/sessions/useSession';

interface SessionSidebarProps {
    isOpen: boolean;
    onClose: () => void;
    sessions: SessionListItem[];
    activeSessionId: string | null;
    onNewSession: () => void;
    onResumeSession: (sessionId: string) => void;
    loading?: boolean;
}

const statusLabels: Record<string, { text: string; color: string }> = {
    active: { text: 'Aktīva', color: 'text-amber-400 bg-amber-400/10 border-amber-400/20' },
    completed: { text: 'Pabeigta', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' },
    abandoned: { text: 'Pamesta', color: 'text-zinc-400 bg-zinc-400/10 border-zinc-400/20' },
};

function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('lv-LV', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export default function SessionSidebar({
    isOpen,
    onClose,
    sessions,
    activeSessionId,
    onNewSession,
    onResumeSession,
    loading,
}: SessionSidebarProps) {
    return (
        <>
            {/* Backdrop */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
                        onClick={onClose}
                    />
                )}
            </AnimatePresence>

            {/* Sidebar */}
            <AnimatePresence>
                {isOpen && (
                    <motion.aside
                        initial={{ x: -320, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: -320, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                        className="fixed left-0 top-0 bottom-0 w-80 bg-zinc-950 border-r border-zinc-800/50 z-50 flex flex-col shadow-2xl shadow-black/60"
                    >
                        {/* Header */}
                        <div className="shrink-0 border-b border-zinc-800/50 px-5 py-4 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-sm">📋</span>
                                <h2 className="text-sm font-bold text-zinc-200 uppercase tracking-wider">
                                    Sesijas
                                </h2>
                            </div>
                            <button
                                onClick={onClose}
                                className="w-7 h-7 rounded-lg bg-zinc-800/50 hover:bg-zinc-700/50 flex items-center justify-center text-zinc-400 hover:text-zinc-200 transition-colors text-sm"
                            >
                                ✕
                            </button>
                        </div>

                        {/* New Session button */}
                        <div className="px-4 py-3">
                            <button
                                onClick={() => {
                                    onNewSession();
                                    onClose();
                                }}
                                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-all duration-200 shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
                            >
                                <span>⚔️</span>
                                Jauna sesija
                            </button>
                        </div>

                        {/* Session list */}
                        <div className="flex-1 overflow-y-auto scrollbar-thin px-3 pb-4">
                            {loading ? (
                                <div className="p-4 text-center text-zinc-500 text-sm animate-pulse">
                                    Ielādē sesijas...
                                </div>
                            ) : sessions.length === 0 ? (
                                <div className="p-6 text-center">
                                    <span className="text-2xl mb-2 block">📭</span>
                                    <p className="text-zinc-500 text-sm">Nav nevienas sesijas</p>
                                    <p className="text-zinc-600 text-xs mt-1">
                                        Sāc savu pirmo cīņu!
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    {sessions.map((session) => {
                                        const status = statusLabels[session.status] || statusLabels.active;
                                        const isActive = session.id === activeSessionId;

                                        return (
                                            <button
                                                key={session.id}
                                                onClick={() => {
                                                    onResumeSession(session.id);
                                                    onClose();
                                                }}
                                                className={`w-full text-left rounded-xl px-3.5 py-3 transition-all duration-200 group ${isActive
                                                        ? 'bg-indigo-950/30 border border-indigo-500/30'
                                                        : 'hover:bg-zinc-900/60 border border-transparent'
                                                    }`}
                                            >
                                                <div className="flex items-center justify-between mb-1">
                                                    <p className="text-sm font-medium text-zinc-200 truncate pr-2 group-hover:text-zinc-100">
                                                        {session.title}
                                                    </p>
                                                    {isActive && (
                                                        <span className="text-[8px] text-indigo-400 uppercase tracking-wider font-bold shrink-0">
                                                            ●
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className={`text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded border ${status.color}`}
                                                    >
                                                        {status.text}
                                                    </span>
                                                    <span className="text-[10px] text-zinc-600">
                                                        {formatDate(session.updated_at)}
                                                    </span>
                                                    {session.score > 0 && (
                                                        <span className="text-[10px] text-zinc-500 font-mono ml-auto">
                                                            {session.score}pts
                                                        </span>
                                                    )}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </motion.aside>
                )}
            </AnimatePresence>
        </>
    );
}
