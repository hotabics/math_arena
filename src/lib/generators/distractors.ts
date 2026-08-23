/**
 * Pick three distractors that are distinct from each other and from the
 * correct answer. Candidates are tried in priority order; `fallback(i)`
 * fills remaining slots when candidates collide.
 */
import type { Distractor } from './types';

export type DistractorTriple = readonly [Distractor, Distractor, Distractor];

export function pickDistinct(
    correct: string,
    candidates: readonly Distractor[],
    fallback: (i: number) => Distractor
): DistractorTriple {
    const seen = new Set<string>([correct]);
    const chosen: Distractor[] = [];

    for (const c of candidates) {
        if (chosen.length === 3) break;
        if (!seen.has(c.value)) {
            seen.add(c.value);
            chosen.push(c);
        }
    }

    let i = 0;
    while (chosen.length < 3) {
        if (i > 100) throw new Error('pickDistinct: fallback could not produce distinct values');
        const f = fallback(i++);
        if (!seen.has(f.value)) {
            seen.add(f.value);
            chosen.push(f);
        }
    }

    return [chosen[0], chosen[1], chosen[2]];
}

/** Generic "arithmetic slip" fallback offset by ±(i+1)*step from a numeric correct answer. */
export function numericSlipFallback(correct: number, step = 1): (i: number) => Distractor {
    return (i) => ({
        value: String(correct + (i % 2 === 0 ? 1 : -1) * (Math.floor(i / 2) + 1) * step),
        misconceptionTag: 'arithmetic_slip',
        sophistLine: 'Es saskaitīju galvā, man sanāca šis skaitlis — noteikti pareizi.',
    });
}
