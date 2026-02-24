'use client';

/**
 * useCoopRoom — Supabase Realtime hook for co-op rooms.
 *
 * Subscribes to room changes, manages presence, syncs whiteboard,
 * detects team combos, and supports card play/reset.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { CoopRoom, CoopMessage } from './coopEngine';
import { checkCombo, type TeamCombo } from './teamCards';
import type { CardEffect } from '@/lib/stratagems/cards';

export interface CoopPresence {
    userId: string;
    displayName: string;
    isTyping: boolean;
    online: boolean;
}

export interface WhiteboardStroke {
    points: { x: number; y: number }[];
    color: string;
    width: number;
    userId: string;
}

export interface UseCoopRoomReturn {
    room: CoopRoom | null;
    presence: CoopPresence[];
    loading: boolean;
    sendMessage: (msg: CoopMessage) => Promise<void>;
    sendWhiteboardStroke: (stroke: WhiteboardStroke) => void;
    sendWhiteboardClear: () => void;
    incomingStroke: WhiteboardStroke | null;
    onWhiteboardClear: boolean;
    setTyping: (isTyping: boolean) => void;
    playCard: (userId: string, cardEffect: string) => Promise<void>;
    resetCards: () => Promise<void>;
    updateBossHealth: (newHealth: number) => Promise<void>;
    activeCombo: TeamCombo | null;
}

export function useCoopRoom(roomId: string | null, userId: string | null, displayName: string): UseCoopRoomReturn {
    const [room, setRoom] = useState<CoopRoom | null>(null);
    const [presence, setPresence] = useState<CoopPresence[]>([]);
    const [loading, setLoading] = useState(true);
    const [incomingStroke, setIncomingStroke] = useState<WhiteboardStroke | null>(null);
    const [onWhiteboardClear, setOnWhiteboardClear] = useState(false);
    const [activeCombo, setActiveCombo] = useState<TeamCombo | null>(null);
    const channelRef = useRef<RealtimeChannel | null>(null);

    // Subscribe to room changes
    useEffect(() => {
        if (!roomId || !userId) return;

        const supabase = createClient();

        // Fetch initial room state
        const fetchRoom = async () => {
            const { data } = await supabase
                .from('coop_rooms')
                .select('*')
                .eq('id', roomId)
                .single();

            if (data) {
                setRoom(mapRow(data));
            }
            setLoading(false);
        };

        fetchRoom();

        // Subscribe to realtime changes
        const channel = supabase.channel(`coop-${roomId}`, {
            config: { presence: { key: userId } },
        });

        // Room state changes
        channel.on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'coop_rooms', filter: `id=eq.${roomId}` },
            (payload) => {
                if (payload.new) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const mapped = mapRow(payload.new as any);
                    setRoom(mapped);

                    // Detect combo from card updates
                    const combo = checkCombo(
                        mapped.hostCard as CardEffect | null,
                        mapped.guestCard as CardEffect | null
                    );
                    if (combo) {
                        setActiveCombo(combo);
                        // Auto-clear combo after 4 seconds
                        setTimeout(() => setActiveCombo(null), 4000);
                    }
                }
            }
        );

        // Whiteboard broadcasts
        channel.on('broadcast', { event: 'whiteboard' }, (payload) => {
            setIncomingStroke(payload.payload as WhiteboardStroke);
        });

        // Whiteboard clear broadcast
        channel.on('broadcast', { event: 'whiteboard_clear' }, () => {
            setOnWhiteboardClear(true);
            setTimeout(() => setOnWhiteboardClear(false), 100);
        });

        // Presence
        channel.on('presence', { event: 'sync' }, () => {
            const state = channel.presenceState();
            const users: CoopPresence[] = [];
            for (const [, entries] of Object.entries(state)) {
                for (const entry of entries as unknown as Array<{ userId: string; displayName: string; isTyping: boolean }>) {
                    users.push({
                        userId: entry.userId,
                        displayName: entry.displayName,
                        isTyping: entry.isTyping || false,
                        online: true,
                    });
                }
            }
            setPresence(users);
        });

        channel.subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
                await channel.track({
                    userId,
                    displayName,
                    isTyping: false,
                });
            }
        });

        channelRef.current = channel;

        return () => {
            channel.unsubscribe();
            channelRef.current = null;
        };
    }, [roomId, userId, displayName]);

    // Send a chat message (append to room messages array)
    const sendMessage = useCallback(async (msg: CoopMessage) => {
        if (!roomId || !room) return;
        const supabase = createClient();

        const updated = [...room.messages, msg];
        await supabase
            .from('coop_rooms')
            .update({ messages: updated, updated_at: new Date().toISOString() })
            .eq('id', roomId);
    }, [roomId, room]);

    // Broadcast whiteboard stroke
    const sendWhiteboardStroke = useCallback((stroke: WhiteboardStroke) => {
        channelRef.current?.send({
            type: 'broadcast',
            event: 'whiteboard',
            payload: stroke,
        });
    }, []);

    // Broadcast whiteboard clear
    const sendWhiteboardClear = useCallback(() => {
        channelRef.current?.send({
            type: 'broadcast',
            event: 'whiteboard_clear',
            payload: {},
        });
    }, []);

    // Update typing status
    const setTyping = useCallback((isTyping: boolean) => {
        channelRef.current?.track({
            userId,
            displayName,
            isTyping,
        });
    }, [userId, displayName]);

    // Play a card
    const playCard = useCallback(async (playerId: string, cardEffect: string) => {
        if (!roomId || !room) return;
        const supabase = createClient();

        const isHost = playerId === room.hostId;
        await supabase
            .from('coop_rooms')
            .update({
                [isHost ? 'host_card' : 'guest_card']: cardEffect,
                updated_at: new Date().toISOString(),
            })
            .eq('id', roomId);
    }, [roomId, room]);

    // Reset both cards after combo or AI response
    const resetCards = useCallback(async () => {
        if (!roomId) return;
        const supabase = createClient();

        await supabase
            .from('coop_rooms')
            .update({
                host_card: null,
                guest_card: null,
                updated_at: new Date().toISOString(),
            })
            .eq('id', roomId);
    }, [roomId]);

    // Update boss health
    const updateBossHealth = useCallback(async (newHealth: number) => {
        if (!roomId) return;
        const supabase = createClient();

        const status = newHealth <= 0 ? 'completed' : undefined;
        await supabase
            .from('coop_rooms')
            .update({
                boss_health: Math.max(0, newHealth),
                ...(status ? { status } : {}),
                updated_at: new Date().toISOString(),
            })
            .eq('id', roomId);
    }, [roomId]);

    return {
        room,
        presence,
        loading,
        sendMessage,
        sendWhiteboardStroke,
        sendWhiteboardClear,
        incomingStroke,
        onWhiteboardClear,
        setTyping,
        playCard,
        resetCards,
        updateBossHealth,
        activeCombo,
    };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapRow(row: any): CoopRoom {
    return {
        id: row.id,
        roomCode: row.room_code,
        hostId: row.host_id,
        guestId: row.guest_id,
        bossLevelId: row.boss_level_id,
        status: row.status,
        bossHealth: row.boss_health,
        bossMaxHealth: row.boss_max_health,
        messages: (row.messages || []) as CoopMessage[],
        hostCard: row.host_card,
        guestCard: row.guest_card,
    };
}
