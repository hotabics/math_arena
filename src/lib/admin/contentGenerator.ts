/**
 * AI Content Generator — generates boss problems, daily challenges, and improvements.
 *
 * Uses GPT-4o-mini to create structured content matching the boss_levels schema.
 */

import OpenAI from 'openai';
import type { Grade } from '@/lib/grade';
import { createClient } from '@/lib/supabase/client';

const MODEL = 'gpt-4o-mini';

function getClient(): OpenAI {
    return new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });
}

// ─── Types ────────────────────────────────────────────
export interface GenerateRequest {
    grade: Grade;
    topic: string;
    difficulty: number;
    competencyCode?: string;
    bossName?: string;
}

export interface GeneratedProblem {
    title: string;
    description: string;
    problemText: string;
    correctAnswer: string;
    sophistTrap: string;
    hints: string[];
    bossName: string;
    xpReward: number;
    bossMaxHealth: number;
    sympyAnswer?: string;
}

export interface ContentStats {
    totalProblems: number;
    activeProblems: number;
    byGrade: Record<number, number>;
    byTopic: Record<string, number>;
    byDifficulty: Record<number, number>;
    competencyCoverage: { code: string; name: string; domain: string; problemCount: number }[];
    uncoveredCompetencies: { code: string; name: string; domain: string }[];
    dailyChallenges: { total: number; upcoming: number };
}

// ─── Generate a single boss problem from scratch ──────
export async function generateBossProblem(req: GenerateRequest): Promise<GeneratedProblem | null> {
    const client = getClient();

    const xpMap: Record<number, number> = { 1: 75, 2: 100, 3: 150, 4: 200, 5: 300 };
    const hpMap: Record<number, number> = { 1: 60, 2: 80, 3: 100, 4: 120, 5: 150 };

    const completion = await client.chat.completions.create({
        model: MODEL,
        temperature: 0.85,
        messages: [
            {
                role: 'system',
                content: `Tu esi matemātikas satura veidotājs Latvijas 9. un 12. klašu skolēniem.
Tev jāizveido Boss Fight uzdevums "Sokrāta Arēna" platformai.

NOTEIKUMI:
- Uzdevums ir stāstīts kā Sofista (Boss) apgalvojums, kas ir NEPAREIZS bet izskatās ticams
- Skolēnam jāatrod kļūda Sofista argumentā
- Raksti latviski
- Izmanto LaTeX notāciju ($...$) matemātiskajām izteiksmēm
- Norādi 3 padomus/hint kas palīdz skolēnam atrast kļūdu
- sophistTrap ir TAS ko Sofists apgalvo (nepareizā atbilde)
- correctAnswer ir PAREIZĀ atbilde
- sympyAnswer ir SymPy-parseable izteiksme (Python sintakse), kas = 0 ja pareiza
- bossName ir kreatīvs Sofista vārds latviski (piem. "Sofists Logaritmiskais")
- description ir īss apraksts (1-2 teikumi)

ATGRIEZT TIKAI JSON ar šādu struktūru:
{
  "title": "Uzdevuma nosaukums",
  "description": "Īss apraksts",
  "problemText": "Sofists apgalvo: ... Vai viņam ir taisnība?",
  "correctAnswer": "Pareizā atbilde ar pamatojumu",
  "sophistTrap": "Ko Sofists apgalvo (nepareizi)",
  "hints": ["padoms1", "padoms2", "padoms3"],
  "bossName": "Sofists [Epitets]",
  "sympyAnswer": "sympy izteiksme"
}`,
            },
            {
                role: 'user',
                content: `Izveido jaunu Boss Fight uzdevumu:
Klase: ${req.grade}. klase
Tēma: ${req.topic}
Grūtība: ${req.difficulty}/5
${req.competencyCode ? `Kompetences standarts: ${req.competencyCode}` : ''}
${req.bossName ? `Boss vārds: ${req.bossName}` : ''}`,
            },
        ],
    });

    const raw = completion.choices[0]?.message?.content ?? '';

    try {
        const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, raw];
        const parsed = JSON.parse(jsonMatch[1]!.trim()) as GeneratedProblem;
        return {
            ...parsed,
            xpReward: xpMap[req.difficulty] ?? 100,
            bossMaxHealth: hpMap[req.difficulty] ?? 100,
        };
    } catch {
        console.error('Failed to parse AI-generated problem:', raw.slice(0, 200));
        return null;
    }
}

// ─── Improve an existing problem with AI instructions ─
export async function improveProblem(
    existing: { problemText: string; correctAnswer: string; sophistTrap: string; hints: string[] },
    instructions: string
): Promise<GeneratedProblem | null> {
    const client = getClient();

    const completion = await client.chat.completions.create({
        model: MODEL,
        temperature: 0.7,
        messages: [
            {
                role: 'system',
                content: `Tu esi matemātikas satura redaktors. Uzlabo esošu uzdevumu pēc norādījumiem.
Saglabā to pašu formātu. Raksti latviski. Izmanto LaTeX ($...$).
ATGRIEZT TIKAI JSON:
{
  "title": "...", "description": "...", "problemText": "...", "correctAnswer": "...",
  "sophistTrap": "...", "hints": ["...", "...", "..."],
  "bossName": "...", "sympyAnswer": "..."
}`,
            },
            {
                role: 'user',
                content: `Esošais uzdevums:
Problēma: ${existing.problemText}
Pareizā atbilde: ${existing.correctAnswer}
Sofista lamata: ${existing.sophistTrap}
Padomi: ${existing.hints.join(' | ')}

NORĀDĪJUMI: ${instructions}`,
            },
        ],
    });

    const raw = completion.choices[0]?.message?.content ?? '';
    try {
        const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, raw];
        return JSON.parse(jsonMatch[1]!.trim()) as GeneratedProblem;
    } catch {
        return null;
    }
}

