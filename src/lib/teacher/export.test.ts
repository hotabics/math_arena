import { describe, expect, test } from 'vitest';
import { toCsv } from './export';
import { isValidJoinCode, makeJoinCode } from './joinCode';

describe('teacher utils', () => {
    test('join code shape', () => {
        const c = makeJoinCode(() => 0.5);
        expect(c).toHaveLength(5);
        expect(isValidJoinCode(c)).toBe(true);
        expect(c).not.toMatch(/[01IO]/);
    });

    test('csv escapes and labels', () => {
        const csv = toCsv([{
            userId: 'u', displayName: 'Anna; "A"', sessionCode: 'TEST-7-AAAA', finishedAt: '2026-08-23T10:00:00Z', totalMs: 125000,
            radar: { A1: 'green', A2: 'red' },
            answers: [{ blockId: 'A2', isCorrect: false, misconceptionTag: 'frac_x' }, { blockId: 'A2', isCorrect: false, misconceptionTag: 'frac_x' }],
        }], ['A1', 'A2']);
        const lines = csv.split('\n');
        expect(lines[0]).toContain('Vārds;Kods');
        expect(lines[1]).toBe('"Anna; ""A""";TEST-7-AAAA;2026-08-23;2;Droši;Atbalsts;frac_x');
    });
});
