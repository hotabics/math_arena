import { NextRequest, NextResponse } from 'next/server';
import { createRoom, joinRoom, leaveRoom, getRoom, fetchRandomBossProblem } from '@/lib/coop/coopEngine';

/**
 * POST /api/coop — Create a new co-op room
 * PATCH /api/coop — Join a room by code
 * DELETE /api/coop — Leave a room
 * GET /api/coop?roomId=xxx — Get room state + boss problem
 */

export async function POST(request: NextRequest) {
    const { hostId, bossLevelId, grade } = await request.json();

    if (!hostId) {
        return NextResponse.json({ error: 'hostId required' }, { status: 400 });
    }

    // If no bossLevelId provided, pick a random one
    let finalBossId = bossLevelId;
    if (!finalBossId) {
        const randomBoss = await fetchRandomBossProblem(grade || undefined);
        if (!randomBoss) {
            return NextResponse.json({ error: 'Nav pieejamu boss līmeņu' }, { status: 404 });
        }
        finalBossId = randomBoss.id;
    }

    const result = await createRoom(hostId, finalBossId);
    if (!result) {
        return NextResponse.json({ error: 'Failed to create room' }, { status: 500 });
    }

    return NextResponse.json({
        roomId: result.roomId,
        roomCode: result.roomCode,
        bossProblem: result.bossProblem,
    });
}

export async function PATCH(request: NextRequest) {
    const { guestId, roomCode } = await request.json();

    if (!guestId || !roomCode) {
        return NextResponse.json({ error: 'guestId and roomCode required' }, { status: 400 });
    }

    const result = await joinRoom(guestId, roomCode);
    if (!result) {
        return NextResponse.json({ error: 'Room not found or already full' }, { status: 404 });
    }

    return NextResponse.json({
        room: result.room,
        bossProblem: result.bossProblem,
    });
}

export async function DELETE(request: NextRequest) {
    const { userId, roomId } = await request.json();

    if (!userId || !roomId) {
        return NextResponse.json({ error: 'userId and roomId required' }, { status: 400 });
    }

    await leaveRoom(userId, roomId);
    return NextResponse.json({ ok: true });
}

export async function GET(request: NextRequest) {
    const roomId = new URL(request.url).searchParams.get('roomId');
    if (!roomId) {
        return NextResponse.json({ error: 'roomId required' }, { status: 400 });
    }

    const result = await getRoom(roomId);
    if (!result) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    return NextResponse.json({
        room: result.room,
        bossProblem: result.bossProblem,
    });
}
