/**
 * XP Engine — Experience points, levels, and streak multipliers.
 *
 * 36 levels mirroring the 36 Stratagems.
 * Exponential XP curve with streak bonuses and boss defeat rewards.
 */

import { createClient } from '@/lib/supabase/client';

// ─── Constants ───────────────────────────────────────────────
export const XP_PER_CORRECT = 25;
export const BOSS_DEFEAT_BONUS = 200;
export const DAILY_CHALLENGE_BONUS = 100;

/** Streak multipliers: [minStreak, multiplier] */
const STREAK_TIERS: [number, number][] = [
    [10, 3.0],
    [5, 2.0],
    [3, 1.5],
];

/** Level names — each of the 36 Stratagems */
export const LEVEL_NAMES: string[] = [
    'Mānīt imperatoru, lai šķērsotu jūru',        // 1
    'Aplenkot Veju, lai glābtu Džao',               // 2
    'Nogalināt ar aizņemtu nazi',                    // 3
    'Gaidīt atpūtušamies nogurušo ienaidnieku',     // 4
    'Laupīt uguns laikā',                            // 5
    'Trokšņot austrumos, uzbrukt rietumos',          // 6
    'Radīt kaut ko no nekā',                         // 7
    'Slepeni doties pa Čencangas taku',              // 8
    'Vērot uguni no otrā krasta',                    // 9
    'Slēpt dunci aiz smaida',                        // 10
    'Plūme mirst ķiršu vietā',                      // 11
    'Izlīdzēties ar aitu',                           // 12
    'Traucēt čūsku, sitot zāli',                    // 13
    'Aizņemties līķi, lai atgrieztu dvēseli',       // 14
    'Pievilināt tīģeri no kalna',                    // 15
    'Lai noķertu — vispirms atlaid',                 // 16
    'Mest ķieģeli, lai iegūtu nefrītu',             // 17
    'Lai noķertu bandītus — noķer vadoni',           // 18
    'Izvilkt malku zem katla',                       // 19
    'Zvejot duļķainā ūdenī',                        // 20
    'Cikāde nomet čaulu',                            // 21
    'Aizslēgt vārtus un noķert zagli',              // 22
    'Draudzēties ar tālo, uzbrukt tuvajam',         // 23
    'Aizņemties ceļu, lai uzbruktu Guo',            // 24
    'Aizstāt sijas ar sapuvušiem stabiem',           // 25
    'Norāt zīmējot akāciju',                         // 26
    'Izlikties neprātīgam, neesot trakam',           // 27
    'Pievilināt uz jumta, noņemt kāpnes',            // 28
    'Koki zied ziemā',                                // 29
    'Viesi kļūst par saimnieku',                     // 30
    'Skaistules stratēģija',                          // 31
    'Tukšā pilsētas stratēģija',                     // 32
    'Dubultagenta stratēģija',                        // 33
    'Pašievainošanās stratēģija',                     // 34
    'Ķēžu stratēģija',                               // 35
    'Bēgšana — labākā stratēģija',                   // 36
];

/**
 * XP thresholds for each level (1-indexed).
 * Level 1 = 0 XP, Level 2 = 100 XP, ... Level 36 = ~50k XP
 * Formula: threshold[n] = floor(80 * n^1.8)
 */
export function getLevelThreshold(level: number): number {
    if (level <= 1) return 0;
    return Math.floor(80 * Math.pow(level, 1.8));
}

/** All thresholds precomputed */
export const LEVEL_THRESHOLDS: number[] = Array.from({ length: 37 }, (_, i) =>
    getLevelThreshold(i)
);

/**
 * Determine what level a given XP total corresponds to.
 */
export function getLevelForXp(totalXp: number): {
    level: number;
    currentLevelXp: number;
    nextLevelXp: number;
    progressPercent: number;
    levelName: string;
} {
    let level = 1;
    for (let i = 36; i >= 1; i--) {
        if (totalXp >= LEVEL_THRESHOLDS[i]) {
            level = i;
            break;
        }
    }

    const currentLevelXp = LEVEL_THRESHOLDS[level];
    const nextLevelXp = level < 36 ? LEVEL_THRESHOLDS[level + 1] : LEVEL_THRESHOLDS[36];
    const xpInLevel = totalXp - currentLevelXp;
    const xpForLevel = nextLevelXp - currentLevelXp;
    const progressPercent = xpForLevel > 0 ? Math.min(100, Math.round((xpInLevel / xpForLevel) * 100)) : 100;

    return {
        level,
        currentLevelXp,
        nextLevelXp,
        progressPercent,
        levelName: LEVEL_NAMES[level - 1] || `Līmenis ${level}`,
    };
}

/**
 * Get streak multiplier.
 */
export function getStreakMultiplier(streak: number): number {
    for (const [minStreak, multiplier] of STREAK_TIERS) {
        if (streak >= minStreak) return multiplier;
    }
    return 1.0;
}

/**
 * Calculate XP gained from an evaluation.
 */
export function calculateXpGain(
    isCorrect: boolean,
    streak: number,
    bossDefeated: boolean,
    isDailyChallenge: boolean
): { xp: number; multiplier: number; breakdown: Record<string, number> } {
    if (!isCorrect) return { xp: 0, multiplier: 1.0, breakdown: {} };

    const multiplier = getStreakMultiplier(streak);
    const baseXp = Math.round(XP_PER_CORRECT * multiplier);
    const bossBonus = bossDefeated ? BOSS_DEFEAT_BONUS : 0;
    const dailyBonus = isDailyChallenge ? DAILY_CHALLENGE_BONUS : 0;
    const totalXp = baseXp + bossBonus + dailyBonus;

    return {
        xp: totalXp,
        multiplier,
        breakdown: {
            base: baseXp,
            ...(bossBonus > 0 ? { bossDefeat: bossBonus } : {}),
            ...(dailyBonus > 0 ? { dailyChallenge: dailyBonus } : {}),
        },
    };
}

/**
 * Award XP to a user and update their level.
 * Returns the new totals.
 */
export async function awardXp(
    userId: string,
    xpGain: number
): Promise<{ newXp: number; newLevel: number; leveledUp: boolean; levelName: string }> {
    const supabase = createClient();

    // Fetch current XP
    const { data: user } = await supabase
        .from('users')
        .select('xp, level')
        .eq('id', userId)
        .single();

    const currentXp = user?.xp ?? 0;
    const currentLevel = user?.level ?? 1;
    const newXp = currentXp + xpGain;
    const { level: newLevel, levelName } = getLevelForXp(newXp);
    const leveledUp = newLevel > currentLevel;

    // Update user
    await supabase
        .from('users')
        .update({
            xp: newXp,
            level: newLevel,
            updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

    return { newXp, newLevel, leveledUp, levelName };
}
