/**
 * Server-side role guard for API routes.
 *
 * Reads the Supabase session from cookies and checks `users.role`.
 * Returns the user row on success, or a NextResponse (401/403) to return as-is.
 */
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export type UserRole = 'student' | 'teacher' | 'admin';

export interface AuthedUser {
    id: string;
    authId: string;
    role: UserRole;
}

export async function requireRole(allowed: readonly UserRole[]): Promise<AuthedUser | NextResponse> {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        return NextResponse.json({ error: 'Nepieciešama autorizācija.' }, { status: 401 });
    }

    const { data: row, error: rowError } = await supabase
        .from('users')
        .select('id, role')
        .eq('auth_id', user.id)
        .single();

    if (rowError || !row) {
        return NextResponse.json({ error: 'Lietotāja profils nav atrasts.' }, { status: 403 });
    }

    const role = (row.role ?? 'student') as UserRole;
    if (!allowed.includes(role)) {
        return NextResponse.json({ error: 'Nav piekļuves tiesību.' }, { status: 403 });
    }

    return { id: row.id, authId: user.id, role };
}

export function isAuthError(result: AuthedUser | NextResponse): result is NextResponse {
    return result instanceof NextResponse;
}
