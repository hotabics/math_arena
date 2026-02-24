import { NextRequest, NextResponse } from 'next/server';
import { getUserSkillTree } from '@/lib/progression/skillEngine';

/**
 * GET /api/skills?userId=xxx&level=5
 * Returns the user's full skill tree state.
 */
export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const level = parseInt(searchParams.get('level') || '1');

    if (!userId) {
        return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    const tree = await getUserSkillTree(userId, level);
    return NextResponse.json(tree);
}
