/**
 * Generator registry — `generator_key` in problem_templates maps here.
 */
import { negIntSub } from './a1NegativeIntegers';
import { fracAddUnlike } from './a2Fractions';
import { percentDiscount } from './a3Percent';
import { linEq } from './a4LinearEquation';
import { rectPerimFromArea } from './a5RectanglePerimeter';
import { expandCollect } from './b1ExpandCollect';
import { ineqNegDiv } from './b2Inequality';
import { parallelLines } from './b3LinearFunction';
import { powerRules } from './b4Powers';
import { isoscelesBaseAngle } from './b5Triangle';
import type { Generator } from './types';

export const GENERATORS = {
    negIntSub,
    fracAddUnlike,
    percentDiscount,
    linEq,
    rectPerimFromArea,
    expandCollect,
    ineqNegDiv,
    parallelLines,
    powerRules,
    isoscelesBaseAngle,
} as const satisfies Record<string, Generator>;

export type GeneratorKey = keyof typeof GENERATORS;

export function getGenerator(key: string): Generator | null {
    return (GENERATORS as Record<string, Generator>)[key] ?? null;
}

