import { describe, expect, test } from 'vitest';
import { allMisconceptions, buildRadar, colorFor, makeSessionCode, parseGradeFromCode, summarizeBlocks, type DiagnosticAnswer } from './radar';

const ans = (i: number, blockId: DiagnosticAnswer['blockId'], isCorrect: boolean, tag: string | null = null): DiagnosticAnswer => ({
    index: i, templateCode: 't', blockId, params: {}, chosen: 'x', correct: 'y', isCorrect, misconceptionTag: isCorrect ? null : tag, ms: 1000,
});

describe('radar', () => {
    test('colorFor thresholds', () => {
        expect(colorFor(2, 2)).toBe('green');
        expect(colorFor(1, 2)).toBe('yellow');
        expect(colorFor(0, 2)).toBe('red');
        expect(colorFor(0, 0)).toBe('red');
    });

    test('summarizes blocks with top misconception', () => {
        const s = summarizeBlocks([
            ans(0, 'A1', false, 'neg_double_minus'),
            ans(1, 'A1', false, 'neg_double_minus'),
            ans(2, 'A2', true),
            ans(3, 'A2', false, 'frac_add_numerators_and_denominators'),
        ]);
        expect(s).toEqual([
            { blockId: 'A1', color: 'red', correct: 0, total: 2, topMisconception: 'neg_double_minus' },
            { blockId: 'A2', color: 'yellow', correct: 1, total: 2, topMisconception: 'frac_add_numerators_and_denominators' },
        ]);
        expect(buildRadar([ans(0, 'B1', true)])).toEqual({ B1: 'green' });
    });

    test('collects unique misconceptions', () => {
        expect(allMisconceptions([ans(0, 'A1', false, 'a'), ans(1, 'A1', false, 'a'), ans(2, 'A1', true)])).toEqual(['a']);
    });

    test('session code round-trips grade', () => {
        const code = makeSessionCode(7, () => 0.5);
        expect(code).toMatch(/^TEST-7-[0-9A-F]{4}$/);
        expect(parseGradeFromCode(code)).toBe(7);
        expect(parseGradeFromCode('TEST-9-0000')).toBeNull();
        expect(parseGradeFromCode('nope')).toBeNull();
    });
});
