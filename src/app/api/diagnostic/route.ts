import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hashSeed } from '@/lib/generators';
import {
    allMisconceptions,
    buildRadar,
    makeSessionCode,
    parseGradeFromCode,
    summarizeBlocks,
    totalMs,
    type DiagnosticAnswer,
} from '@/lib/diagnostics/radar';
import { BLOCK_COMPETENCY } from '@/lib/diagnostics/blocks';

async function currentUser() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { supabase, userId: null };
    const { data } = await supabase.from('users').select('id, grade').eq('auth_id', user.id).single();
    return { supabase, userId: data?.id ?? null, grade: data?.grade as number | undefined };
}

const unauthorized = () => NextResponse.json({ error: 'Nepieciešama autorizācija.' }, { status: 401 });

/** GET /api/diagnostic?code=TEST-7-A84F — load own session */
export async function GET(request: NextRequest) {
    const code = request.nextUrl.searchParams.get('code') ?? '';
    const { supabase, userId } = await currentUser();
    if (!userId) return unauthorized();

    if (request.nextUrl.searchParams.get('history') === '1') {
        const { data } = await supabase
            .from('diagnostic_sessions')
            .select('session_code, grade, radar, finished_at, total_ms')
            .eq('user_id', userId)
            .not('finished_at', 'is', null)
            .order('finished_at', { ascending: false })
            .limit(20);
        return NextResponse.json({ history: data ?? [] });
    }

    if (request.nextUrl.searchParams.get('latest') === '1') {
        const { data } = await supabase
            .from('diagnostic_sessions')
            .select('session_code, grade, radar, finished_at')
            .eq('user_id', userId)
            .not('finished_at', 'is', null)
            .order('finished_at', { ascending: false })
            .limit(1)
            .maybeSingle();
        return NextResponse.json({ latest: data ?? null });
    }

    const { data, error } = await supabase
        .from('diagnostic_sessions')
        .select('session_code, grade, answers, radar, total_ms, started_at, finished_at, user:users(display_name)')
        .eq('session_code', code)
        .single();
    if (error || !data) return NextResponse.json({ error: 'Sesija nav atrasta.' }, { status: 404 });

    // Previous finished run of the same student & grade (for the radar delta).
    const { data: owner } = await supabase.from('diagnostic_sessions').select('user_id').eq('session_code', code).single();
    const { data: prev } = data.finished_at && owner
        ? await supabase
            .from('diagnostic_sessions')
            .select('session_code, radar, finished_at')
            .eq('user_id', owner.user_id)
            .eq('grade', data.grade)
            .not('finished_at', 'is', null)
            .lt('finished_at', data.finished_at)
            .order('finished_at', { ascending: false })
            .limit(1)
            .maybeSingle()
        : { data: null };
    return NextResponse.json({ ...data, previous: prev ?? null });
}

/** POST /api/diagnostic { action: 'start', grade } | { action: 'finish', code, answers } */
export async function POST(request: NextRequest) {
    const body = await request.json().catch(() => null);
    const { supabase, userId, grade: profileGrade } = await currentUser();
    if (!userId) return unauthorized();

    if (body?.action === 'start') {
        const grade = body.grade === 7 || body.grade === 8 ? body.grade : profileGrade === 8 ? 8 : 7;
        for (let attempt = 0; attempt < 5; attempt++) {
            const code = makeSessionCode(grade);
            const { error } = await supabase.from('diagnostic_sessions').insert({
                session_code: code,
                seed: hashSeed(code) | 0,
                user_id: userId,
                grade,
            });
            if (!error) return NextResponse.json({ code, grade });
            if (!error.message.includes('duplicate')) {
                console.error('diagnostic start failed:', error);
                return NextResponse.json({ error: 'Neizdevās sākt testu.' }, { status: 500 });
            }
        }
        return NextResponse.json({ error: 'Neizdevās izveidot unikālu kodu.' }, { status: 500 });
    }

    if (body?.action === 'finish') {
        const code = String(body.code ?? '');
        const answers = body.answers as DiagnosticAnswer[];
        if (!parseGradeFromCode(code) || !Array.isArray(answers) || answers.length === 0) {
            return NextResponse.json({ error: 'Nederīgi dati.' }, { status: 400 });
        }
        const radar = buildRadar(answers);
        const { error } = await supabase
            .from('diagnostic_sessions')
            .update({ answers, radar, total_ms: totalMs(answers), finished_at: new Date().toISOString() })
            .eq('session_code', code)
            .eq('user_id', userId);
        if (error) return NextResponse.json({ error: 'Neizdevās saglabāt rezultātu.' }, { status: 500 });

        await writeStudentModel(supabase, userId, answers);
        return NextResponse.json({ radar, summary: summarizeBlocks(answers) });
    }

    return NextResponse.json({ error: 'Nezināma darbība.' }, { status: 400 });
}

/** PATCH /api/diagnostic { code, answers } — autosave full answer list */
export async function PATCH(request: NextRequest) {
    const body = await request.json().catch(() => null);
    const { supabase, userId } = await currentUser();
    if (!userId) return unauthorized();
    const code = String(body?.code ?? '');
    if (!parseGradeFromCode(code) || !Array.isArray(body?.answers)) {
        return NextResponse.json({ error: 'Nederīgi dati.' }, { status: 400 });
    }
    const { error } = await supabase
        .from('diagnostic_sessions')
        .update({ answers: body.answers })
        .eq('session_code', code)
        .eq('user_id', userId)
        .is('finished_at', null);
    if (error) return NextResponse.json({ error: 'Neizdevās saglabāt.' }, { status: 500 });
    return NextResponse.json({ ok: true });
}

/** Feed the radar into student_models so Socrates and the card deck know about it. */
async function writeStudentModel(
    supabase: Awaited<ReturnType<typeof createClient>>,
    userId: string,
    answers: DiagnosticAnswer[]
) {
    const summary = summarizeBlocks(answers);
    const struggling = summary.filter((s) => s.color !== 'green').map((s) => BLOCK_COMPETENCY[s.blockId]);
    const mastered = summary.filter((s) => s.color === 'green').map((s) => BLOCK_COMPETENCY[s.blockId]);
    const misconceptions = allMisconceptions(answers);

    const { data: existing } = await supabase
        .from('student_models')
        .select('misconceptions, topics_struggling, topics_mastered')
        .eq('user_id', userId)
        .maybeSingle();

    const merged = {
        misconceptions: [...new Set([...(existing?.misconceptions ?? []), ...misconceptions])].slice(-20),
        topics_struggling: [...new Set([...(existing?.topics_struggling ?? []).filter((t: string) => !mastered.includes(t)), ...struggling])],
        topics_mastered: [...new Set([...(existing?.topics_mastered ?? []).filter((t: string) => !struggling.includes(t)), ...mastered])],
        updated_at: new Date().toISOString(),
    };

    const { error } = existing
        ? await supabase.from('student_models').update(merged).eq('user_id', userId)
        : await supabase.from('student_models').insert({ user_id: userId, ...merged });
    if (error) console.error('student_models write failed (non-fatal):', error);
}
