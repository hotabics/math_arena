/**
 * Shared invariants every generator must satisfy — run over many seeds.
 */
import { expect } from 'vitest';
import { createRng } from './rng';
import type { GeneratedProblem, Generator } from './types';

export const SEED_COUNT = 1000;

export function forEachSeed(gen: Generator, fn: (p: GeneratedProblem, seed: number) => void): void {
    for (let seed = 0; seed < SEED_COUNT; seed++) {
        fn(gen(createRng(seed)), seed);
    }
}

/** Invariants common to all generators (distinctness, count, tags). */
export function expectWellFormed(p: GeneratedProblem): void {
    expect(p.distractors).toHaveLength(3);
    const all = [p.correctAnswer, ...p.distractors.map((d) => d.value)];
    expect(new Set(all).size, `answers not distinct: ${all.join(' | ')}`).toBe(4);
    for (const d of p.distractors) {
        expect(d.misconceptionTag).toMatch(/^[a-z0-9_]+$/);
        expect(d.sophistLine.length).toBeGreaterThan(10);
    }
    expect(p.statementLatex.length).toBeGreaterThan(0);
}
