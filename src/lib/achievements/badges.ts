/**
 * Badge Definitions — achievement badges earned by gameplay milestones.
 *
 * Each badge has criteria checked against aggregated user stats.
 */

export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Badge {
    id: string;
    name: string;
    description: string;
    icon: string;
    rarity: BadgeRarity;
    check: (stats: UserStats) => boolean;
}

export interface UserStats {
    level: number;
    xp: number;
    totalSessions: number;
    completedSessions: number;
    bestStreak: number;
    currentStreak: number;
    bossesDefeated: number;
    coopWins: number;
    combosTriggered: number;
    dailyChallengesCompleted: number;
    masteredSkills: string[];       // competency codes with mastery >= 60
    masteredDomains: string[];      // domains fully mastered
    totalBadges: number;            // for completionist check
}

export const BADGES: Badge[] = [
    // ─── Common ───────────────────────────────────────
    {
        id: 'first_victory',
        name: 'Pirmā Uzvara',
        description: 'Uzveici savu pirmo Boss',
        icon: '🏅',
        rarity: 'common',
        check: (s) => s.bossesDefeated >= 1,
    },
    {
        id: 'streak_10',
        name: 'Desmit Sērija',
        description: '10 pareizu atbilžu pēc kārtas',
        icon: '🔥',
        rarity: 'common',
        check: (s) => s.bestStreak >= 10,
    },
    {
        id: 'daily_7',
        name: 'Dienas Izaicinātājs',
        description: 'Izpildi 7 dienas izaicinājumus',
        icon: '📅',
        rarity: 'common',
        check: (s) => s.dailyChallengesCompleted >= 7,
    },
    {
        id: 'level_5',
        name: 'Ceļa Sākums',
        description: 'Sasniedz 5. līmeni',
        icon: '⭐',
        rarity: 'common',
        check: (s) => s.level >= 5,
    },

    // ─── Rare ─────────────────────────────────────────
    {
        id: 'algebra_master',
        name: 'Algebras Meistars',
        description: 'Apgūsti visas algebras prasmes (≥60%)',
        icon: '🧮',
        rarity: 'rare',
        check: (s) => s.masteredDomains.includes('algebra'),
    },
    {
        id: 'geometry_hero',
        name: 'Ģeometrijas Varonis',
        description: 'Apgūsti visas ģeometrijas prasmes',
        icon: '📐',
        rarity: 'rare',
        check: (s) => s.masteredDomains.includes('geometry'),
    },
    {
        id: 'analysis_guru',
        name: 'Analīzes Guru',
        description: 'Apgūsti visas analīzes prasmes',
        icon: '📈',
        rarity: 'rare',
        check: (s) => s.masteredDomains.includes('analysis'),
    },
    {
        id: 'stats_star',
        name: 'Statistikas Stars',
        description: 'Apgūsti statistikas prasmi',
        icon: '📊',
        rarity: 'rare',
        check: (s) => s.masteredDomains.includes('statistics'),
    },
    {
        id: 'number_theorist',
        name: 'Skaitļu Teorētiķis',
        description: 'Apgūsti skaitļu teorijas prasmi',
        icon: '🔢',
        rarity: 'rare',
        check: (s) => s.masteredDomains.includes('number_theory'),
    },
    {
        id: 'level_10',
        name: 'Līmeņu Mednieks',
        description: 'Sasniedz 10. līmeni',
        icon: '🌟',
        rarity: 'rare',
        check: (s) => s.level >= 10,
    },
    {
        id: 'coop_champion',
        name: 'Co-op Čempions',
        description: 'Uzveici 5 co-op cīņas',
        icon: '🤝',
        rarity: 'rare',
        check: (s) => s.coopWins >= 5,
    },

    // ─── Epic ─────────────────────────────────────────
    {
        id: 'streak_25',
        name: 'Neapturams',
        description: '25 pareizu atbilžu pēc kārtas',
        icon: '💎',
        rarity: 'epic',
        check: (s) => s.bestStreak >= 25,
    },
    {
        id: 'combo_king',
        name: 'Kombo Karalis',
        description: 'Aktivizē 10 komandu kombo',
        icon: '⚡',
        rarity: 'epic',
        check: (s) => s.combosTriggered >= 10,
    },
    {
        id: 'strategist',
        name: 'Stratēģists',
        description: 'Sasniedz 20. līmeni',
        icon: '🏆',
        rarity: 'epic',
        check: (s) => s.level >= 20,
    },

    // ─── Legendary ────────────────────────────────────
    {
        id: 'legend',
        name: 'Leģenda',
        description: 'Sasniedz 36. līmeni — apgūsti visas 36 stratagēmas',
        icon: '👑',
        rarity: 'legendary',
        check: (s) => s.level >= 36,
    },
    {
        id: 'completionist',
        name: 'Pilnīgs Meistars',
        description: 'Iegūsti visas pārējās nozīmītes',
        icon: '🌟',
        rarity: 'legendary',
        // totalBadges doesn't count this one itself
        check: (s) => s.totalBadges >= BADGES.length - 1,
    },
];

export const RARITY_COLORS: Record<BadgeRarity, { border: string; bg: string; text: string; glow: string }> = {
    common: {
        border: 'border-zinc-600/50',
        bg: 'bg-zinc-800/40',
        text: 'text-zinc-300',
        glow: '',
    },
    rare: {
        border: 'border-blue-500/40',
        bg: 'bg-blue-950/30',
        text: 'text-blue-300',
        glow: 'shadow-blue-500/10',
    },
    epic: {
        border: 'border-purple-500/40',
        bg: 'bg-purple-950/30',
        text: 'text-purple-300',
        glow: 'shadow-purple-500/15',
    },
    legendary: {
        border: 'border-amber-500/50',
        bg: 'bg-amber-950/30',
        text: 'text-amber-300',
        glow: 'shadow-amber-500/20',
    },
};
