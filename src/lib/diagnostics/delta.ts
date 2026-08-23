/**
 * Radar delta between two diagnostic runs (same grade). Pure.
 */
import type { BlockId } from '@/lib/generators';
import type { RadarColor } from './radar';

export type Trend = 'up' | 'down' | 'same' | 'new';

export interface BlockDelta {
    blockId: BlockId;
    before: RadarColor | null;
    after: RadarColor;
    trend: Trend;
}

const RANK: Record<RadarColor, number> = { red: 0, yellow: 1, green: 2 };

export function trendOf(before: RadarColor | null | undefined, after: RadarColor): Trend {
    if (!before) return 'new';
    if (RANK[after] > RANK[before]) return 'up';
    if (RANK[after] < RANK[before]) return 'down';
    return 'same';
}

export function radarDelta(
    before: Partial<Record<BlockId, RadarColor>> | null | undefined,
    after: Partial<Record<BlockId, RadarColor>>
): BlockDelta[] {
    return (Object.keys(after) as BlockId[])
        .sort()
        .map((blockId) => {
            const a = after[blockId]!;
            const b = before?.[blockId] ?? null;
            return { blockId, before: b, after: a, trend: trendOf(b, a) };
        });
}

export function summarizeDelta(deltas: readonly BlockDelta[]): { up: number; down: number; same: number } {
    return deltas.reduce(
        (acc, d) => (d.trend === 'up' ? { ...acc, up: acc.up + 1 } : d.trend === 'down' ? { ...acc, down: acc.down + 1 } : d.trend === 'same' ? { ...acc, same: acc.same + 1 } : acc),
        { up: 0, down: 0, same: 0 }
    );
}

export const TREND_ICON: Record<Trend, string> = { up: '↑', down: '↓', same: '=', new: '' };
