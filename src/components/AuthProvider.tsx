'use client';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';

export interface UserProfile {
    id: string;
    auth_id: string;
    display_name: string;
    grade: number;
    role?: 'student' | 'teacher' | 'admin';
    xp: number;
    level: number;
    avatar_url: string | null;
    created_at: string;
    updated_at: string;
}

interface AuthContextType {
    user: User | null;
    profile: UserProfile | null;
    loading: boolean;
    signOut: () => Promise<void>;
    refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    profile: null,
    loading: true,
    signOut: async () => { },
    refreshProfile: async () => { },
});

export function useAuth() {
    return useContext(AuthContext);
}

export default function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    const supabase = createClient();

    const fetchProfile = useCallback(async (authUser: User) => {
        const { data } = await supabase
            .from('users')
            .select('*')
            .eq('auth_id', authUser.id)
            .single();

        if (data) {
            setProfile(data as UserProfile);
        } else {
            // Auto-create profile if it doesn't exist (for email signups)
            const { data: newProfile } = await supabase
                .from('users')
                .insert({
                    auth_id: authUser.id,
                    display_name: authUser.user_metadata?.display_name || authUser.user_metadata?.full_name || 'Skolēns',
                    grade: authUser.user_metadata?.grade || 9,
                })
                .select()
                .single();

            if (newProfile) {
                setProfile(newProfile as UserProfile);
            }
        }
    }, [supabase]);

    const refreshProfile = useCallback(async () => {
        if (user) {
            await fetchProfile(user);
        }
    }, [user, fetchProfile]);

    useEffect(() => {
        const getInitialSession = async () => {
            const { data: { user: authUser } } = await supabase.auth.getUser();
            setUser(authUser);

            if (authUser) {
                await fetchProfile(authUser);
            }

            setLoading(false);
        };

        getInitialSession();

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, session) => {
                const authUser = session?.user ?? null;
                setUser(authUser);

                if (authUser) {
                    await fetchProfile(authUser);
                } else {
                    setProfile(null);
                }

                setLoading(false);
            }
        );

        return () => subscription.unsubscribe();
    }, [supabase, fetchProfile]);

    const signOut = useCallback(async () => {
        await supabase.auth.signOut();
        setUser(null);
        setProfile(null);
        window.location.href = '/auth/login';
    }, [supabase]);

    return (
        <AuthContext.Provider value={{ user, profile, loading, signOut, refreshProfile }}>
            {children}
        </AuthContext.Provider>
    );
}
