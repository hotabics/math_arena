/**
 * Block B1 (8. klase audit): expand brackets and collect like terms.
 *
 * Template G8.ALG.EXPAND:  A(Bx − C) − Dx  →  (AB − D)x − AC
 * A, B ∈ [2,6]; C, D ∈ [1,9]; AB ≠ D.
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { pickDistinct } from './distractors';
import { fmtLinear } from './rational';

export function expandCollect(rng: Rng): GeneratedProblem {
    const a = rng.int(2, 6);
    const b = rng.int(2, 6);
    const c = rng.int(1, 9);
    let d = rng.int(1, 9);
    if (d === a * b) d = d === 9 ? d - 1 : d + 1;

    const k = a * b - d;
    const free = -a * c;
    const correct = fmtLinear(k, free);

    const candidates: Distractor[] = [
        {
            value: fmtLinear(k, -c),
            misconceptionTag: 'expand_only_first_term',
            sophistLine: `Reizinām $${a}$ tikai ar $${b}x$, mīnus $${c}$ paliek kā bija.`,
        },
        {
            value: fmtLinear(k, a * c),
            misconceptionTag: 'expand_sign_error',
            sophistLine: `$${a} \\cdot (-${c})$ — mīnuss pazūd, sanāk $+${a * c}$.`,
        },
        {
            value: fmtLinear(a * b, free - d),
            misconceptionTag: 'collect_unlike_terms',
            sophistLine: `$-${d}x$ vienkārši pieliekam pie brīvā locekļa: $${free} - ${d}$.`,
        },
        {
            value: fmtLinear(a * b + d, free),
            misconceptionTag: 'collect_sign_error',
            sophistLine: `$${a * b}x$ un $${d}x$ saskaitām: $${a * b + d}x$.`,
        },
    ];

    const distractors = pickDistinct(correct, candidates, (i) => ({
        value: fmtLinear(k + i + 1, free),
        misconceptionTag: 'arithmetic_slip',
        sophistLine: 'Reizinot galvā, man koeficients sanāca mazliet citāds.',
    }));

    return {
        templateCode: 'G8.ALG.EXPAND',
        blockId: 'B1',
        competencyCode: 'M8.A.1',
        params: { a, b, c, d },
        statementLatex: `Vienkāršo: $${a}(${fmtLinear(b, -c)}) - ${d}x$`,
        correctAnswer: correct,
        sympyCheck: `expand(${a}*(${b}*x - ${c}) - ${d}*x - ((${k})*x + (${free})))`,
        distractors,
    };
}
