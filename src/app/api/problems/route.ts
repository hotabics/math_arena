import { NextRequest, NextResponse } from 'next/server';
import { parseGrade } from '@/lib/grade';
import { fetchProblems, generateVariation, type ProblemFilter } from '@/lib/problems/problemGenerator';
import { getDefaultScenario } from '@/lib/ai/scenarios';

/**
 * GET /api/problems?grade=12&topic=algebra&difficulty=2
 * List problems with optional filters.
 */
export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);

    const filter: ProblemFilter = {};
    const grade = searchParams.get('grade');
    const parsedGrade = parseGrade(grade);
    if (parsedGrade) filter.grade = parsedGrade;
    if (searchParams.get('topic')) filter.topic = searchParams.get('topic')!;
    if (searchParams.get('difficulty')) filter.difficulty = parseInt(searchParams.get('difficulty')!);

    const problems = await fetchProblems(filter);

    // Fall back to hardcoded if Supabase returns nothing
    if (problems.length === 0) {
        return NextResponse.json({ problems: [getDefaultScenario()], source: 'fallback' });
    }

    return NextResponse.json({ problems, source: 'database' });
}

/**
 * POST /api/problems
 * Generate a variation of an existing problem.
 *
 * Body: { action: 'generate', templateId: string }
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        if (body.action === 'generate') {
            const problems = await fetchProblems();
            const template = problems.find((p) => p.id === body.templateId);

            if (!template) {
                return NextResponse.json(
                    { error: 'Template problem not found' },
                    { status: 404 }
                );
            }

            const variation = await generateVariation(template);

            if (!variation) {
                return NextResponse.json(
                    { error: 'Failed to generate variation' },
                    { status: 500 }
                );
            }

            return NextResponse.json({ variation, template: template.title });
        }

        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    } catch (error) {
        console.error('Problems API error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
