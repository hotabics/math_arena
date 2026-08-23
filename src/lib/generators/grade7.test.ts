import { describe, expect, test } from 'vitest';
import { fracAddUnlike, A2_MAX_DENOMINATOR } from './a2Fractions';
import { percentDiscount } from './a3Percent';
import { linEq } from './a4LinearEquation';
import { rectPerimFromArea } from './a5RectanglePerimeter';
import { addR, fmtRational, rational } from './rational';
import { expectWellFormed, forEachSeed } from './testUtils';

describe('A2 fracAddUnlike', () => {
    test('correct, reduced, denominators ≤ 12 and unlike', () => {
        forEachSeed(fracAddUnlike, (p) => {
            expectWellFormed(p);
            const { a, b, c, d } = p.params;
            expect(b).not.toBe(d);
            expect(b).toBeLessThanOrEqual(A2_MAX_DENOMINATOR);
            expect(d).toBeLessThanOrEqual(A2_MAX_DENOMINATOR);
            expect(a).toBeLessThan(b);
            expect(c).toBeLessThan(d);
            expect(p.correctAnswer).toBe(fmtRational(addR(rational(a, b), rational(c, d))));
            // all answers are canonical (reduced)
            for (const v of [p.correctAnswer, ...p.distractors.map((x) => x.value)]) {
                const [n, q] = v.split('/').map(Number);
                expect(fmtRational(rational(n, q || 1))).toBe(v);
            }
        });
    });
    test('always offers the numerators+denominators error', () => {
        forEachSeed(fracAddUnlike, (p) => {
            expect(p.distractors.map((d) => d.misconceptionTag)).toContain('frac_add_numerators_and_denominators');
        });
    });
});

describe('A3 percentDiscount', () => {
    test('integer result, correct formula', () => {
        forEachSeed(percentDiscount, (p) => {
            expectWellFormed(p);
            const { price, pct } = p.params;
            expect(Number.isInteger((price * pct) / 100)).toBe(true);
            expect(Number(p.correctAnswer)).toBe(price - (price * pct) / 100);
            expect(p.distractors.map((d) => d.misconceptionTag)).toContain('pct_discount_amount_as_final_price');
        });
    });
});

describe('A4 linEq', () => {
    test('root satisfies the equation; x, b non-zero', () => {
        forEachSeed(linEq, (p) => {
            expectWellFormed(p);
            const { a, b, c, x } = p.params;
            expect(x).not.toBe(0);
            expect(b).not.toBe(0);
            expect(a * x + b).toBe(c);
            expect(Number(p.correctAnswer)).toBe(x);
            expect(p.distractors.map((d) => d.misconceptionTag)).toContain('lineq_forgot_to_divide');
        });
    });
});

describe('A5 rectPerimFromArea', () => {
    test('perimeter from area and side', () => {
        forEachSeed(rectPerimFromArea, (p) => {
            expectWellFormed(p);
            const { a, b, area } = p.params;
            expect(a * b).toBe(area);
            expect(a).not.toBe(b);
            expect(Number(p.correctAnswer)).toBe(2 * (a + area / a));
        });
    });
});
