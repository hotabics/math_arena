/**
 * Generator contract — shared by diagnostics, "Apgūsti" mode and the Arena.
 * See docs/PLAN-7-8-KLASE.md §3.2.
 */
import type { Rng } from './rng';

export type BlockId = 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'B1' | 'B2' | 'B3' | 'B4' | 'B5';

export interface Distractor {
    /** Canonical answer string, same format as `correctAnswer` */
    value: string;
    /** Stable slug, e.g. 'neg_double_minus' — feeds student_models.misconceptions */
    misconceptionTag: string;
    /** One Latvian sentence: how a confident classmate (the Sophist) defends this error */
    sophistLine: string;
}

export interface GeneratedProblem {
    templateCode: string;
    blockId: BlockId;
    competencyCode: string;
    params: Readonly<Record<string, number>>;
    /** KaTeX-renderable statement (may contain prose + $...$) */
    statementLatex: string;
    correctAnswer: string;
    /** SymPy expression that equals 0 iff the answer is correct (optional; for Plato) */
    sympyCheck?: string;
    /** Exactly three, all distinct from each other and from `correctAnswer` */
    distractors: readonly [Distractor, Distractor, Distractor];
}

export type Generator = (rng: Rng) => GeneratedProblem;

/** Format an integer for display: negatives in parentheses when `wrapNegative`. */
export function fmtInt(n: number, wrapNegative = false): string {
    return n < 0 && wrapNegative ? `(${n})` : String(n);
}
