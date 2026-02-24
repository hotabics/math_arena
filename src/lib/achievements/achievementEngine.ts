/**
 * Achievement Engine — aggregates user stats and awards badges.
 *
 * Checks all badge criteria against real data from Supabase tables.
 */

import { createClient } from '@/lib/supabase/client';
import { BADGES, type UserStats, type Badge } from './badges';
import { ALL_COSMETICS, isCosmeticUnlocked, type Cosmetic } from './cosmetics';

// ─── Aggregate user stats from all tables ─────────────
export async function getUserStats(userId: string): Promise<UserStats> {
    const supabase = createClient();

    // Fetch user base data
    const { data: user } = await supabase
        .from('users')
        .select('xp, level')
        .eq('id', userId)
        .single();

    // Count chat sessions
    const { data: sessions } = await supabase
        .from('chat_sessions')
        .select('status')
        .eq('user_id', userId);

    const totalSessions = sessions?.length ?? 0;
    const completedSessions = sessions?.filter((s) => s.status === 'completed').length ?? 0;

    // Get student model for streaks
    const { data: studentModel } = await supabase
        .from('student_models')
        .select('best_streak, correct_streak')
        .eq('user_id', userId)
        .single();

    // Count co-op wins
    const { data: coopRooms } = await supabase
        .from('coop_rooms')
        .select('id')
        .eq('status', 'completed')
        .or(`host_id.eq.${userId},guest_id.eq.${userId}`);

    // Count daily challenge completions
    const { data: dailyCompletions } = await supabase
        .from('daily_challenge_completions')
        .select('id')
        .eq('user_id', userId);

    // Get skill mastery data
    const { data: skills } = await supabase
        .from('skill_unlocks')
        .select('competency_code, mastery')
        .eq('user_id', userId);

    // Determine mastered skills (mastery >= 60)
    const masteredSkills = (skills || [])
        .filter((s) => s.mastery >= 60)
        .map((s) => s.competency_code);

    // Determine mastered domains by checking competency standards
    const { data: competencies } = await supabase
        .from('competency_standards')
        .select('code, domain');

    const domainCodes: Record<string, string[]> = {};
    for (const c of competencies || []) {
        if (!domainCodes[c.domain]) domainCodes[c.domain] = [];
        domainCodes[c.domain].push(c.code);
    }

    const masteredDomains: string[] = [];
    for (const [domain, codes] of Object.entries(domainCodes)) {
        const allMastered = codes.every((code) => masteredSkills.includes(code));
        if (allMastered && codes.length > 0) {
            masteredDomains.push(domain);
        }
    }

    // Count existing badges
    const { data: existingBadges } = await supabase
        .from('achievements')
        .select('badge_id')
        .eq('user_id', userId);

    // Estimate combos triggered from co-op room messages
    // (Look for system messages containing "KOMBO")
    const { data: coopMessages } = await supabase
        .from('coop_rooms')
        .select('messages')
        .or(`host_id.eq.${userId},guest_id.eq.${userId}`);

    let combosTriggered = 0;
    for (const room of coopMessages || []) {
        const messages = Array.isArray(room.messages) ? room.messages : [];
        combosTriggered += messages.filter(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (m: any) => m.role === 'system' && typeof m.content === 'string' && m.content.includes('KOMBO')
        ).length;
    }

    return {
        level: user?.level ?? 1,
        xp: user?.xp ?? 0,
        totalSessions,
        completedSessions,
        bestStreak: studentModel?.best_streak ?? 0,
        currentStreak: studentModel?.correct_streak ?? 0,
        bossesDefeated: completedSessions,
        coopWins: coopRooms?.length ?? 0,
        combosTriggered,
        dailyChallengesCompleted: dailyCompletions?.length ?? 0,
        masteredSkills,
        masteredDomains,
        totalBadges: existingBadges?.length ?? 0,
    };
}

// ─── Check and award new badges ───────────────────────
export async function checkAndAwardBadges(
    userId: string
): Promise<{ newBadges: Badge[]; allBadges: string[] }> {
    const supabase = createClient();
    const stats = await getUserStats(userId);

    // Get already earned badges
    const { data: existing } = await supabase
        .from('achievements')
        .select('badge_id')
        .eq('user_id', userId);

    const earnedIds = new Set((existing || []).map((e) => e.badge_id));
    const newBadges: Badge[] = [];

    for (const badge of BADGES) {
        if (earnedIds.has(badge.id)) continue;

        // For completionist, update totalBadges count dynamically
        const checkStats = badge.id === 'completionist'
            ? { ...stats, totalBadges: earnedIds.size + newBadges.length }
            : stats;

        if (badge.check(checkStats)) {
            newBadges.push(badge);
            earnedIds.add(badge.id);
        }
    }

    // Insert new badges
    if (newBadges.length > 0) {
        await supabase.from('achievements').insert(
            newBadges.map((b) => ({ user_id: userId, badge_id: b.id }))
        );
    }

    return {
        newBadges,
        allBadges: Array.from(earnedIds),
    };
}

// ─── Get user's earned achievements ───────────────────
export async function getUserAchievements(
    userId: string
): Promise<{ earnedBadgeIds: string[]; earnedAt: Record<string, string> }> {
    const supabase = createClient();

    const { data } = await supabase
        .from('achievements')
        .select('badge_id, earned_at')
        .eq('user_id', userId)
        .order('earned_at', { ascending: false });

    const earnedBadgeIds = (data || []).map((d) => d.badge_id);
    const earnedAt: Record<string, string> = {};
    for (const d of data || []) {
        earnedAt[d.badge_id] = d.earned_at;
    }

    return { earnedBadgeIds, earnedAt };
}

// ─── Get user's unlocked cosmetics ────────────────────
export async function getUserCosmetics(
    userId: string,
    earnedBadgeIds: string[],
    userLevel: number
): Promise<{ unlocked: Cosmetic[]; equipped: Record<string, boolean> }> {
    const supabase = createClient();

    const unlocked = ALL_COSMETICS.filter((c) =>
        isCosmeticUnlocked(c, earnedBadgeIds, userLevel)
    );

    const { data: equipped } = await supabase
        .from('user_cosmetics')
        .select('cosmetic_id, equipped')
        .eq('user_id', userId);

    const equippedMap: Record<string, boolean> = {};
    for (const e of equipped || []) {
        equippedMap[e.cosmetic_id] = e.equipped;
    }

    return { unlocked, equipped: equippedMap };
}

// ─── Equip / unequip a cosmetic ───────────────────────
export async function toggleCosmetic(
    userId: string,
    cosmeticId: string,
    equip: boolean
): Promise<void> {
    const supabase = createClient();

    const cosmetic = ALL_COSMETICS.find((c) => c.id === cosmeticId);
    if (!cosmetic) return;

    // Unequip all of same type first if equipping
    if (equip) {
        const sameType = ALL_COSMETICS.filter((c) => c.type === cosmetic.type).map((c) => c.id);
        await supabase
            .from('user_cosmetics')
            .update({ equipped: false })
            .eq('user_id', userId)
            .in('cosmetic_id', sameType);
    }

    // Upsert the cosmetic
    const { data: existing } = await supabase
        .from('user_cosmetics')
        .select('id')
        .eq('user_id', userId)
        .eq('cosmetic_id', cosmeticId)
        .single();

    if (existing) {
        await supabase
            .from('user_cosmetics')
            .update({ equipped: equip })
            .eq('id', existing.id);
    } else {
        await supabase
            .from('user_cosmetics')
            .insert({ user_id: userId, cosmetic_id: cosmeticId, equipped: equip });
    }
}
