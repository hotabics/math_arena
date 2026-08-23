import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
    // OAuth fallback: if Supabase sent the PKCE `code` to any page other than
    // /auth/callback (happens when redirectTo is not in the Redirect URL allow-list
    // and Supabase falls back to the Site URL), route it to the callback handler.
    const code = request.nextUrl.searchParams.get('code');
    if (code && !request.nextUrl.pathname.startsWith('/auth/callback') && !request.nextUrl.pathname.startsWith('/api')) {
        const url = request.nextUrl.clone();
        url.pathname = '/auth/callback';
        url.search = '';
        url.searchParams.set('code', code);
        url.searchParams.set('next', request.nextUrl.pathname === '/' ? '/' : request.nextUrl.pathname);
        return NextResponse.redirect(url);
    }
    return await updateSession(request);
}

export const config = {
    matcher: [
        /*
         * Match all request paths except:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - public folder assets
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
};
