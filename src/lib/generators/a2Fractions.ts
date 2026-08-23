/**
 * Block A2 (7. klase audit): adding fractions with unlike denominators.
 *
 * Template G7.FRAC.ADD:  A/B + C/D, denominators ≤ 12, B ≠ D, both addends proper.
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { pickDistinct } from './distractors';
import { addR, fmtRational, latexRational, lcm, rational } from './rational';

export const A2_MAX_DENOMINATOR = 12;

export function fracAddUnlike(rng: Rng): GeneratedProblem {
    const b = rng.int(2, A2_MAX_DENOMINATOR);
    let d = rng.int(2, A2_MAX_DENOMINATOR);
    if (d === b) d = d === A2_MAX_DENOMINATOR ? d - 1 : d + 1;
    const a = rng.int(1, b - 1);
    const c = rng.int(1, d - 1);

    const correct = addR(rational(a, b), rational(c, d));
    const correctStr = fmtRational(correct);
    const common = lcm(b, d);

    const candidates: Distractor[] = [
        {
            value: fmtRational(rational(a + c, b + d)),
            misconceptionTag: 'frac_add_numerators_and_denominators',
            sophistLine: `Saskaita augšu ar augšu un apakšu ar apakšu: $\\frac{${a}+${c}}{${b}+${d}}$. Vienkārši!`,
        },
        {
            value: fmtRational(rational(a + c, common)),
            misconceptionTag: 'frac_common_denominator_numerators_not_expanded',
            sophistLine: `Kopsaucējs ir $${common}$, tātad atbilde ir $\\frac{${a}+${c}}{${common}}$ — skaitītāji paliek kā bija.`,
        },
        {
            value: fmtRational(rational(a * c, b * d)),
            misconceptionTag: 'frac_multiplied_instead_of_added',
            sophistLine: `Ar daļām vienmēr reizina: $\\frac{${a} \\cdot ${c}}{${b} \\cdot ${d}}$.`,
        },
        {
            value: fmtRational(rational(a + c, Math.max(b, d))),
            misconceptionTag: 'frac_took_larger_denominator',
            sophistLine: `Ņemam lielāko saucēju $${Math.max(b, d)}$ un saskaitām skaitītājus.`,
        },
    ];

    const distractors = pickDistinct(correctStr, candidates, (i) => ({
        value: fmtRational(rational(correct.n + i + 1, correct.d)),
        misconceptionTag: 'arithmetic_slip',
        sophistLine: 'Es paplašināju daļas galvā un man sanāca šāds skaitītājs.',
    }));

    return {
        templateCode: 'G7.FRAC.ADD',
        blockId: 'A2',
        competencyCode: 'M7.NT.2',
        params: { a, b, c, d },
        statementLatex: `Aprēķini: $\\frac{${a}}{${b}} + \\frac{${c}}{${d}}$ (atbildi saīsini)`,
        correctAnswer: correctStr,
        sympyCheck: `Rational(${a},${b}) + Rational(${c},${d}) - Rational(${correct.n},${correct.d})`,
        distractors,
    };
}

/** Helper for UI: render any canonical "p/q" answer as LaTeX. */
export function answerToLatex(value: string): string {
    const [n, d] = value.split('/').map(Number);
    return d ? latexRational(rational(n, d)) : value;
}
