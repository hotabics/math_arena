/**
 * Block A4 (7. klase audit): simple linear equation Ax + B = C.
 *
 * Template G7.LINEQ.BASIC: A ∈ [2,9], x ∈ [-9,9]\{0}, B ∈ [-20,20]\{0}; C = A·x + B.
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { numericSlipFallback, pickDistinct } from './distractors';
import { fmtLinear, fmtRational, rational } from './rational';

function nonZeroInt(rng: Rng, min: number, max: number): number {
    const v = rng.int(min, max);
    return v === 0 ? (rng.next() < 0.5 ? -1 : 1) : v;
}

export function linEq(rng: Rng): GeneratedProblem {
    const a = rng.int(2, 9);
    const x = nonZeroInt(rng, -9, 9);
    const b = nonZeroInt(rng, -20, 20);
    const c = a * x + b;

    const candidates: Distractor[] = [
        {
            value: String(c - b),
            misconceptionTag: 'lineq_forgot_to_divide',
            sophistLine: `$${a}x = ${c - b}$, tātad $x = ${c - b}$. Gatavs!`,
        },
        {
            value: fmtRational(rational(c + b, a)),
            misconceptionTag: 'lineq_moved_term_without_sign_change',
            sophistLine: `Pārnesam $${b}$ uz otru pusi: $${a}x = ${c} ${b < 0 ? '-' : '+'} ${Math.abs(b)}$, tad dalām ar $${a}$.`,
        },
        {
            value: String(-x),
            misconceptionTag: 'lineq_result_sign_flipped',
            sophistLine: `Sanāk $${Math.abs(x)}$, bet ar pretējo zīmi, jo mēs pārnesām locekli.`,
        },
    ];

    const distractors = pickDistinct(String(x), candidates, numericSlipFallback(x));

    return {
        templateCode: 'G7.LINEQ.BASIC',
        blockId: 'A4',
        competencyCode: 'M7.A.1',
        params: { a, b, c, x },
        statementLatex: `Atrisini vienādojumu: $${fmtLinear(a, b)} = ${c}$`,
        correctAnswer: String(x),
        sympyCheck: `${a}*(${x}) + (${b}) - (${c})`,
        distractors,
    };
}
