import { NextRequest, NextResponse } from 'next/server';
import { requireRole, isAuthError } from '@/lib/auth/requireRole';
import {
    generateBossProblem,
    improveProblem,
    generateBulkProblems,
    saveProblemToDB,
    updateProblem,
    deleteProblem,
    assignDailyChallenge,
    getContentStats,
    type GenerateRequest,
} from '@/lib/admin/contentGenerator';

/**
 * POST /api/admin — Admin content management actions
 *
 * Body: { action: string, ...params }
 */
export async function POST(request: NextRequest) {
    const auth = await requireRole(['admin', 'teacher']);
    if (isAuthError(auth)) return auth;

    try {
        const body = await request.json();
        const { action } = body;

        switch (action) {
            // ── Generate a new boss problem via AI ──
            case 'generate_problem': {
                const req: GenerateRequest = {
                    grade: body.grade,
                    topic: body.topic,
                    difficulty: body.difficulty ?? 2,
                    competencyCode: body.competencyCode,
                    bossName: body.bossName,
                };

                const problem = await generateBossProblem(req);
                if (!problem) {
                    return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
                }

                // If autoSave, insert into DB immediately
                if (body.autoSave) {
                    const saved = await saveProblemToDB(
                        problem, req.grade, req.topic, req.difficulty, body.competencyId
                    );
                    return NextResponse.json({ problem, saved });
                }

                return NextResponse.json({ problem });
            }

            // ── Bulk generate problems ──
            case 'generate_bulk': {
                const req: GenerateRequest = {
                    grade: body.grade,
                    topic: body.topic,
                    difficulty: body.difficulty ?? 2,
                    competencyCode: body.competencyCode,
                };
                const count = Math.min(body.count ?? 3, 5);
                const problems = await generateBulkProblems(req, count);
                return NextResponse.json({ problems, generated: problems.length });
            }

            // ── Improve an existing problem ──
            case 'improve_problem': {
                const improved = await improveProblem(
                    {
                        problemText: body.problemText,
                        correctAnswer: body.correctAnswer,
                        sophistTrap: body.sophistTrap,
                        hints: body.hints || [],
                    },
                    body.instructions
                );
                if (!improved) {
                    return NextResponse.json({ error: 'Improvement failed' }, { status: 500 });
                }
                return NextResponse.json({ problem: improved });
            }

            // ── Save a generated problem to DB ──
            case 'save_problem': {
                const saved = await saveProblemToDB(
                    body.problem,
                    body.grade,
                    body.topic,
                    body.difficulty,
                    body.competencyId
                );
                if (!saved) {
                    return NextResponse.json({ error: 'Save failed' }, { status: 500 });
                }
                return NextResponse.json({ saved });
            }

            // ── Update an existing problem ──
            case 'update_problem': {
                const ok = await updateProblem(body.id, body.updates);
                return NextResponse.json({ ok });
            }

            // ── Delete a problem ──
            case 'delete_problem': {
                const ok = await deleteProblem(body.id);
                return NextResponse.json({ ok });
            }

            // ── Assign/generate daily challenge ──
            case 'assign_daily': {
                const result = await assignDailyChallenge(
                    body.date,
                    body.bossLevelId,
                    body.grade
                );
                if (!result) {
                    return NextResponse.json({ error: 'Assignment failed' }, { status: 500 });
                }
                return NextResponse.json({ daily: result });
            }

            // ── Get content stats ──
            case 'content_stats': {
                const stats = await getContentStats();
                return NextResponse.json({ stats });
            }

            default:
                return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
        }
    } catch (error) {
        console.error('Admin API error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
