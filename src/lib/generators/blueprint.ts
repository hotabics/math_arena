/**
 * Diagnostic blueprint — the fixed, ordered list of generators per grade.
 *
 * Every student of a grade gets the same skills in the same order; only the
 * numbers differ (driven by the session seed). Two items per block.
 */
import { GENERATORS, type GeneratorKey } from './registry';
import { createRng, hashSeed } from './rng';
import type { BlockId, GeneratedProblem } from './types';

export interface BlueprintItem {
    blockId: BlockId;
    generatorKey: GeneratorKey;
}

const twice = (blockId: BlockId, generatorKey: GeneratorKey): BlueprintItem[] => [
    { blockId, generatorKey },
    { blockId, generatorKey },
];

export const DIAGNOSTIC_BLUEPRINT: Readonly<Record<7 | 8, readonly BlueprintItem[]>> = {
    7: [
        ...twice('A1', 'negIntSub'),
        ...twice('A2', 'fracAddUnlike'),
        ...twice('A3', 'percentDiscount'),
        ...twice('A4', 'linEq'),
        ...twice('A5', 'rectPerimFromArea'),
    ],
    8: [
        ...twice('B1', 'expandCollect'),
        ...twice('B2', 'ineqNegDiv'),
        ...twice('B3', 'parallelLines'),
        ...twice('B4', 'powerRules'),
        ...twice('B5', 'isoscelesBaseAngle'),
    ],
};

export interface DiagnosticItem extends GeneratedProblem {
    index: number;
    /** Answer options in display order (correct + 3 distractors, shuffled by seed) */
    options: readonly string[];
}

/**
 * Build the full test for a session code. Pure: same code → same test.
 * Retries a generator when two consecutive items of the same block would
 * collide on parameters (so a student never sees the same numbers twice).
 */
export function buildDiagnostic(grade: 7 | 8, sessionCode: string): DiagnosticItem[] {
    const rng = createRng(hashSeed(sessionCode));
    const items: DiagnosticItem[] = [];

    for (const [index, item] of DIAGNOSTIC_BLUEPRINT[grade].entries()) {
        const gen = GENERATORS[item.generatorKey];
        let problem = gen(rng);
        const prev = items[index - 1];
        let guard = 0;
        while (prev && prev.templateCode === problem.templateCode && sameParams(prev.params, problem.params) && guard++ < 10) {
            problem = gen(rng);
        }
        const options = rng.shuffle([problem.correctAnswer, ...problem.distractors.map((d) => d.value)]);
        items.push({ ...problem, index, options });
    }
    return items;
}

function sameParams(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
}
