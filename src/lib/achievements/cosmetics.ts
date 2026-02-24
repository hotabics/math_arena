/**
 * Cosmetics — unlockable chat themes, card art styles, and avatar gradients.
 *
 * Cosmetics unlock via badge count or specific badge ownership.
 */

export type CosmeticType = 'theme' | 'card_art' | 'avatar';

export interface Cosmetic {
    id: string;
    name: string;
    type: CosmeticType;
    icon: string;
    description: string;
    /** Number of badges needed to unlock, OR a specific badge ID */
    unlockRequirement: { type: 'badge_count'; count: number } | { type: 'badge'; badgeId: string } | { type: 'level'; level: number };
    /** CSS classes or variables applied when equipped */
    preview: Record<string, string>;
}

// ─── Chat Themes ──────────────────────────────────────
export const CHAT_THEMES: Cosmetic[] = [
    {
        id: 'theme_default',
        name: 'Noklusējuma',
        type: 'theme',
        icon: '🌑',
        description: 'Klasiskā tumšā tēma',
        unlockRequirement: { type: 'level', level: 1 },
        preview: { userBubble: 'bg-indigo-600/20', agentBubble: 'bg-zinc-800/50', accent: '#6366f1' },
    },
    {
        id: 'theme_indigo_night',
        name: 'Indigo Nakts',
        type: 'theme',
        icon: '🌌',
        description: 'Dziļi zili-violeta toņi',
        unlockRequirement: { type: 'level', level: 5 },
        preview: { userBubble: 'bg-indigo-700/25', agentBubble: 'bg-indigo-950/40', accent: '#818cf8' },
    },
    {
        id: 'theme_emerald_forest',
        name: 'Smaragda Mežs',
        type: 'theme',
        icon: '🌲',
        description: 'Dabīgi zaļi toņi',
        unlockRequirement: { type: 'level', level: 10 },
        preview: { userBubble: 'bg-emerald-600/20', agentBubble: 'bg-emerald-950/30', accent: '#34d399' },
    },
    {
        id: 'theme_amber_fire',
        name: 'Dzintara Uguns',
        type: 'theme',
        icon: '🔥',
        description: 'Silti oranži-zelta toņi',
        unlockRequirement: { type: 'level', level: 20 },
        preview: { userBubble: 'bg-amber-600/20', agentBubble: 'bg-amber-950/30', accent: '#f59e0b' },
    },
];

// ─── Card Art Styles ──────────────────────────────────
export const CARD_ART_STYLES: Cosmetic[] = [
    {
        id: 'card_classic',
        name: 'Klasiskais',
        type: 'card_art',
        icon: '🃏',
        description: 'Standarta karšu stils',
        unlockRequirement: { type: 'badge_count', count: 0 },
        preview: { border: 'border-zinc-700/50', bg: 'bg-zinc-800/50' },
    },
    {
        id: 'card_glowing',
        name: 'Mirdzošais',
        type: 'card_art',
        icon: '✨',
        description: 'Kartes ar mirdzuma efektu',
        unlockRequirement: { type: 'badge_count', count: 5 },
        preview: { border: 'border-indigo-500/40', bg: 'bg-indigo-900/20' },
    },
    {
        id: 'card_legendary',
        name: 'Leģendārais',
        type: 'card_art',
        icon: '🏆',
        description: 'Zelta apmales un animācijas',
        unlockRequirement: { type: 'badge_count', count: 10 },
        preview: { border: 'border-amber-500/50', bg: 'bg-amber-900/15' },
    },
];

// ─── Avatar Gradients ─────────────────────────────────
export const AVATAR_STYLES: Cosmetic[] = [
    {
        id: 'avatar_indigo',
        name: 'Indigo',
        type: 'avatar',
        icon: '💜',
        description: 'Noklusējuma indigo gradients',
        unlockRequirement: { type: 'level', level: 1 },
        preview: { gradient: 'from-indigo-600 to-purple-600' },
    },
    {
        id: 'avatar_emerald',
        name: 'Smaragds',
        type: 'avatar',
        icon: '💚',
        description: 'Zaļš gradients',
        unlockRequirement: { type: 'badge', badgeId: 'first_victory' },
        preview: { gradient: 'from-emerald-600 to-teal-600' },
    },
    {
        id: 'avatar_rose',
        name: 'Roze',
        type: 'avatar',
        icon: '🩷',
        description: 'Rozā-sarkans gradients',
        unlockRequirement: { type: 'badge', badgeId: 'streak_10' },
        preview: { gradient: 'from-rose-600 to-pink-600' },
    },
    {
        id: 'avatar_amber',
        name: 'Dzintars',
        type: 'avatar',
        icon: '🧡',
        description: 'Zelta-oranžs gradients',
        unlockRequirement: { type: 'badge', badgeId: 'level_10' },
        preview: { gradient: 'from-amber-500 to-orange-600' },
    },
    {
        id: 'avatar_legendary',
        name: 'Leģendārais',
        type: 'avatar',
        icon: '👑',
        description: 'Krāšņais zelta gradients',
        unlockRequirement: { type: 'badge', badgeId: 'legend' },
        preview: { gradient: 'from-amber-400 via-yellow-500 to-amber-600' },
    },
];

export const ALL_COSMETICS: Cosmetic[] = [...CHAT_THEMES, ...CARD_ART_STYLES, ...AVATAR_STYLES];

/**
 * Check if a cosmetic is unlocked given badge IDs and user level.
 */
export function isCosmeticUnlocked(
    cosmetic: Cosmetic,
    earnedBadgeIds: string[],
    userLevel: number
): boolean {
    const req = cosmetic.unlockRequirement;
    switch (req.type) {
        case 'badge_count':
            return earnedBadgeIds.length >= req.count;
        case 'badge':
            return earnedBadgeIds.includes(req.badgeId);
        case 'level':
            return userLevel >= req.level;
        default:
            return false;
    }
}
