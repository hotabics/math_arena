import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isAuthError, requireRole } from '@/lib/auth/requireRole';
import { makeJoinCode } from '@/lib/teacher/joinCode';
import type { StudentRow } from '@/lib/teacher/export';

/**
 * GET  /api/teacher                → { classes: [...] }
 * GET  /api/teacher?classId=…      → { class, students: StudentRow[] }
 * POST /api/teacher { action: 'create_class', name, grade }
 * POST /api/teacher { action: 'toggle_class', classId, isActive }
 */
export async function GET(request: NextRequest) {
    const auth = await requireRole(['teacher', 'admin']);
    if (isAuthError(auth)) return auth;
    const supabase = await createClient();
    const classId = request.nextUrl.searchParams.get('classId');

    if (!classId) {
        const { data, error } = await supabase
            .from('classes')
            .select('id, name, grade, join_code, is_active, created_at, class_members(count)')
            .eq('teacher_id', auth.id)
            .order('created_at', { ascending: false });
        if (error) return NextResponse.json({ error: 'Neizdevās ielādēt klases.' }, { status: 500 });
        const classes = (data ?? []).map((c) => ({
            id: c.id, name: c.name, grade: c.grade, joinCode: c.join_code, isActive: c.is_active,
            memberCount: (c.class_members as unknown as { count: number }[])[0]?.count ?? 0,
        }));
        return NextResponse.json({ classes });
    }

    const { data: cls } = await supabase.from('classes').select('id, name, grade, join_code').eq('id', classId).eq('teacher_id', auth.id).single();
    if (!cls) return NextResponse.json({ error: 'Klase nav atrasta.' }, { status: 404 });

    const { data: members } = await supabase.from('class_members').select('user_id, users(display_name)').eq('class_id', classId);
    const userIds = (members ?? []).map((m) => m.user_id);
    const { data: sessions } = userIds.length
        ? await supabase
            .from('diagnostic_sessions')
            .select('user_id, session_code, finished_at, total_ms, radar, answers')
            .in('user_id', userIds)
            .not('finished_at', 'is', null)
            .order('finished_at', { ascending: false })
        : { data: [] };

    const latest = new Map<string, NonNullable<typeof sessions>[number]>();
    const previous = new Map<string, NonNullable<typeof sessions>[number]>();
    for (const s of sessions ?? []) {
        if (!latest.has(s.user_id)) latest.set(s.user_id, s);
        else if (!previous.has(s.user_id)) previous.set(s.user_id, s);
    }

    const students: StudentRow[] = (members ?? []).map((m) => {
        const s = latest.get(m.user_id);
        const u = m.users as unknown as { display_name: string } | null;
        return {
            userId: m.user_id,
            displayName: u?.display_name ?? 'Skolēns',
            sessionCode: s?.session_code ?? null,
            finishedAt: s?.finished_at ?? null,
            totalMs: s?.total_ms ?? null,
            radar: s?.radar ?? {},
            previousRadar: previous.get(m.user_id)?.radar ?? null,
            answers: (s?.answers ?? []) as StudentRow['answers'],
        };
    }).sort((a, b) => a.displayName.localeCompare(b.displayName, 'lv'));

    return NextResponse.json({ class: { id: cls.id, name: cls.name, grade: cls.grade, joinCode: cls.join_code }, students });
}

export async function POST(request: NextRequest) {
    const auth = await requireRole(['teacher', 'admin']);
    if (isAuthError(auth)) return auth;
    const supabase = await createClient();
    const body = await request.json().catch(() => null);

    if (body?.action === 'create_class') {
        const name = String(body.name ?? '').trim().slice(0, 40);
        const grade = Number(body.grade);
        if (name.length < 1 || ![7, 8, 9, 12].includes(grade)) {
            return NextResponse.json({ error: 'Norādi nosaukumu un klasi.' }, { status: 400 });
        }
        for (let attempt = 0; attempt < 5; attempt++) {
            const join_code = makeJoinCode();
            const { data, error } = await supabase
                .from('classes')
                .insert({ teacher_id: auth.id, name, grade, join_code })
                .select('id, name, grade, join_code')
                .single();
            if (!error && data) return NextResponse.json({ class: { id: data.id, name: data.name, grade: data.grade, joinCode: data.join_code } });
            if (error && !error.message.includes('duplicate')) {
                console.error('create_class failed:', error);
                return NextResponse.json({ error: 'Neizdevās izveidot klasi.' }, { status: 500 });
            }
        }
        return NextResponse.json({ error: 'Neizdevās izveidot unikālu kodu.' }, { status: 500 });
    }

    if (body?.action === 'toggle_class') {
        const { error } = await supabase
            .from('classes')
            .update({ is_active: Boolean(body.isActive) })
            .eq('id', String(body.classId))
            .eq('teacher_id', auth.id);
        if (error) return NextResponse.json({ error: 'Neizdevās atjaunināt.' }, { status: 500 });
        return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Nezināma darbība.' }, { status: 400 });
}
