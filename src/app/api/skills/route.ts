import { NextRequest, NextResponse } from 'next/server';
import { getUserSkillTree, recordSkillAttempt } from '@/lib/progression/skillEngine';

/**
 * GET /api/skills?userId=xxx&level=5
 * Returns the user's full skill tree state.
 */
export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const level = parseInt(searchParams.get('level') || '1');
    const band = searchParams.get('band') === 'basic' ? 'basic' : 'secondary';

    if (!userId) {
        return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    const tree = await getUserSkillTree(userId, level, band);
    return NextResponse.json(tree);
}

/**
 * POST /api/skills { userId, competencyCode, isVictory }
 * Records a boss-fight attempt for a competency (generated arena uses this on defeat).
 */
export async function POST(request: NextRequest) {
    const body = await request.json().catch(() => null);
    const userId = typeof body?.userId === 'string' ? body.userId : null;
    const competencyCode = typeof body?.competencyCode === 'string' ? body.competencyCode : null;
    if (!userId || !competencyCode || !/^M\d{1,2}\.[A-Z]+\.\d+$/.test(competencyCode)) {
        return NextResponse.json({ error: 'userId and competencyCode required' }, { status: 400 });
    }
    await recordSkillAttempt(userId, competencyCode, Boolean(body.isVictory));
    return NextResponse.json({ ok: true });
}
