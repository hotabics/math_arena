import { NextRequest, NextResponse } from 'next/server';
import { getTodaysChallenge } from '@/lib/progression/dailyChallenge';

/**
 * GET /api/daily?userId=xxx
 * Returns today's daily challenge.
 */
export async function GET(request: NextRequest) {
    const userId = new URL(request.url).searchParams.get('userId') || undefined;

    const challenge = await getTodaysChallenge(userId);

    if (!challenge) {
        return NextResponse.json({ challenge: null, message: 'No challenge available today.' });
    }

    return NextResponse.json({ challenge });
}
