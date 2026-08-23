import { describe, expect, test } from 'vitest';
import { radarDelta, summarizeDelta, trendOf } from './delta';

describe('radar delta', () => {
    test('trend ordering red < yellow < green', () => {
        expect(trendOf('red', 'green')).toBe('up');
        expect(trendOf('green', 'yellow')).toBe('down');
        expect(trendOf('yellow', 'yellow')).toBe('same');
        expect(trendOf(null, 'green')).toBe('new');
    });
    test('delta + summary', () => {
        const d = radarDelta({ A1: 'red', A2: 'green', A3: 'yellow' }, { A1: 'green', A2: 'yellow', A3: 'yellow', A4: 'green' });
        expect(d.map((x) => [x.blockId, x.trend])).toEqual([['A1', 'up'], ['A2', 'down'], ['A3', 'same'], ['A4', 'new']]);
        expect(summarizeDelta(d)).toEqual({ up: 1, down: 1, same: 1 });
    });
    test('no previous → all new', () => {
        expect(radarDelta(null, { B1: 'red' })[0].trend).toBe('new');
    });
});
