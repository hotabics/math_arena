/**
 * Co-op Engine — room creation, joining, boss configuration.
 */

import { createClient } from '@/lib/supabase/client';

// ─── Co-op Boss Config ───────────────────────────────────────
export const COOP_BOSS_HEALTH_MULTIPLIER = 1.5;
export const COOP_XP_MULTIPLIER = 1.25;

/**
 * Generate a 6-character alphanumeric room code.
 */
function generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 for clarity
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}

export interface CoopBossProblem {
    id: string;
    title: string;
    description: string;
    grade: number;
    topic: string;
    difficulty: number;
    problemText: string;
    correctAnswer: string;
    sophistTrap: string;
    hints: string[];
    xpReward: number;
    bossMaxHealth: number;
    bossName: string;
}

export interface CoopRoom {
    id: string;
    roomCode: string;
    hostId: string;
    guestId: string | null;
    bossLevelId: string;
    status: 'waiting' | 'active' | 'completed' | 'abandoned';
    bossHealth: number;
    bossMaxHealth: number;
    messages: CoopMessage[];
    hostCard: string | null;
    guestCard: string | null;
}

export interface CoopMessage {
    role: 'user' | 'socrates' | 'sophist' | 'system';
    content: string;
    userId?: string;
    displayName?: string;
    timestamp: number;
}

/**
 * Fetch a random active boss problem from the database.
 */
export async function fetchRandomBossProblem(grade?: number): Promise<CoopBossProblem | null> {
    const supabase = createClient();

    let query = supabase
        .from('boss_levels')
        .select('*')
        .eq('is_active', true);

    if (grade) {
        query = query.eq('grade', grade);
    }

    const { data: bosses } = await query;
    if (!bosses || bosses.length === 0) return null;

    const boss = bosses[Math.floor(Math.random() * bosses.length)];

    return {
        id: boss.id,
        title: boss.title,
        description: boss.description,
        grade: boss.grade,
        topic: boss.topic,
        difficulty: boss.difficulty,
        problemText: boss.problem_text,
        correctAnswer: boss.correct_answer,
        sophistTrap: boss.sophist_trap ?? '',
        hints: Array.isArray(boss.hints) ? boss.hints : [],
        xpReward: boss.xp_reward,
        bossMaxHealth: boss.boss_max_health,
        bossName: boss.boss_name,
    };
}

/**
 * Create a new co-op room with a random or specified boss problem.
 */
export async function createRoom(
    hostId: string,
    bossLevelId: string
): Promise<{ roomId: string; roomCode: string; bossProblem: CoopBossProblem | null } | null> {
    const supabase = createClient();

    // Get full boss level data
    const { data: boss } = await supabase
        .from('boss_levels')
        .select('*')
        .eq('id', bossLevelId)
        .single();

    if (!boss) return null;

    const baseHealth = boss.boss_max_health ?? 100;
    const coopHealth = Math.round(baseHealth * COOP_BOSS_HEALTH_MULTIPLIER);
    const roomCode = generateRoomCode();

    const { data, error } = await supabase
        .from('coop_rooms')
        .insert({
            room_code: roomCode,
            host_id: hostId,
            boss_level_id: bossLevelId,
            boss_health: coopHealth,
            boss_max_health: coopHealth,
        })
        .select('id')
        .single();

    if (error || !data) return null;

    const bossProblem: CoopBossProblem = {
        id: boss.id,
        title: boss.title,
        description: boss.description,
        grade: boss.grade,
        topic: boss.topic,
        difficulty: boss.difficulty,
        problemText: boss.problem_text,
        correctAnswer: boss.correct_answer,
        sophistTrap: boss.sophist_trap ?? '',
        hints: Array.isArray(boss.hints) ? boss.hints : [],
        xpReward: boss.xp_reward,
        bossMaxHealth: boss.boss_max_health,
        bossName: boss.boss_name,
    };

    return { roomId: data.id, roomCode, bossProblem };
}

/**
 * Join an existing room by code.
 */
export async function joinRoom(
    guestId: string,
    roomCode: string
): Promise<{ room: CoopRoom; bossProblem: CoopBossProblem | null } | null> {
    const supabase = createClient();

    // Find room
    const { data: room } = await supabase
        .from('coop_rooms')
        .select('*')
        .eq('room_code', roomCode.toUpperCase())
        .eq('status', 'waiting')
        .is('guest_id', null)
        .single();

    if (!room) return null;

    // Prevent joining your own room
    if (room.host_id === guestId) return null;

    // Join
    const { data: updated, error } = await supabase
        .from('coop_rooms')
        .update({
            guest_id: guestId,
            status: 'active',
            updated_at: new Date().toISOString(),
        })
        .eq('id', room.id)
        .select('*')
        .single();

    if (error || !updated) return null;

    const bossProblem = await fetchBossProblemById(updated.boss_level_id);
    return { room: mapRoom(updated), bossProblem };
}

/**
 * Get a room by ID, including boss problem data.
 */
export async function getRoom(roomId: string): Promise<{ room: CoopRoom; bossProblem: CoopBossProblem | null } | null> {
    const supabase = createClient();
    const { data } = await supabase
        .from('coop_rooms')
        .select('*')
        .eq('id', roomId)
        .single();

    if (!data) return null;
    const bossProblem = await fetchBossProblemById(data.boss_level_id);
    return { room: mapRoom(data), bossProblem };
}

/**
 * Fetch boss problem by level ID.
 */
async function fetchBossProblemById(bossLevelId: string): Promise<CoopBossProblem | null> {
    const supabase = createClient();
    const { data: boss } = await supabase
        .from('boss_levels')
        .select('*')
        .eq('id', bossLevelId)
        .single();

    if (!boss) return null;
    return {
        id: boss.id,
        title: boss.title,
        description: boss.description,
        grade: boss.grade,
        topic: boss.topic,
        difficulty: boss.difficulty,
        problemText: boss.problem_text,
        correctAnswer: boss.correct_answer,
        sophistTrap: boss.sophist_trap ?? '',
        hints: Array.isArray(boss.hints) ? boss.hints : [],
        xpReward: boss.xp_reward,
        bossMaxHealth: boss.boss_max_health,
        bossName: boss.boss_name,
    };
}

/**
 * Leave / close a room.
 */
export async function leaveRoom(userId: string, roomId: string): Promise<void> {
    const supabase = createClient();

    const { data: room } = await supabase
        .from('coop_rooms')
        .select('host_id, guest_id, status')
        .eq('id', roomId)
        .single();

    if (!room) return;

    if (room.status === 'waiting' && room.host_id === userId) {
        // Host cancels waiting room
        await supabase.from('coop_rooms').update({ status: 'abandoned' }).eq('id', roomId);
    } else if (room.guest_id === userId) {
        // Guest leaves
        await supabase
            .from('coop_rooms')
            .update({ guest_id: null, status: 'waiting', updated_at: new Date().toISOString() })
            .eq('id', roomId);
    } else if (room.host_id === userId) {
        // Host leaves active room
        await supabase.from('coop_rooms').update({ status: 'abandoned' }).eq('id', roomId);
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapRoom(row: any): CoopRoom {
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
