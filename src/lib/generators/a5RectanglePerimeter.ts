/**
 * Block A5 (7. klase audit): rectangle — area given, find perimeter.
 *
 * Template G7.GEO.RECT.PERIM: sides a ∈ [3,12], b ∈ [2,12], b ≠ a; given S = a·b and a.
 * Correct: P = 2(a + b).
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { numericSlipFallback, pickDistinct } from './distractors';

export function rectPerimFromArea(rng: Rng): GeneratedProblem {
    const a = rng.int(3, 12);
    let b = rng.int(2, 12);
    if (b === a) b = b === 12 ? b - 1 : b + 1;
    const area = a * b;
    const correct = 2 * (a + b);

    const candidates: Distractor[] = [
        {
            value: String(a + b),
            misconceptionTag: 'perim_forgot_double',
            sophistLine: `Perimetrs ir malu summa: $${a} + ${b} = ${a + b}$.`,
        },
        {
            value: String(2 * b),
            misconceptionTag: 'perim_only_unknown_sides',
            sophistLine: `Otra mala ir $${b}$, tādas ir divas — perimetrs $${2 * b}$.`,
        },
        {
            value: String(area),
            misconceptionTag: 'perim_confused_with_area',
            sophistLine: `Laukums un perimetrs ir viens un tas pats — $${area}$.`,
        },
        {
            value: String(2 * area + 2 * a),
            misconceptionTag: 'perim_used_area_as_side',
            sophistLine: `$P = 2 \\cdot ${area} + 2 \\cdot ${a}$ — dotie skaitļi ir malas.`,
        },
    ];

    const distractors = pickDistinct(String(correct), candidates, numericSlipFallback(correct, 2));

    return {
        templateCode: 'G7.GEO.RECT.PERIM',
        blockId: 'A5',
        competencyCode: 'M7.G.1',
        params: { a, b, area },
        statementLatex: `Taisnstūra laukums ir $${area}\\,\\text{cm}^2$, viena mala ir $${a}$ cm. Aprēķini perimetru (cm).`,
        correctAnswer: String(correct),
        sympyCheck: `2*(${a} + ${area}/${a}) - ${correct}`,
        distractors,
    };
}
