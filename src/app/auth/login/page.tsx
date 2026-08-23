'use client';

import { useState } from 'react';
import { type Grade, DEFAULT_GRADE, GRADES } from '@/lib/grade';
import { createClient } from '@/lib/supabase/client';

type AuthMode = 'login' | 'register';

export default function LoginPage() {
    const [mode, setMode] = useState<AuthMode>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [grade, setGrade] = useState<Grade>(DEFAULT_GRADE);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const supabase = createClient();

    const handleEmailAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccessMessage(null);
        setLoading(true);

        try {
            if (mode === 'register') {
                const { error: signUpError } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        data: {
                            display_name: displayName || 'Skolēns',
                            grade,
                        },
                    },
                });

                if (signUpError) throw signUpError;

                setSuccessMessage(
                    'Reģistrācija veiksmīga! Pārbaudi savu e-pastu, lai apstiprinātu kontu.'
                );
            } else {
                const { error: signInError } = await supabase.auth.signInWithPassword({
                    email,
                    password,
                });

                if (signInError) throw signInError;

                window.location.href = '/';
            }
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Kaut kas nogāja greizi';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const handleOAuthLogin = async (provider: 'google' | 'apple') => {
        setError(null);
        const { error } = await supabase.auth.signInWithOAuth({
            provider,
            options: {
                redirectTo: `${window.location.origin}/auth/callback`,
            },
        });
        if (error) {
            setError(
                error.message.toLowerCase().includes('provider is not enabled')
                    ? `${provider === 'apple' ? 'Apple' : 'Google'} pieslēgšanās vēl nav ieslēgta. Izmanto e-pastu vai citu veidu.`
                    : error.message
            );
        }
    };
    const handleGoogleLogin = () => handleOAuthLogin('google');
    const handleAppleLogin = () => handleOAuthLogin('apple');

    return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-950 px-4">
            {/* Ambient glow */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-indigo-600/8 rounded-full blur-[120px]" />
                <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-purple-600/5 rounded-full blur-[100px]" />
            </div>

            <div className="relative w-full max-w-md">
                {/* Logo */}
                <div className="text-center mb-8">
                    <span className="text-4xl mb-3 block">⚔️</span>
                    <h1 className="text-2xl font-bold text-zinc-100 tracking-tight">
                        Sokrāta Arēna
                    </h1>
                    <p className="text-sm text-zinc-500 mt-1">
                        Matemātikas Stratagēmas
                    </p>
                </div>

                {/* Card */}
                <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-8 shadow-2xl shadow-black/40">
                    {/* Tabs */}
                    <div className="flex bg-zinc-800/50 rounded-xl p-1 mb-6">
                        <button
                            onClick={() => { setMode('login'); setError(null); setSuccessMessage(null); }}
                            className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 ${mode === 'login'
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                                    : 'text-zinc-400 hover:text-zinc-300'
                                }`}
                        >
                            Pieslēgties
                        </button>
                        <button
                            onClick={() => { setMode('register'); setError(null); setSuccessMessage(null); }}
                            className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 ${mode === 'register'
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                                    : 'text-zinc-400 hover:text-zinc-300'
                                }`}
                        >
                            Reģistrēties
                        </button>
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    {/* Success */}
                    {successMessage && (
                        <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-sm">
                            {successMessage}
                        </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleEmailAuth} className="space-y-4">
                        {mode === 'register' && (
                            <div>
                                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                                    Vārds
                                </label>
                                <input
                                    type="text"
                                    value={displayName}
                                    onChange={(e) => setDisplayName(e.target.value)}
                                    placeholder="Tavs vārds"
                                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/50 rounded-xl text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                                E-pasts
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="tavs@epasts.lv"
                                required
                                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/50 rounded-xl text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                                Parole
                            </label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                required
                                minLength={6}
                                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/50 rounded-xl text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
                            />
                        </div>

                        {mode === 'register' && (
                            <div>
                                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                                    Klase
                                </label>
                                <div className="grid grid-cols-4 gap-2">
                                    {GRADES.map((g) => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => setGrade(g)}
                                            className={`py-3 rounded-xl text-sm font-semibold border transition-all duration-200 ${grade === g
                                                    ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300 shadow-lg shadow-indigo-600/10'
                                                    : 'bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:text-zinc-300 hover:border-zinc-600/50'
                                                }`}
                                        >
                                            {g}. klase
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-200 shadow-lg shadow-indigo-600/25 hover:shadow-indigo-500/30"
                        >
                            {loading
                                ? '...'
                                : mode === 'login'
                                    ? 'Pieslēgties'
                                    : 'Izveidot kontu'}
                        </button>
                    </form>

                    {/* Divider */}
                    <div className="relative my-6">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-zinc-800" />
                        </div>
                        <div className="relative flex justify-center">
                            <span className="px-3 bg-zinc-900/60 text-xs text-zinc-500 uppercase tracking-wider">
                                vai
                            </span>
                        </div>
                    </div>

                    {/* Google OAuth */}
                    <button
                        onClick={handleGoogleLogin}
                        className="w-full py-3 bg-zinc-800/70 hover:bg-zinc-700/70 border border-zinc-700/50 hover:border-zinc-600/50 text-zinc-200 font-medium rounded-xl transition-all duration-200 flex items-center justify-center gap-3"
                    >
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                                fill="#4285F4"
                            />
                            <path
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                fill="#34A853"
                            />
                            <path
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                fill="#FBBC05"
                            />
                            <path
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                fill="#EA4335"
                            />
                        </svg>
                        Pieslēgties ar Google
                    </button>

                    {/* Apple OAuth */}
                    <button
                        onClick={handleAppleLogin}
                        className="w-full mt-2 py-3 bg-zinc-100 hover:bg-white text-zinc-900 font-medium rounded-xl transition-all duration-200 flex items-center justify-center gap-3"
                    >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M16.365 1.43c0 1.14-.47 2.2-1.22 3.01-.8.87-2.1 1.54-3.17 1.45-.13-1.1.43-2.26 1.16-3.02.8-.86 2.18-1.5 3.23-1.44zM20.9 17.18c-.53 1.2-.78 1.74-1.46 2.8-.95 1.47-2.29 3.3-3.95 3.31-1.47.02-1.85-.96-3.85-.95-2 .01-2.42.97-3.9.95-1.66-.02-2.93-1.67-3.88-3.14C1.2 16.1.93 11.25 2.75 8.63c1.3-1.86 3.35-2.95 5.27-2.95 1.96 0 3.19 1.08 4.81 1.08 1.57 0 2.53-1.08 4.8-1.08 1.7 0 3.5.93 4.79 2.53-4.2 2.3-3.52 8.3-1.52 8.97z" />
                        </svg>
                        Pieslēgties ar Apple
                    </button>
                </div>

                {/* Footer */}
                <p className="text-center text-xs text-zinc-600 mt-6">
                    Sokrāta Arēna · Matemātikas eksāmenu sagatavošana
                </p>
            </div>
        </div>
    );
}
