/**
 * Diagnostic scoring — pure functions. See docs/PLAN-7-8-KLASE.md §4 (prompt).
 */
import type { BlockId } from '@/lib/generators';

export type RadarColor = 'green' | 'yellow' | 'red';

export interface DiagnosticAnswer {
    index: number;
    templateCode: string;
    blockId: BlockId;
    params: Readonly<Record<string, number>>;
    chosen: string;
    correct: string;
    isCorrect: boolean;
    /** Tag of the chosen distractor; null when correct */
    misconceptionTag: string | null;
    ms: number;
}

export type Radar = Readonly<Partial<Record<BlockId, RadarColor>>>;

export interface BlockSummary {
    blockId: BlockId;
    color: RadarColor;
    correct: number;
    total: number;
    /** Most frequent misconception in this block, if any */
    topMisconception: string | null;
}

export const GREEN_THRESHOLD = 0.8;
export const YELLOW_THRESHOLD = 0.4;

export function colorFor(correct: number, total: number): RadarColor {
    if (total === 0) return 'red';
    const ratio = correct / total;
    if (ratio >= GREEN_THRESHOLD) return 'green';
    if (ratio >= YELLOW_THRESHOLD) return 'yellow';
    return 'red';
}

export function summarizeBlocks(answers: readonly DiagnosticAnswer[]): BlockSummary[] {
    const byBlock = new Map<BlockId, DiagnosticAnswer[]>();
    for (const a of answers) {
        byBlock.set(a.blockId, [...(byBlock.get(a.blockId) ?? []), a]);
    }
    return [...byBlock.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([blockId, list]) => {
            const correct = list.filter((a) => a.isCorrect).length;
            const counts = new Map<string, number>();
            for (const a of list) {
                if (a.misconceptionTag) counts.set(a.misconceptionTag, (counts.get(a.misconceptionTag) ?? 0) + 1);
            }
            const top = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
            return { blockId, color: colorFor(correct, list.length), correct, total: list.length, topMisconception: top };
        });
}

export function buildRadar(answers: readonly DiagnosticAnswer[]): Radar {
    return Object.fromEntries(summarizeBlocks(answers).map((s) => [s.blockId, s.color]));
}

export function allMisconceptions(answers: readonly DiagnosticAnswer[]): string[] {
    return [...new Set(answers.map((a) => a.misconceptionTag).filter((t): t is string => t !== null))];
}

export function totalMs(answers: readonly DiagnosticAnswer[]): number {
    return answers.reduce((sum, a) => sum + a.ms, 0);
}

export function makeSessionCode(grade: number, rng: () => number = Math.random): string {
    const hex = Math.floor(rng() * 0xffff).toString(16).toUpperCase().padStart(4, '0');
    return `TEST-${grade}-${hex}`;
}

export function parseGradeFromCode(code: string): 7 | 8 | null {
    const m = /^TEST-(7|8)-[0-9A-F]{4}$/.exec(code);
    return m ? (Number(m[1]) as 7 | 8) : null;
}
