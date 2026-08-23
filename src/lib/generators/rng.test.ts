import { describe, expect, test } from 'vitest';
import { createRng, hashSeed } from './rng';

describe('createRng', () => {
    test('same seed produces identical sequence', () => {
        const a = createRng(42);
        const b = createRng(42);
        const seqA = Array.from({ length: 20 }, () => a.int(-100, 100));
        const seqB = Array.from({ length: 20 }, () => b.int(-100, 100));
        expect(seqA).toEqual(seqB);
    });

    test('different seeds produce different sequences', () => {
        const a = createRng(1);
        const b = createRng(2);
        const seqA = Array.from({ length: 10 }, () => a.next());
        const seqB = Array.from({ length: 10 }, () => b.next());
        expect(seqA).not.toEqual(seqB);
    });

    test('int stays within inclusive bounds and hits both ends', () => {
        const rng = createRng(7);
        const seen = new Set<number>();
        for (let i = 0; i < 2000; i++) {
            const v = rng.int(3, 6);
            expect(v).toBeGreaterThanOrEqual(3);
            expect(v).toBeLessThanOrEqual(6);
            seen.add(v);
        }
        expect(seen).toEqual(new Set([3, 4, 5, 6]));
    });

    test('int throws on invalid range', () => {
        expect(() => createRng(1).int(5, 4)).toThrow(RangeError);
    });

    test('shuffle returns a permutation without mutating input', () => {
        const rng = createRng(99);
        const input = [1, 2, 3, 4, 5];
        const out = rng.shuffle(input);
        expect(input).toEqual([1, 2, 3, 4, 5]);
        expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
    });
});

describe('hashSeed', () => {
    test('is deterministic and differs for nearby codes', () => {
        expect(hashSeed('TEST-7-A84F')).toBe(hashSeed('TEST-7-A84F'));
        expect(hashSeed('TEST-7-A84F')).not.toBe(hashSeed('TEST-7-A84E'));
    });
});
