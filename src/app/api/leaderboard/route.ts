import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/client';

/**
 * GET /api/leaderboard?grade=12&limit=20
 * Returns ranked users by XP.
 */
export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const grade = searchParams.get('grade');
    const limit = parseInt(searchParams.get('limit') || '20');

    const supabase = createClient();

    let query = supabase
        .from('users')
        .select('id, display_name, grade, xp, level, avatar_url')
        .order('xp', { ascending: false })
        .limit(Math.min(limit, 100));

    if (grade) {
        query = query.eq('grade', parseInt(grade));
    }

    const { data, error } = await query;

    if (error) {
        return NextResponse.json({ error: 'Failed to fetch leaderboard' }, { status: 500 });
    }

    const ranked = (data || []).map((user, index) => ({
        rank: index + 1,
        id: user.id,
        displayName: user.display_name,
        grade: user.grade,
        xp: user.xp,
        level: user.level,
        avatarUrl: user.avatar_url,
    }));

    return NextResponse.json({ leaderboard: ranked });
}
