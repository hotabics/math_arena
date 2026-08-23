/**
 * Block B4 (8. klase audit): power rules with the same base.
 *
 * Template G8.POW.MULDIV:  x^A · x^B / x^C  →  x^(A+B−C),  A,B ∈ [2,9], C ∈ [1, A+B−1]
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { pickDistinct } from './distractors';

const pow = (e: number) => (e === 1 ? 'x' : e === 0 ? '1' : `x^{${e}}`);

export function powerRules(rng: Rng): GeneratedProblem {
    const a = rng.int(2, 9);
    const b = rng.int(2, 9);
    const c = rng.int(1, a + b - 1);
    const e = a + b - c;
    const correct = pow(e);

    const candidates: Distractor[] = [
        {
            value: pow(a * b - c),
            misconceptionTag: 'pow_multiplied_exponents',
            sophistLine: `Reizinot pakāpes, kāpinātājus reizina: $${a} \\cdot ${b} = ${a * b}$, tad atņem $${c}$.`,
        },
        {
            value: pow(a + b + c),
            misconceptionTag: 'pow_added_all_exponents',
            sophistLine: `Visi kāpinātāji saskaitās: $${a} + ${b} + ${c} = ${a + b + c}$.`,
        },
        {
            value: pow(a + b),
            misconceptionTag: 'pow_ignored_division',
            sophistLine: `Dalīšana ar $x^{${c}}$ neko nemaina — $x^{${a + b}}$.`,
        },
        {
            value: pow(Math.abs(a * b - c) === e ? a * b + c : Math.round((a + b) / c)),
            misconceptionTag: 'pow_divided_exponents',
            sophistLine: `Dalot pakāpes, kāpinātājus dala.`,
        },
    ];

    const distractors = pickDistinct(correct, candidates, (i) => ({
        value: pow(e + i + 1),
        misconceptionTag: 'arithmetic_slip',
        sophistLine: 'Saskaitot kāpinātājus, man sanāca mazliet citādi.',
    }));

    return {
        templateCode: 'G8.POW.MULDIV',
        blockId: 'B4',
        competencyCode: 'M8.A.4',
        params: { a, b, c },
        statementLatex: `Vienkāršo: $\\dfrac{x^{${a}} \\cdot x^{${b}}}{x^{${c}}}$`,
        correctAnswer: correct,
        sympyCheck: `simplify(x**${a} * x**${b} / x**${c} - x**${e})`,
        distractors,
    };
}
