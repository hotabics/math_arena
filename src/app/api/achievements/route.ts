import { NextRequest, NextResponse } from 'next/server';
import {
    getUserStats,
    checkAndAwardBadges,
    getUserAchievements,
    getUserCosmetics,
    toggleCosmetic,
} from '@/lib/achievements/achievementEngine';
import { BADGES } from '@/lib/achievements/badges';

/**
 * GET  /api/achievements?userId=x — Get badges, cosmetics, stats
 * POST /api/achievements — Check & award new badges
 * PATCH /api/achievements — Equip/unequip cosmetic
 */

export async function GET(request: NextRequest) {
    const userId = new URL(request.url).searchParams.get('userId');
    if (!userId) {
        return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    try {
        const [stats, achievements] = await Promise.all([
            getUserStats(userId),
            getUserAchievements(userId),
        ]);

        const cosmetics = await getUserCosmetics(
            userId,
            achievements.earnedBadgeIds,
            stats.level
        );

        // Build badge list with earned status
        const badges = BADGES.map((b) => ({
            id: b.id,
            name: b.name,
            description: b.description,
            icon: b.icon,
            rarity: b.rarity,
            earned: achievements.earnedBadgeIds.includes(b.id),
            earnedAt: achievements.earnedAt[b.id] ?? null,
        }));

        return NextResponse.json({
            badges,
            cosmetics: {
                unlocked: cosmetics.unlocked,
                equipped: cosmetics.equipped,
            },
            stats,
        });
    } catch (error) {
        console.error('Achievements GET error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const { userId } = await request.json();
        if (!userId) {
            return NextResponse.json({ error: 'userId required' }, { status: 400 });
        }

        const { newBadges, allBadges } = await checkAndAwardBadges(userId);

        return NextResponse.json({
            newBadges: newBadges.map((b) => ({
                id: b.id,
                name: b.name,
                icon: b.icon,
                rarity: b.rarity,
            })),
            totalBadges: allBadges.length,
        });
    } catch (error) {
        console.error('Achievements POST error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

export async function PATCH(request: NextRequest) {
    try {
        const { userId, cosmeticId, equip } = await request.json();
        if (!userId || !cosmeticId || equip === undefined) {
            return NextResponse.json({ error: 'userId, cosmeticId, equip required' }, { status: 400 });
        }

        await toggleCosmetic(userId, cosmeticId, equip);
        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error('Achievements PATCH error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
