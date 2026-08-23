/**
 * Boss Fight Scenarios
 *
 * Combines hardcoded fallbacks with dynamic Supabase queries.
 * BossScenario is the canonical shape used throughout the app.
 */

import { createClient } from '@/lib/supabase/client';
import type { Grade } from '@/lib/grade';

export interface BossScenario {
    id: string;
    title: string;
    description: string;
    grade: Grade;
    topic: string;
    difficulty: number;
    problemText: string;
    correctAnswer: string;
    sophistTrap: string;
    hints: string[];
    xpReward: number;
    bossMaxHealth: number;
    bossName: string;
    /** Skola2030 competency code, e.g. 'M12.A.1' */
    competencyCode?: string;
    /** Skola2030 competency name */
    competencyName?: string;
    /** SymPy-parseable correct answer for sandbox validation */
    sympyAnswer?: string;
    /** Template variables for dynamic problem generation */
    templateVars?: Record<string, unknown>;
}

/**
 * Hardcoded fallback for offline / dev mode.
 */
export const BOSS_SCENARIOS: BossScenario[] = [
    {
        id: 'boss-logarithm-01',
        title: 'Logaritmu Labirints',
        description:
            'Sofists apgalvo, ka viņš var pierādīt, ka log₂(8) = 2. Atmasko viņa kļūdu un atrodi pareizo atbildi!',
        grade: 12,
        topic: 'Logaritmi un eksponenciālās funkcijas',
        difficulty: 2,
        problemText:
            'Sofists apgalvo: "log₂(8) = 2, jo 2² = 8." Vai viņam ir taisnība? Pamato savu atbildi.',
        correctAnswer: 'log₂(8) = 3, jo 2³ = 8',
        sophistTrap: 'log₂(8) = 2, jo 2² = 8',
        hints: [
            'Atceries: logₐ(b) = c nozīmē, ka aᶜ = b',
            'Pamēģini aprēķināt 2² un 2³',
            'Kurš skaitlis — 2² vai 2³ — ir vienāds ar 8?',
        ],
        xpReward: 150,
        bossMaxHealth: 100,
        bossName: 'Sofists Logaritmiskais',
        competencyCode: 'M12.A.1',
        sympyAnswer: 'log(8,2) - 3',
    },
];

export const getDefaultScenario = (): BossScenario => BOSS_SCENARIOS[0];

/**
 * Fetch a scenario from Supabase by ID, with hardcoded fallback.
 */
export async function fetchScenarioFromDB(
    id: string
): Promise<BossScenario | null> {
    try {
        const supabase = createClient();
        const { data, error } = await supabase
            .from('boss_levels')
            .select(`
        *,
        competency:competency_standards(code, name)
      `)
            .eq('id', id)
            .single();

        if (error || !data) return null;

        return {
            id: data.id,
            title: data.title,
            description: data.description,
            grade: data.grade as Grade,
            topic: data.topic,
            difficulty: data.difficulty,
            problemText: data.problem_text,
            correctAnswer: data.correct_answer,
            sophistTrap: data.sophist_trap || '',
            hints: (data.hints as string[]) || [],
            xpReward: data.xp_reward,
            bossMaxHealth: data.boss_max_health || 100,
            bossName: data.boss_name || 'Sofists',
            competencyCode: data.competency?.code,
            competencyName: data.competency?.name,
            sympyAnswer: data.sympy_answer,
            templateVars: data.template_vars || {},
        };
    } catch {
        return null;
    }
}

/**
 * Fetch all active scenarios for a given grade.
 */
export async function fetchScenariosForGrade(
    grade: Grade
): Promise<BossScenario[]> {
    try {
        const supabase = createClient();
        const { data, error } = await supabase
            .from('boss_levels')
            .select(`
        *,
        competency:competency_standards(code, name)
      `)
            .eq('grade', grade)
            .eq('is_active', true)
            .order('difficulty', { ascending: true });

        if (error || !data) return BOSS_SCENARIOS.filter((s) => s.grade === grade);

        return data.map((row) => ({
            id: row.id,
            title: row.title,
            description: row.description,
            grade: row.grade as Grade,
            topic: row.topic,
            difficulty: row.difficulty,
            problemText: row.problem_text,
            correctAnswer: row.correct_answer,
            sophistTrap: row.sophist_trap || '',
            hints: (row.hints as string[]) || [],
            xpReward: row.xp_reward,
            bossMaxHealth: row.boss_max_health || 100,
            bossName: row.boss_name || 'Sofists',
            competencyCode: row.competency?.code,
            competencyName: row.competency?.name,
            sympyAnswer: row.sympy_answer,
            templateVars: row.template_vars || {},
        }));
    } catch {
        return BOSS_SCENARIOS.filter((s) => s.grade === grade);
    }
}
