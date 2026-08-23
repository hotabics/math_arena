/**
 * Block A1 (7. klase audit): operations with negative integers.
 *
 * Template G7.NEG.SUB:  -A - (-B)   with A, B ∈ [5, 25], A ≠ B
 * Correct: B - A
 */
import type { Rng } from './rng';
import { fmtInt, type Distractor, type GeneratedProblem } from './types';
import { pickDistinct } from './distractors';

export const A1_RANGE = { min: 5, max: 25 } as const;

export function negIntSub(rng: Rng): GeneratedProblem {
    const a = rng.int(A1_RANGE.min, A1_RANGE.max);
    let b = rng.int(A1_RANGE.min, A1_RANGE.max);
    if (b === a) b = b === A1_RANGE.max ? b - 1 : b + 1;

    const correct = b - a;

    const candidates: Distractor[] = [
        {
            value: String(-(a + b)),
            misconceptionTag: 'neg_double_minus',
            sophistLine: `Mīnus un mīnus — abi ir mīnusi, tātad atņemam abus: $-${a} - ${b} = ${-(a + b)}$.`,
        },
        {
            value: String(a + b),
            misconceptionTag: 'neg_two_minus_makes_plus_everywhere',
            sophistLine: `Divi mīnusi dod plusu, tāpēc viss kļūst pozitīvs: $${a} + ${b} = ${a + b}$.`,
        },
        {
            value: String(a - b),
            misconceptionTag: 'neg_sign_dropped_on_result',
            sophistLine: `$${a}$ un $${b}$ — atņemam lielāko no mazākā... tas ir $${a - b}$, zīme nav svarīga.`,
        },
        {
            value: String(-(b - a)),
            misconceptionTag: 'neg_result_sign_flipped',
            sophistLine: `Rezultāts ir $${Math.abs(b - a)}$, un, tā kā sākām ar mīnusu, tas paliek $${-(b - a)}$.`,
        },
    ];

    const distractors = pickDistinct(String(correct), candidates, (i) => ({
        value: String(correct + (i + 1) * 10),
        misconceptionTag: 'neg_arithmetic_slip',
        sophistLine: 'Es saskaitīju galvā, man sanāca šitāds skaitlis — noteikti pareizi.',
    }));

    return {
        templateCode: 'G7.NEG.SUB',
        blockId: 'A1',
        competencyCode: 'M7.NT.1',
        params: { a, b },
        statementLatex: `Aprēķini: $-${a} - ${fmtInt(-b, true)}$`,
        correctAnswer: String(correct),
        sympyCheck: `(-${a} - (-${b})) - (${correct})`,
        distractors,
    };
}
