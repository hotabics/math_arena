/**
 * "Apgūsti" mode — turns a generated problem into a BossScenario so the
 * existing orchestrator (Socrates + Plato + SymPy) can run on it.
 */
import { buildDiagnostic } from '@/lib/generators/blueprint';
import { createRng, hashSeed, type GeneratedProblem } from '@/lib/generators';
import { GENERATORS, type GeneratorKey } from '@/lib/generators/registry';
import { DIAGNOSTIC_BLUEPRINT } from '@/lib/generators/blueprint';
import type { BlockId } from '@/lib/generators';
import type { BossScenario } from '@/lib/ai/scenarios';
import { BLOCKS } from '@/lib/diagnostics/blocks';
import { BLOCK_HINTS } from './hints';

export function generatorForBlock(blockId: BlockId): GeneratorKey {
    const grade = blockId.startsWith('A') ? 7 : 8;
    const item = DIAGNOSTIC_BLUEPRINT[grade].find((b) => b.blockId === blockId);
    if (!item) throw new Error(`No generator for block ${blockId}`);
    return item.generatorKey;
}

export function generateForBlock(blockId: BlockId, seed: string): GeneratedProblem {
    return GENERATORS[generatorForBlock(blockId)](createRng(hashSeed(seed)));
}

export function toLearnScenario(p: GeneratedProblem, seed: string): BossScenario {
    const meta = BLOCKS[p.blockId];
    const trap = p.distractors[0];
    return {
        id: `learn-${p.templateCode}-${seed}`,
        title: meta.name,
        description: `Apgūsti: ${meta.name}`,
        grade: p.blockId.startsWith('A') ? 7 : 8,
        topic: meta.name,
        difficulty: 1,
        problemText: p.statementLatex,
        correctAnswer: p.correctAnswer,
        sophistTrap: `${trap.value} — ${trap.sophistLine}`,
        hints: [...BLOCK_HINTS[p.blockId]],
        xpReward: 25,
        bossMaxHealth: 100,
        bossName: 'Sokrāts',
        competencyCode: p.competencyCode,
        sympyAnswer: p.sympyCheck,
    };
}

export function buildLearnScenario(blockId: BlockId, seed: string): { problem: GeneratedProblem; scenario: BossScenario } {
    const problem = generateForBlock(blockId, seed);
    return { problem, scenario: toLearnScenario(problem, seed) };
}

/** Re-export for the learn page so it can list all blocks of a grade. */
export { buildDiagnostic };
