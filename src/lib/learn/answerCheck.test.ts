import { describe, expect, test } from 'vitest';
import { isAnswerInMessage } from './answerCheck';

describe('isAnswerInMessage', () => {
    test('numeric: last number wins', () => {
        expect(isAnswerInMessage('-25 - (-24) = -25 + 24 = -1', '-1')).toBe(true);
        expect(isAnswerInMessage('atbilde ir -1', '-1')).toBe(true);
        expect(isAnswerInMessage('-25 + 24 = 1', '-1')).toBe(false);
        expect(isAnswerInMessage('es nezinu', '-1')).toBe(false);
    });
    test('fractions and decimals canonicalise', () => {
        expect(isAnswerInMessage('sanāk 10/12 = 5/6', '5/6')).toBe(true);
        expect(isAnswerInMessage('10/12', '5/6')).toBe(true);
        expect(isAnswerInMessage('0.5', '1/2')).toBe(true);
        expect(isAnswerInMessage('\\frac{5}{6}', '5/6')).toBe(true);
    });
    test('inequalities and expressions', () => {
        expect(isAnswerInMessage('x ≥ -3', 'x \\geq -3')).toBe(true);
        expect(isAnswerInMessage('x>=-3', 'x \\geq -3')).toBe(true);
        expect(isAnswerInMessage('x <= -3', 'x \\geq -3')).toBe(false);
        expect(isAnswerInMessage('3(2x-1)-4x = 6x - 3 - 4x = 2x - 3', '2x - 3')).toBe(true);
        expect(isAnswerInMessage('x^5', 'x^{5}')).toBe(true);
        expect(isAnswerInMessage('y = 2x + 7', 'y = 2x + 7')).toBe(true);
    });
});
