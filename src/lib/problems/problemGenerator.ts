/**
 * Problem Generator & Fetcher
 *
 * Fetches problems from Supabase and generates variations via OpenAI.
 */

import OpenAI from 'openai';
import type { Grade } from '@/lib/grade';
import { createClient } from '@/lib/supabase/client';
import type { BossScenario } from '@/lib/ai/scenarios';

export interface ProblemFilter {
    grade?: Grade;
    topic?: string;
    difficulty?: number;
    domain?: string;
    competencyCode?: string;
}

/**
 * Fetch problems from Supabase with optional filters.
 */
export async function fetchProblems(filter: ProblemFilter = {}): Promise<BossScenario[]> {
    const supabase = createClient();

    let query = supabase
        .from('boss_levels')
        .select(`
      *,
      competency:competency_standards(code, name, domain)
    `)
        .eq('is_active', true);

    if (filter.grade) query = query.eq('grade', filter.grade);
    if (filter.topic) query = query.ilike('topic', `%${filter.topic}%`);
    if (filter.difficulty) query = query.eq('difficulty', filter.difficulty);

    const { data, error } = await query.order('difficulty', { ascending: true });

    if (error || !data) {
        console.error('Failed to fetch problems:', error);
        return [];
    }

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
}

/**
 * Get a random problem matching the filter criteria.
 */
export async function getRandomProblem(filter: ProblemFilter = {}): Promise<BossScenario | null> {
    const problems = await fetchProblems(filter);
    if (problems.length === 0) return null;
    return problems[Math.floor(Math.random() * problems.length)];
}

/**
 * Generate a variation of an existing problem using OpenAI.
 */
export async function generateVariation(
    template: BossScenario
): Promise<{ problemText: string; correctAnswer: string; sophistTrap: string; hints: string[] } | null> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return null;

    const client = new OpenAI({ apiKey });

    const completion = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        temperature: 0.9,
        messages: [
            {
                role: 'system',
                content: `You are a math problem generator for Latvian high school students.
Generate a VARIATION of the given problem. Keep the same topic, difficulty, and format, but change the numbers/expressions.

RULES:
- Keep the same mathematical concept
- Change specific values (numbers, coefficients, etc.)
- The Sophist's trap must be a plausible but WRONG answer
- Hints should guide toward the correct solution
- Write in Latvian
- Use LaTeX notation ($...$) for math expressions
- Return JSON ONLY with this structure:
{
  "problemText": "...",
  "correctAnswer": "...",
  "sophistTrap": "...",
  "hints": ["hint1", "hint2", "hint3"]
}`,
            },
            {
                role: 'user',
                content: `Generate a variation of this problem:
Topic: ${template.topic}
Grade: ${template.grade}
Difficulty: ${template.difficulty}
Original problem: ${template.problemText}
Original answer: ${template.correctAnswer}
Original trap: ${template.sophistTrap}`,
            },
        ],
    });

    const raw = completion.choices[0]?.message?.content ?? '';

    try {
        const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, raw];
        return JSON.parse(jsonMatch[1]!.trim());
    } catch {
        console.error('Failed to parse generated variation');
        return null;
    }
}
