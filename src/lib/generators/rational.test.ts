import { describe, expect, test } from 'vitest';
import { addR, fmtLinear, fmtRational, gcd, latexRational, lcm, rational } from './rational';

describe('rational', () => {
    test('gcd / lcm', () => {
        expect(gcd(12, 18)).toBe(6);
        expect(gcd(-4, 6)).toBe(2);
        expect(lcm(4, 6)).toBe(12);
    });
    test('reduces and normalises sign', () => {
        expect(fmtRational(rational(2, 4))).toBe('1/2');
        expect(fmtRational(rational(3, -6))).toBe('-1/2');
        expect(fmtRational(rational(6, 3))).toBe('2');
        expect(fmtRational(rational(0, 5))).toBe('0');
    });
    test('adds', () => {
        expect(fmtRational(addR(rational(1, 2), rational(1, 3)))).toBe('5/6');
        expect(fmtRational(addR(rational(1, 4), rational(1, 4)))).toBe('1/2');
    });
    test('latex', () => {
        expect(latexRational(rational(-3, 4))).toBe('-\\frac{3}{4}');
        expect(latexRational(rational(5))).toBe('5');
    });
    test('fmtLinear', () => {
        expect(fmtLinear(3, -5)).toBe('3x - 5');
        expect(fmtLinear(1, 2)).toBe('x + 2');
        expect(fmtLinear(-1, 0)).toBe('-x');
        expect(fmtLinear(0, -7)).toBe('-7');
        expect(fmtLinear(0, 0)).toBe('0');
    });
});
