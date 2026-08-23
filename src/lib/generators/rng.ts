/**
 * Seeded pseudo-random number generator (mulberry32).
 *
 * Same seed → same sequence. Used so that a diagnostic session code fully
 * determines every number a student sees (reproducible, testable).
 */

export interface Rng {
    /** Uniform float in [0, 1) */
    next(): number;
    /** Uniform integer in [min, max] inclusive */
    int(min: number, max: number): number;
    /** Random element of a non-empty array */
    pick<T>(items: readonly T[]): T;
    /** New shuffled copy (Fisher–Yates) */
    shuffle<T>(items: readonly T[]): T[];
}

export function createRng(seed: number): Rng {
    let state = seed >>> 0;

    const next = (): number => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const int = (min: number, max: number): number => {
        if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
            throw new RangeError(`Invalid int range [${min}, ${max}]`);
        }
        return min + Math.floor(next() * (max - min + 1));
    };

    const pick = <T,>(items: readonly T[]): T => {
        if (items.length === 0) throw new RangeError('pick() on empty array');
        return items[int(0, items.length - 1)];
    };

    const shuffle = <T,>(items: readonly T[]): T[] => {
        const copy = [...items];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = int(0, i);
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    };

    return { next, int, pick, shuffle };
}

/** FNV-1a 32-bit hash — turns a session code like 'TEST-7-A84F' into a seed. */
export function hashSeed(input: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}
