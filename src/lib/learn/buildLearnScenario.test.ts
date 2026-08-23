import { describe, expect, test } from 'vitest';
import { buildLearnScenario, generatorForBlock } from './buildLearnScenario';

describe('buildLearnScenario', () => {
    test('maps every block to a generator and a scenario', () => {
        for (const b of ['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5'] as const) {
            expect(generatorForBlock(b)).toBeTruthy();
            const { problem, scenario } = buildLearnScenario(b, `seed-${b}`);
            expect(scenario.problemText).toBe(problem.statementLatex);
            expect(scenario.correctAnswer).toBe(problem.correctAnswer);
            expect(scenario.hints).toHaveLength(3);
            expect(scenario.grade).toBe(b.startsWith('A') ? 7 : 8);
            expect(scenario.sophistTrap).toContain(problem.distractors[0].sophistLine);
        }
    });
    test('deterministic per seed', () => {
        expect(buildLearnScenario('B2', 'x').scenario).toEqual(buildLearnScenario('B2', 'x').scenario);
        expect(buildLearnScenario('B2', 'x').problem.params).not.toEqual(buildLearnScenario('B2', 'y').problem.params);
    });
});
