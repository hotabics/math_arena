/**
 * Block B3 (8. klase audit): linear function — recognise a parallel line by k.
 *
 * Template G8.FUNC.PARALLEL: given y = kx + b, choose the parallel line.
 * k ∈ [-5,5]\{0}, b ∈ [-9,9]; answer has same k, different b.
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { pickDistinct } from './distractors';
import { fmtLinear } from './rational';

const line = (k: number, b: number) => `y = ${fmtLinear(k, b)}`;

export function parallelLines(rng: Rng): GeneratedProblem {
    let k = rng.int(-5, 5);
    if (k === 0) k = rng.next() < 0.5 ? -2 : 2;
    const b = rng.int(-9, 9);
    let b2 = rng.int(-9, 9);
    if (b2 === b) b2 = b === 9 ? b - 3 : b + 3;
    let kOther = rng.int(-5, 5);
    if (kOther === 0 || kOther === k || kOther === -k) kOther = k > 0 ? k + 1 : k - 1;

    const correct = line(k, b2);

    const candidates: Distractor[] = [
        {
            value: line(-k, b),
            misconceptionTag: 'parallel_opposite_slope',
            sophistLine: `Paralēla — tā, kurai $k$ ir ar pretēju zīmi: $${line(-k, b)}$.`,
        },
        {
            value: line(kOther, b),
            misconceptionTag: 'parallel_same_intercept',
            sophistLine: `Svarīgs ir $b$: abām ir $b = ${b}$, tātad tās ir paralēlas.`,
        },
        {
            value: line(-k, b2),
            misconceptionTag: 'parallel_opposite_slope_other_intercept',
            sophistLine: `Abi koeficienti citādi, tāpēc taisnes noteikti nekrustojas.`,
        },
    ];

    const distractors = pickDistinct(correct, candidates, (i) => ({
        value: line(kOther + i + 1, b2),
        misconceptionTag: 'parallel_random_slope',
        sophistLine: 'Šī izskatās līdzīga, tātad paralēla.',
    }));

    return {
        templateCode: 'G8.FUNC.PARALLEL',
        blockId: 'B3',
        competencyCode: 'M8.A.3',
        params: { k, b, b2 },
        statementLatex: `Dota funkcija $${line(k, b)}$. Kura taisne ir tai paralēla?`,
        correctAnswer: correct,
        distractors,
    };
}
