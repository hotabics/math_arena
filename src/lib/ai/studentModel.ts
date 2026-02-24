/**
 * Student Model — Long-term learning state
 *
 * Tracks misconceptions, strengths, difficulty adaptation, and agent tuning.
 */

import { createClient } from '@/lib/supabase/client';
import type { PlatoEvaluation } from './orchestrator';

export interface StudentModel {
    id: string;
    user_id: string;
    misconceptions: string[];
    strengths: string[];
    difficulty_level: number;
    total_sessions: number;
    correct_streak: number;
    best_streak: number;
    topics_mastered: string[];
    topics_struggling: string[];
    personality_profile: {
        questioning_depth: 'shallow' | 'medium' | 'deep';
        encouragement_level: 'low' | 'medium' | 'high';
    };
}

const DEFAULT_MODEL: Omit<StudentModel, 'id' | 'user_id'> = {
    misconceptions: [],
    strengths: [],
    difficulty_level: 2,
    total_sessions: 0,
    correct_streak: 0,
    best_streak: 0,
    topics_mastered: [],
    topics_struggling: [],
    personality_profile: { questioning_depth: 'medium', encouragement_level: 'high' },
};

/**
 * Get or create a student model for the given user.
 */
export async function getOrCreateModel(userId: string): Promise<StudentModel> {
    const supabase = createClient();

    const { data } = await supabase
        .from('student_models')
        .select('*')
        .eq('user_id', userId)
        .single();

    if (data) return data as StudentModel;

    // Create new model
    const { data: created, error } = await supabase
        .from('student_models')
        .insert({ user_id: userId, ...DEFAULT_MODEL })
        .select()
        .single();

    if (error || !created) {
        console.error('Failed to create student model:', error);
        // Return in-memory default
        return { id: '', user_id: userId, ...DEFAULT_MODEL };
    }

    return created as StudentModel;
}

/**
 * Update the student model after a Plato evaluation.
 */
export async function updateModel(
    userId: string,
    evaluation: PlatoEvaluation,
    topic: string
): Promise<StudentModel> {
    const model = await getOrCreateModel(userId);

    // Update misconceptions — add new ones, cap at 20
    const newMisconceptions = [
        ...new Set([...model.misconceptions, ...evaluation.misconceptions]),
    ].slice(-20);

    // Update streaks
    const newStreak = evaluation.isCorrect ? model.correct_streak + 1 : 0;
    const newBestStreak = Math.max(model.best_streak, newStreak);

    // Update strengths if correct
    const newStrengths = evaluation.isCorrect && !model.strengths.includes(topic)
        ? [...new Set([...model.strengths, topic])].slice(-15)
        : model.strengths;

    // Update mastered/struggling topics
    const topicsMastered = evaluation.isCorrect && evaluation.confidence > 0.8 && !model.topics_mastered.includes(topic)
        ? [...model.topics_mastered, topic]
        : [...model.topics_mastered];
    let topicsStruggling = [...model.topics_struggling];

    if (evaluation.isCorrect && evaluation.confidence > 0.8) {
        if (!topicsMastered.includes(topic)) topicsMastered.push(topic);
        topicsStruggling = topicsStruggling.filter((t) => t !== topic);
    } else if (!evaluation.isCorrect) {
        if (!topicsStruggling.includes(topic)) topicsStruggling.push(topic);
    }

    // Adapt difficulty
    const newDifficulty = getAdaptedDifficulty({
        ...model,
        correct_streak: newStreak,
        misconceptions: newMisconceptions,
    });

    // Adjust personality profile
    const personalityProfile = getPersonalityTuning({
        ...model,
        correct_streak: newStreak,
        misconceptions: newMisconceptions,
        topics_mastered: topicsMastered,
    });

    const updates = {
        misconceptions: newMisconceptions,
        strengths: newStrengths,
        difficulty_level: newDifficulty,
        total_sessions: model.total_sessions + 1,
        correct_streak: newStreak,
        best_streak: newBestStreak,
        topics_mastered: topicsMastered,
        topics_struggling: topicsStruggling,
        personality_profile: personalityProfile,
        updated_at: new Date().toISOString(),
    };

    const supabase = createClient();
    await supabase
        .from('student_models')
        .update(updates)
        .eq('user_id', userId);

    return { ...model, ...updates };
}

/**
 * Calculate adapted difficulty based on performance.
 */
export function getAdaptedDifficulty(model: Partial<StudentModel>): number {
    const streak = model.correct_streak ?? 0;
    const misconceptions = model.misconceptions?.length ?? 0;
    const current = model.difficulty_level ?? 2;

    // Increase difficulty after 3 correct in a row
    if (streak >= 3 && current < 5) return current + 1;
    // Decrease after 3+ misconceptions with no streak
    if (streak === 0 && misconceptions > 3 && current > 1) return current - 1;

    return current;
}

/**
 * Get personality tuning based on student model.
 */
export function getPersonalityTuning(
    model: Partial<StudentModel>
): StudentModel['personality_profile'] {
    const streak = model.correct_streak ?? 0;
    const mastered = model.topics_mastered?.length ?? 0;
    const misconceptions = model.misconceptions?.length ?? 0;

    // Advanced students get deeper questioning
    let questioningDepth: 'shallow' | 'medium' | 'deep' = 'medium';
    if (mastered >= 5 || streak >= 5) questioningDepth = 'deep';
    else if (misconceptions > 5 && streak === 0) questioningDepth = 'shallow';

    // Struggling students get more encouragement
    let encouragementLevel: 'low' | 'medium' | 'high' = 'medium';
    if (misconceptions > 3 && streak === 0) encouragementLevel = 'high';
    else if (streak >= 5) encouragementLevel = 'low';

    return { questioning_depth: questioningDepth, encouragement_level: encouragementLevel };
}

/**
 * Generate context string for AI prompts from the student model.
 */
export function getStudentContext(model: StudentModel): string {
    const parts: string[] = [];

    parts.push(`STUDENT PROFILE:`);
    parts.push(`  Difficulty: ${model.difficulty_level}/5`);
    parts.push(`  Streak: ${model.correct_streak} correct in a row (best: ${model.best_streak})`);
    parts.push(`  Sessions: ${model.total_sessions}`);

    if (model.misconceptions.length > 0) {
        parts.push(`  Known misconceptions: ${model.misconceptions.slice(-5).join(', ')}`);
    }
    if (model.strengths.length > 0) {
        parts.push(`  Strengths: ${model.strengths.slice(-5).join(', ')}`);
    }
    if (model.topics_struggling.length > 0) {
        parts.push(`  Struggling with: ${model.topics_struggling.join(', ')}`);
    }

    const pp = model.personality_profile;
    parts.push(`  Questioning depth: ${pp.questioning_depth} (${pp.questioning_depth === 'shallow' ? 'give more direct guidance' : pp.questioning_depth === 'deep' ? 'use challenging Socratic questions' : 'balanced approach'})`);
    parts.push(`  Encouragement: ${pp.encouragement_level} (${pp.encouragement_level === 'high' ? 'be very encouraging, celebrate small wins' : pp.encouragement_level === 'low' ? 'focus on the math, student is confident' : 'balanced'})`);

    return parts.join('\n');
}
