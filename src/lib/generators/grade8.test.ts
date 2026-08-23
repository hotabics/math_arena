import { describe, expect, test } from 'vitest';
import { expandCollect } from './b1ExpandCollect';
import { ineqNegDiv } from './b2Inequality';
import { parallelLines } from './b3LinearFunction';
import { powerRules } from './b4Powers';
import { isoscelesBaseAngle } from './b5Triangle';
import { fmtLinear } from './rational';
import { expectWellFormed, forEachSeed } from './testUtils';

describe('B1 expandCollect', () => {
    test('expands A(Bx − C) − Dx correctly', () => {
        forEachSeed(expandCollect, (p) => {
            expectWellFormed(p);
            const { a, b, c, d } = p.params;
            expect(a * b).not.toBe(d);
            expect(p.correctAnswer).toBe(fmtLinear(a * b - d, -a * c));
            expect(p.distractors.map((x) => x.misconceptionTag)).toContain('expand_only_first_term');
        });
    });
});

describe('B2 ineqNegDiv', () => {
    test('flips the sign and divides', () => {
        forEachSeed(ineqNegDiv, (p) => {
            expectWellFormed(p);
            const { a, b, k, rel } = p.params;
            expect(b).toBe(a * k);
            const expected = rel === 0 ? `x \\geq ${-k}` : `x \\leq ${-k}`;
            expect(p.correctAnswer).toBe(expected);
            expect(p.distractors.map((x) => x.misconceptionTag)).toContain('ineq_sign_not_flipped');
        });
    });
});

describe('B3 parallelLines', () => {
    test('same slope, different intercept; never offers the given line', () => {
        forEachSeed(parallelLines, (p) => {
            expectWellFormed(p);
            const { k, b, b2 } = p.params;
            expect(k).not.toBe(0);
            expect(b2).not.toBe(b);
            expect(p.correctAnswer).toBe(`y = ${fmtLinear(k, b2)}`);
            const given = `y = ${fmtLinear(k, b)}`;
            for (const d of p.distractors) expect(d.value).not.toBe(given);
            expect(p.distractors.map((x) => x.misconceptionTag)).toContain('parallel_opposite_slope');
        });
    });
});

describe('B4 powerRules', () => {
    test('exponent = A + B − C ≥ 1', () => {
        forEachSeed(powerRules, (p) => {
            expectWellFormed(p);
            const { a, b, c } = p.params;
            const e = a + b - c;
            expect(e).toBeGreaterThanOrEqual(1);
            expect(p.correctAnswer).toBe(e === 1 ? 'x' : `x^{${e}}`);
        });
    });
});

describe('B5 isoscelesBaseAngle', () => {
    test('base angle = (180 − apex)/2, integer', () => {
        forEachSeed(isoscelesBaseAngle, (p) => {
            expectWellFormed(p);
            const { apex } = p.params;
            expect(apex % 2).toBe(0);
            expect(Number(p.correctAnswer)).toBe((180 - apex) / 2);
            expect(p.distractors.map((x) => x.misconceptionTag)).toContain('tri_forgot_to_halve');
        });
    });
});
