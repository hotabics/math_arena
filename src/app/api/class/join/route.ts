import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * POST /api/class/join  { code: string }
 * Adds the signed-in user to the class with that join code (via SECURITY DEFINER fn).
 */
export async function POST(request: NextRequest) {
    const body = await request.json().catch(() => null);
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{4,8}$/.test(code)) {
        return NextResponse.json({ error: 'Nederīgs klases kods.' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Nepieciešama autorizācija.' }, { status: 401 });

    const { data, error } = await supabase.rpc('join_class', { p_code: code });
    if (error) {
        const notFound = error.message.includes('class not found');
        return NextResponse.json(
            { error: notFound ? 'Klase ar šādu kodu nav atrasta.' : 'Neizdevās pievienoties klasei.' },
            { status: notFound ? 404 : 500 }
        );
    }
    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({ classId: row?.class_id, name: row?.class_name, grade: row?.class_grade });
}
