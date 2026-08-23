/**
 * Block B5 (8. klase audit): triangle angle sum + isosceles triangle.
 *
 * Template G8.GEO.ISO.BASE: apex angle α (even, [20,140]); find a base angle = (180 − α)/2.
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { numericSlipFallback, pickDistinct } from './distractors';

export function isoscelesBaseAngle(rng: Rng): GeneratedProblem {
    const apex = rng.int(10, 70) * 2; // even, 20..140
    const correct = (180 - apex) / 2;

    const candidates: Distractor[] = [
        {
            value: String(180 - apex),
            misconceptionTag: 'tri_forgot_to_halve',
            sophistLine: `$180° - ${apex}° = ${180 - apex}°$ — tas ir pamata leņķis.`,
        },
        {
            value: String(apex),
            misconceptionTag: 'tri_base_equals_apex',
            sophistLine: `Vienādsānu trijstūrī visi leņķi vienādi — $${apex}°$.`,
        },
        {
            value: String(90 - apex / 2 + 10),
            misconceptionTag: 'tri_angle_sum_wrong',
            sophistLine: `Leņķu summa ir $200°$, tātad pamata leņķis ir $${90 - apex / 2 + 10}°$.`,
        },
        {
            value: String(Math.abs(90 - apex)),
            misconceptionTag: 'tri_assumed_right_angle',
            sophistLine: `Pie pamata ir taisns leņķis, tāpēc $90° - ${apex}°$.`,
        },
    ];

    const distractors = pickDistinct(String(correct), candidates, numericSlipFallback(correct, 5));

    return {
        templateCode: 'G8.GEO.ISO.BASE',
        blockId: 'B5',
        competencyCode: 'M8.G.1',
        params: { apex },
        statementLatex: `Vienādsānu trijstūra virsotnes leņķis ir $${apex}°$. Cik liels ir leņķis pie pamata (grādos)?`,
        correctAnswer: String(correct),
        sympyCheck: `(180 - ${apex})/2 - ${correct}`,
        distractors,
    };
}