// ─── Batch generate multiple problems ─────────────────
export async function generateBulkProblems(
    req: GenerateRequest,
    count: number
): Promise<GeneratedProblem[]> {
    const results: GeneratedProblem[] = [];
    const batchSize = Math.min(count, 5);

    for (let i = 0; i < batchSize; i++) {
        const problem = await generateBossProblem(req);
        if (problem) results.push(problem);
    }

    return results;
}

// ─── Save generated problem to DB ─────────────────────
export async function saveProblemToDB(
    problem: GeneratedProblem,
    grade: number,
    topic: string,
    difficulty: number,
    competencyId?: string
): Promise<{ id: string } | null> {
    const supabase = createClient();

    const { data, error } = await supabase
        .from('boss_levels')
        .insert({
            title: problem.title,
            description: problem.description,
            grade,
            topic,
            difficulty,
            problem_text: problem.problemText,
            correct_answer: problem.correctAnswer,
            sophist_trap: problem.sophistTrap,
            hints: problem.hints,
            xp_reward: problem.xpReward,
            boss_max_health: problem.bossMaxHealth,
            boss_name: problem.bossName,
            sympy_answer: problem.sympyAnswer || null,
            competency_id: competencyId || null,
            is_active: true,
        })
        .select('id')
        .single();

    if (error) {
        console.error('Failed to save problem:', error);
        return null;
    }

    return { id: data.id };
}

// ─── Update an existing problem ───────────────────────
export async function updateProblem(
    id: string,
    updates: Record<string, unknown>
): Promise<boolean> {
    const supabase = createClient();

    const { error } = await supabase
        .from('boss_levels')
        .update(updates)
        .eq('id', id);

    return !error;
}

// ─── Delete a problem ─────────────────────────────────
export async function deleteProblem(id: string): Promise<boolean> {
    const supabase = createClient();
    const { error } = await supabase
        .from('boss_levels')
        .delete()
        .eq('id', id);
    return !error;
}

// ─── Assign or generate daily challenge ───────────────
export async function assignDailyChallenge(
    date: string,
    bossLevelId?: string,
    grade?: Grade
): Promise<{ id: string } | null> {
    const supabase = createClient();

    // If no boss specified, pick random active one
    let finalBossId = bossLevelId;
    if (!finalBossId) {
        let query = supabase
            .from('boss_levels')
            .select('id')
            .eq('is_active', true);
        if (grade) query = query.eq('grade', grade);
        const { data: bosses } = await query;

        if (!bosses || bosses.length === 0) return null;
        finalBossId = bosses[Math.floor(Math.random() * bosses.length)].id;
    }

    // Upsert (replace if exists)
    const { data: existing } = await supabase
        .from('daily_challenges')
        .select('id')
        .eq('challenge_date', date)
        .single();

    if (existing) {
        await supabase
            .from('daily_challenges')
            .update({ boss_level_id: finalBossId })
            .eq('id', existing.id);
        return { id: existing.id };
    }

    const { data, error } = await supabase
        .from('daily_challenges')
        .insert({
            challenge_date: date,
            boss_level_id: finalBossId,
            bonus_xp: 100,
        })
        .select('id')
        .single();

    if (error) return null;
    return { id: data.id };
}

// ─── Content stats ────────────────────────────────────
export async function getContentStats(): Promise<ContentStats> {
    const supabase = createClient();

    // All problems
    const { data: problems } = await supabase
        .from('boss_levels')
        .select('id, grade, topic, difficulty, is_active, competency_id');

    const all = problems || [];
    const active = all.filter((p) => p.is_active);

    // By grade
    const byGrade: Record<number, number> = {};
    for (const p of all) {
        byGrade[p.grade] = (byGrade[p.grade] || 0) + 1;
    }

    // By topic
    const byTopic: Record<string, number> = {};
    for (const p of all) {
        byTopic[p.topic] = (byTopic[p.topic] || 0) + 1;
    }

    // By difficulty
    const byDifficulty: Record<number, number> = {};
    for (const p of all) {
        byDifficulty[p.difficulty] = (byDifficulty[p.difficulty] || 0) + 1;
    }

    // Competency coverage
    const { data: comps } = await supabase
        .from('competency_standards')
        .select('code, name, domain');

    const compIds = new Set(all.filter((p) => p.competency_id).map((p) => p.competency_id));

    // Get competency id → code mapping
    const { data: compFull } = await supabase
        .from('competency_standards')
        .select('id, code, name, domain');

    const compMap = new Map((compFull || []).map((c) => [c.id, c]));

    const competencyCoverage = (comps || []).map((c) => {
        const count = all.filter((p) => {
            const comp = compMap.get(p.competency_id);
            return comp?.code === c.code;
        }).length;
        return { code: c.code, name: c.name, domain: c.domain, problemCount: count };
    });

    const uncoveredCompetencies = competencyCoverage
        .filter((c) => c.problemCount === 0)
        .map(({ code, name, domain }) => ({ code, name, domain }));

    // Daily challenges  
    const { data: dailies } = await supabase
        .from('daily_challenges')
        .select('id, challenge_date');

    const today = new Date().toISOString().split('T')[0];
    const upcoming = (dailies || []).filter((d) => d.challenge_date >= today).length;

    // Fix: count unique competency IDs  
    void compIds;

    return {
        totalProblems: all.length,
        activeProblems: active.length,
        byGrade,
        byTopic,
        byDifficulty,
        competencyCoverage,
        uncoveredCompetencies,
        dailyChallenges: { total: dailies?.length ?? 0, upcoming },
    };
}
