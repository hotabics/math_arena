import { describe, expect, test } from 'vitest';
import { createRng } from './rng';
import { A1_RANGE, negIntSub } from './a1NegativeIntegers';
import { expectWellFormed, forEachSeed } from './testUtils';

describe('A1 negIntSub: -A - (-B)', () => {
    test('is well-formed and mathematically correct across seeds', () => {
        forEachSeed(negIntSub, (p) => {
            expectWellFormed(p);
            const { a, b } = p.params;
            expect(a).toBeGreaterThanOrEqual(A1_RANGE.min);
            expect(a).toBeLessThanOrEqual(A1_RANGE.max);
            expect(b).toBeGreaterThanOrEqual(A1_RANGE.min);
            expect(b).toBeLessThanOrEqual(A1_RANGE.max);
            expect(a).not.toBe(b);
            // independent computation
            expect(Number(p.correctAnswer)).toBe(-a - -b);
        });
    });

    test('the classic "-A - B" error is always offered as a distractor', () => {
        forEachSeed(negIntSub, (p) => {
            expect(p.distractors.map((d) => d.misconceptionTag)).toContain('neg_double_minus');
        });
    });

    test('is deterministic for a given seed', () => {
        expect(negIntSub(createRng(123))).toEqual(negIntSub(createRng(123)));
    });

    test('renders the second operand in parentheses', () => {
        const p = negIntSub(createRng(5));
        expect(p.statementLatex).toMatch(/-\d+ - \(-\d+\)/);
    });
});
