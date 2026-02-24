'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface SessionMessage {
    role: 'user' | 'socrates' | 'sophist' | 'system';
    content: string;
    timestamp: number;
}

export interface SessionData {
    id: string;
    user_id: string;
    boss_level_id: string | null;
    title: string;
    agent_type: string;
    messages: SessionMessage[];
    status: 'active' | 'completed' | 'abandoned';
    score: number;
    boss_health: number;
    progress: number;
    card_states: unknown[];
    created_at: string;
    updated_at: string;
}

export interface SessionListItem {
    id: string;
    title: string;
    status: string;
    score: number;
    agent_type: string;
    created_at: string;
    updated_at: string;
}

export interface UseSessionReturn {
    /** Currently active session */
    activeSession: SessionData | null;
    /** List of user's sessions */
    sessions: SessionListItem[];
    /** Whether we're loading initial data */
    loading: boolean;
    /** Create a new session */
    createSession: (userId: string, bossLevelId?: string) => Promise<string | null>;
    /** Load a specific session */
    loadSession: (sessionId: string) => Promise<SessionData | null>;
    /** Save messages and metadata to the active session */
    saveMessages: (
        messages: SessionMessage[],
        metadata?: { bossHealth?: number; progress?: number; score?: number; agentType?: string }
    ) => Promise<void>;
    /** Mark session as completed */
    completeSession: (score?: number) => Promise<void>;
    /** Mark session as abandoned */
    abandonSession: () => Promise<void>;
    /** Refresh the session list */
    refreshSessions: (userId: string) => Promise<void>;
    /** Set a session as active (from list) */
    resumeSession: (sessionId: string) => Promise<void>;
}

export function useSession(): UseSessionReturn {
    const [activeSession, setActiveSession] = useState<SessionData | null>(null);
    const [sessions, setSessions] = useState<SessionListItem[]>([]);
    const [loading] = useState(false);
    const channelRef = useRef<RealtimeChannel | null>(null);
    const supabase = createClient();

    // Subscribe to realtime changes on the active session
    useEffect(() => {
        if (!activeSession?.id) return;

        // Clean up previous channel
        if (channelRef.current) {
            supabase.removeChannel(channelRef.current);
        }

        const channel = supabase
            .channel(`session-${activeSession.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'chat_sessions',
                    filter: `id=eq.${activeSession.id}`,
                },
                (payload) => {
                    // Update local state with remote changes (for co-op sync)
                    const updated = payload.new as SessionData;
                    setActiveSession((prev) => {
                        if (!prev) return updated;
                        // Only update if the remote change is newer
                        if (new Date(updated.updated_at) > new Date(prev.updated_at)) {
                            return updated;
                        }
                        return prev;
                    });
                }
            )
            .subscribe();

        channelRef.current = channel;

        return () => {
            supabase.removeChannel(channel);
        };
    }, [activeSession?.id, supabase]);

    const refreshSessions = useCallback(
        async (userId: string) => {
            const { data } = await supabase
                .from('chat_sessions')
                .select('id, title, status, score, agent_type, created_at, updated_at')
                .eq('user_id', userId)
                .order('updated_at', { ascending: false })
                .limit(20);

            if (data) {
                setSessions(data);
            }
        },
        [supabase]
    );

    const createSession = useCallback(
        async (userId: string, bossLevelId?: string): Promise<string | null> => {
            const initialMessage: SessionMessage = {
                role: 'system',
                content:
                    '⚔️ Boss Fight sākas! Sofists apgalvo: "log₂(8) = 2, jo 2² = 8." Vai viņam ir taisnība? Pamato savu atbildi!',
                timestamp: Date.now(),
            };

            const { data, error } = await supabase
                .from('chat_sessions')
                .insert({
                    user_id: userId,
                    boss_level_id: bossLevelId || null,
                    title: 'Logaritmu Labirints',
                    messages: [initialMessage],
                    status: 'active',
                    boss_health: 100,
                    progress: 0,
                })
                .select()
                .single();

            if (error || !data) {
                console.error('Failed to create session:', error);
                return null;
            }

            setActiveSession(data as SessionData);
            return data.id;
        },
        [supabase]
    );

    const loadSession = useCallback(
        async (sessionId: string): Promise<SessionData | null> => {
            const { data, error } = await supabase
                .from('chat_sessions')
                .select('*')
                .eq('id', sessionId)
                .single();

            if (error || !data) {
                console.error('Failed to load session:', error);
                return null;
            }

            const session = data as SessionData;
            setActiveSession(session);
            return session;
        },
        [supabase]
    );

    const resumeSession = useCallback(
        async (sessionId: string) => {
            await loadSession(sessionId);
        },
        [loadSession]
    );

    const saveMessages = useCallback(
        async (
            messages: SessionMessage[],
            metadata?: { bossHealth?: number; progress?: number; score?: number; agentType?: string }
        ) => {
            if (!activeSession?.id) return;

            const updateData: Record<string, unknown> = {
                messages,
                updated_at: new Date().toISOString(),
            };

            if (metadata?.bossHealth !== undefined) updateData.boss_health = metadata.bossHealth;
            if (metadata?.progress !== undefined) updateData.progress = metadata.progress;
            if (metadata?.score !== undefined) updateData.score = metadata.score;
            if (metadata?.agentType) updateData.agent_type = metadata.agentType;

            const { error } = await supabase
                .from('chat_sessions')
                .update(updateData)
                .eq('id', activeSession.id);

            if (error) {
                console.error('Failed to save session:', error);
            } else {
                // Update local state
                setActiveSession((prev) =>
                    prev ? { ...prev, ...updateData, messages } as SessionData : prev
                );
            }
        },
        [activeSession, supabase]
    );

    const completeSession = useCallback(
        async (score?: number) => {
            if (!activeSession?.id) return;

            const { error } = await supabase
                .from('chat_sessions')
                .update({
                    status: 'completed',
                    score: score ?? activeSession.score,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', activeSession.id);

            if (!error) {
                setActiveSession((prev) =>
                    prev ? { ...prev, status: 'completed', score: score ?? prev.score } : prev
                );
            }
        },
        [activeSession, supabase]
    );

    const abandonSession = useCallback(async () => {
        if (!activeSession?.id) return;

        const { error } = await supabase
            .from('chat_sessions')
            .update({
                status: 'abandoned',
                updated_at: new Date().toISOString(),
            })
            .eq('id', activeSession.id);

        if (!error) {
            setActiveSession((prev) =>
                prev ? { ...prev, status: 'abandoned' } : prev
            );
        }
    }, [activeSession, supabase]);



    return {
        activeSession,
        sessions,
        loading,
        createSession,
        loadSession,
        saveMessages,
        completeSession,
        abandonSession,
        refreshSessions,
        resumeSession,
    };
}
