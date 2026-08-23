import { describe, expect, test } from 'vitest';
import { buildDiagnostic, DIAGNOSTIC_BLUEPRINT } from './blueprint';

describe('buildDiagnostic', () => {
    test('10 items, two per block, same order for everyone', () => {
        for (const grade of [7, 8] as const) {
            const t = buildDiagnostic(grade, 'TEST-7-0001');
            expect(t).toHaveLength(10);
            expect(t.map((i) => i.blockId)).toEqual(DIAGNOSTIC_BLUEPRINT[grade].map((b) => b.blockId));
        }
    });

    test('deterministic per code, different across codes', () => {
        const a = buildDiagnostic(7, 'TEST-7-A84F');
        const b = buildDiagnostic(7, 'TEST-7-A84F');
        const c = buildDiagnostic(7, 'TEST-7-B201');
        expect(a).toEqual(b);
        expect(a.map((i) => i.params)).not.toEqual(c.map((i) => i.params));
    });

    test('options contain the correct answer and are shuffled', () => {
        const t = buildDiagnostic(8, 'TEST-8-1234');
        for (const item of t) {
            expect(item.options).toHaveLength(4);
            expect(item.options).toContain(item.correctAnswer);
            expect(new Set(item.options).size).toBe(4);
        }
        const positions = t.map((i) => i.options.indexOf(i.correctAnswer));
        expect(new Set(positions).size).toBeGreaterThan(1);
    });

    test('consecutive items of a block never repeat the same numbers', () => {
        for (let s = 0; s < 300; s++) {
            const t = buildDiagnostic(7, `TEST-7-${s}`);
            for (let i = 1; i < t.length; i++) {
                if (t[i].blockId === t[i - 1].blockId) {
                    expect(t[i].params).not.toEqual(t[i - 1].params);
                }
            }
        }
    });
});
