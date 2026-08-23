/**
 * Daily Challenge — fetch, check, complete.
 */

import { createClient } from '@/lib/supabase/client';
import type { Grade } from '@/lib/grade';
import type { BossScenario } from '@/lib/ai/scenarios';

export interface DailyChallenge {
    id: string;
    challengeDate: string;
    bonusXp: number;
    scenario: BossScenario;
    isCompleted: boolean;
}

/**
 * Get today's daily challenge (auto-creates one if missing).
 */
export async function getTodaysChallenge(userId?: string): Promise<DailyChallenge | null> {
    const supabase = createClient();
    const today = new Date().toISOString().split('T')[0];

    // Try to fetch today's challenge
    const { data: challenge } = await supabase
        .from('daily_challenges')
        .select(`
      *,
      boss_level:boss_levels(
        id, title, description, grade, topic, difficulty,
        problem_text, correct_answer, sophist_trap, hints,
        xp_reward, boss_max_health, boss_name, sympy_answer
      )
    `)
        .eq('challenge_date', today)
        .eq('is_active', true)
        .single();

    if (!challenge?.boss_level) {
        // Auto-create: pick a random active boss level
        const { data: levels } = await supabase
            .from('boss_levels')
            .select('id')
            .eq('is_active', true);

        if (!levels || levels.length === 0) return null;

        const randomLevel = levels[Math.floor(Math.random() * levels.length)];

        const { data: created } = await supabase
            .from('daily_challenges')
            .insert({ challenge_date: today, boss_level_id: randomLevel.id })
            .select(`
        *,
        boss_level:boss_levels(
          id, title, description, grade, topic, difficulty,
          problem_text, correct_answer, sophist_trap, hints,
          xp_reward, boss_max_health, boss_name, sympy_answer
        )
      `)
            .single();

        if (!created?.boss_level) return null;

        const bl = created.boss_level;

        // Check completion
        let isCompleted = false;
        if (userId) {
            const { data: comp } = await supabase
                .from('daily_challenge_completions')
                .select('id')
                .eq('user_id', userId)
                .eq('challenge_id', created.id)
                .single();
            isCompleted = !!comp;
        }

        return {
            id: created.id,
            challengeDate: created.challenge_date,
            bonusXp: created.bonus_xp,
            scenario: {
                id: bl.id,
                title: bl.title,
                description: bl.description,
                grade: bl.grade as Grade,
                topic: bl.topic,
                difficulty: bl.difficulty,
                problemText: bl.problem_text,
                correctAnswer: bl.correct_answer,
                sophistTrap: bl.sophist_trap || '',
                hints: (bl.hints as string[]) || [],
                xpReward: bl.xp_reward,
                bossMaxHealth: bl.boss_max_health || 100,
                bossName: bl.boss_name || 'Sofists',
            },
            isCompleted,
        };
    }

    const bl = challenge.boss_level;

    // Check if user already completed
    let isCompleted = false;
    if (userId) {
        const { data: comp } = await supabase
            .from('daily_challenge_completions')
            .select('id')
            .eq('user_id', userId)
            .eq('challenge_id', challenge.id)
            .single();
        isCompleted = !!comp;
    }

    return {
        id: challenge.id,
        challengeDate: challenge.challenge_date,
        bonusXp: challenge.bonus_xp,
        scenario: {
            id: bl.id,
            title: bl.title,
            description: bl.description,
            grade: bl.grade as Grade,
            topic: bl.topic,
            difficulty: bl.difficulty,
            problemText: bl.problem_text,
            correctAnswer: bl.correct_answer,
            sophistTrap: bl.sophist_trap || '',
            hints: (bl.hints as string[]) || [],
            xpReward: bl.xp_reward,
            bossMaxHealth: bl.boss_max_health || 100,
            bossName: bl.boss_name || 'Sofists',
        },
        isCompleted,
    };
}

/**
 * Mark today's challenge as completed for a user.
 */
export async function completeDailyChallenge(
    userId: string,
    challengeId: string,
    xpAwarded: number
): Promise<boolean> {
    const supabase = createClient();

    const { error } = await supabase
        .from('daily_challenge_completions')
        .insert({
            user_id: userId,
            challenge_id: challengeId,
            xp_awarded: xpAwarded,
        });

    return !error;
}
