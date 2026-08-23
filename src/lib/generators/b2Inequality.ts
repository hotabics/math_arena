/**
 * Block B2 (8. klase audit): linear inequality, division by a negative number.
 *
 * Template G8.INEQ.NEGDIV:  −Ax ≤ B  (or ≥)  with B = A·k, k ∈ [1,9]
 * Correct: x ≥ −k (sign flips).
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { pickDistinct } from './distractors';

type Rel = 'leq' | 'geq';
const SYM: Record<Rel, string> = { leq: '\\leq', geq: '\\geq' };
const flip = (r: Rel): Rel => (r === 'leq' ? 'geq' : 'leq');

export function ineqNegDiv(rng: Rng): GeneratedProblem {
    const a = rng.int(2, 9);
    const k = rng.int(1, 9);
    const b = a * k;
    const rel: Rel = rng.next() < 0.5 ? 'leq' : 'geq';

    const answer = (r: Rel, v: number) => `x ${SYM[r]} ${v}`;
    const correct = answer(flip(rel), -k);

    const candidates: Distractor[] = [
        {
            value: answer(rel, -k),
            misconceptionTag: 'ineq_sign_not_flipped',
            sophistLine: `Dalām abas puses ar $-${a}$: $x ${SYM[rel]} ${-k}$. Zīme paliek, kā bija.`,
        },
        {
            value: answer(flip(rel), k),
            misconceptionTag: 'ineq_lost_negative',
            sophistLine: `$${b} : ${a} = ${k}$, zīmi apgriežam — $x ${SYM[flip(rel)]} ${k}$.`,
        },
        {
            value: answer(rel, k),
            misconceptionTag: 'ineq_ignored_negative_entirely',
            sophistLine: `Mīnuss pie $x$ neko nemaina: $x ${SYM[rel]} ${k}$.`,
        },
    ];

    const distractors = pickDistinct(correct, candidates, (i) => ({
        value: answer(flip(rel), -k - i - 1),
        misconceptionTag: 'arithmetic_slip',
        sophistLine: 'Dalot galvā, man sanāca cits skaitlis.',
    }));

    return {
        templateCode: 'G8.INEQ.NEGDIV',
        blockId: 'B2',
        competencyCode: 'M8.A.2',
        params: { a, b, k, rel: rel === 'leq' ? 0 : 1 },
        statementLatex: `Atrisini nevienādību: $-${a}x ${SYM[rel]} ${b}$`,
        correctAnswer: correct,
        distractors,
    };
}
