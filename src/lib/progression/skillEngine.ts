/**
 * Skill Engine — prerequisite checking, mastery calculation, unlocking.
 */

import { createClient } from '@/lib/supabase/client';
import { MATH_SKILL_TREE, STRATAGEM_SKILL_TREE, mathTreeForBand, type SkillBand, type SkillNode } from './skillTreeData';

export interface UserSkill {
    competencyCode: string;
    mastery: number;
    bossVictories: number;
    totalAttempts: number;
}

export interface SkillTreeState {
    mathNodes: (SkillNode & { mastery: number; unlocked: boolean; mastered: boolean })[];
    stratagemNodes: (typeof STRATAGEM_SKILL_TREE[number] & { unlocked: boolean })[];
}

/**
 * Check if a node is unlocked based on user skills.
 */
export function isNodeUnlocked(node: SkillNode, userSkills: UserSkill[]): boolean {
    if (node.prerequisites.length === 0) return true;

    return node.prerequisites.every((prereqCode) => {
        const skill = userSkills.find((s) => s.competencyCode === prereqCode);
        return skill && skill.mastery >= node.requiredMastery;
    });
}

/**
 * Get all unlockable nodes (prerequisites met but not yet mastered).
 */
export function getNextUnlockable(userSkills: UserSkill[]): SkillNode[] {
    return MATH_SKILL_TREE.filter((node) => {
        const skill = userSkills.find((s) => s.competencyCode === node.code);
        const mastered = skill && skill.mastery >= 100;
        return !mastered && isNodeUnlocked(node, userSkills);
    });
}

/**
 * Calculate mastery from victories and attempts.
 */
export function calculateMastery(victories: number, totalAttempts: number): number {
    if (totalAttempts === 0) return 0;
    const ratio = victories / totalAttempts;
    // Scale: 3 victories at 100% ratio = 100 mastery
    const mastery = Math.round(Math.min(100, ratio * 100 * Math.min(1, victories / 3)));
    return mastery;
}

/**
 * Fetch user's skill tree state from Supabase.
 */
export async function getUserSkillTree(userId: string, userLevel: number, band: SkillBand = 'secondary'): Promise<SkillTreeState> {
    const supabase = createClient();

    const { data } = await supabase
        .from('skill_unlocks')
        .select('competency_code, mastery, boss_victories, total_attempts')
        .eq('user_id', userId);

    const userSkills: UserSkill[] = (data || []).map((row) => ({
        competencyCode: row.competency_code,
        mastery: row.mastery,
        bossVictories: row.boss_victories,
        totalAttempts: row.total_attempts,
    }));

    const mathNodes = mathTreeForBand(band).map((node) => {
        const skill = userSkills.find((s) => s.competencyCode === node.code);
        const mastery = skill?.mastery ?? 0;
        const unlocked = isNodeUnlocked(node, userSkills);
        const mastered = mastery >= 100;
        return { ...node, mastery, unlocked, mastered };
    });

    const stratagemNodes = STRATAGEM_SKILL_TREE.map((node) => ({
        ...node,
        unlocked: userLevel >= node.unlockLevel,
    }));

    return { mathNodes, stratagemNodes };
}

/**
 * Record a skill attempt / victory.
 */
export async function recordSkillAttempt(
    userId: string,
    competencyCode: string,
    isVictory: boolean
): Promise<void> {
    const supabase = createClient();

    const { data: existing } = await supabase
        .from('skill_unlocks')
        .select('*')
        .eq('user_id', userId)
        .eq('competency_code', competencyCode)
        .single();

    if (existing) {
        const newVictories = existing.boss_victories + (isVictory ? 1 : 0);
        const newAttempts = existing.total_attempts + 1;
        const newMastery = calculateMastery(newVictories, newAttempts);

        await supabase
            .from('skill_unlocks')
            .update({
                boss_victories: newVictories,
                total_attempts: newAttempts,
                mastery: newMastery,
                updated_at: new Date().toISOString(),
            })
            .eq('id', existing.id);
    } else {
        const victories = isVictory ? 1 : 0;
        await supabase
            .from('skill_unlocks')
            .insert({
                user_id: userId,
                competency_code: competencyCode,
                boss_victories: victories,
                total_attempts: 1,
                mastery: calculateMastery(victories, 1),
            });
    }
}
