/**
 * Block A3 (7. klase audit): percent of a quantity in a real context.
 *
 * Template G7.PCT.DISCOUNT: price P (multiple of 20), discount p% ∈ {10,15,20,25,30,40,50}.
 * Correct: P·(1 − p/100) — always an integer for these choices.
 */
import type { Rng } from './rng';
import type { Distractor, GeneratedProblem } from './types';
import { numericSlipFallback, pickDistinct } from './distractors';

// 50 % excluded on purpose: then "discount amount" equals the final price and the distractor is ambiguous.
export const A3_DISCOUNTS = [10, 15, 20, 25, 30, 40] as const;
const ITEMS = ['džemperis', 'mugursoma', 'grāmata', 'bumba', 'austiņas', 'skrituļdēlis'] as const;

export function percentDiscount(rng: Rng): GeneratedProblem {
    const price = rng.int(2, 10) * 20;
    const pct = rng.pick(A3_DISCOUNTS);
    const item = rng.pick(ITEMS);

    const discountAmount = (price * pct) / 100;
    const correct = price - discountAmount;

    const candidates: Distractor[] = [
        {
            value: String(discountAmount),
            misconceptionTag: 'pct_discount_amount_as_final_price',
            sophistLine: `$${pct}\\%$ no $${price}$ ir $${discountAmount}$ — tā arī ir jaunā cena.`,
        },
        {
            value: String(price - pct),
            misconceptionTag: 'pct_subtracted_percent_as_euros',
            sophistLine: `Atlaide $${pct}\\%$ — atņemam $${pct}$ eiro: $${price} - ${pct} = ${price - pct}$.`,
        },
        {
            value: String(price + discountAmount),
            misconceptionTag: 'pct_added_instead_of_subtracted',
            sophistLine: `Procenti vienmēr pieliek: $${price} + ${discountAmount} = ${price + discountAmount}$.`,
        },
    ];

    const distractors = pickDistinct(String(correct), candidates, numericSlipFallback(correct, 5));

    return {
        templateCode: 'G7.PCT.DISCOUNT',
        blockId: 'A3',
        competencyCode: 'M7.NT.3',
        params: { price, pct },
        statementLatex: `Veikalā ${item} maksā $${price}$ €. Ir atlaide $${pct}\\%$. Cik maksā ${item} ar atlaidi (€)?`,
        correctAnswer: String(correct),
        sympyCheck: `${price}*(1 - Rational(${pct},100)) - ${correct}`,
        distractors,
    };
}
