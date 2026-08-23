/**
 * CSV export for the class results table. Pure.
 */
import type { BlockId } from '@/lib/generators';
import type { RadarColor } from '@/lib/diagnostics/radar';

export interface StudentRow {
    userId: string;
    displayName: string;
    sessionCode: string | null;
    finishedAt: string | null;
    totalMs: number | null;
    radar: Partial<Record<BlockId, RadarColor>>;
    previousRadar?: Partial<Record<BlockId, RadarColor>> | null;
    answers: { blockId: BlockId; isCorrect: boolean; misconceptionTag: string | null }[];
}

const COLOR_LABEL: Record<RadarColor, string> = { green: 'Droši', yellow: 'Jātrenējas', red: 'Atbalsts' };

function csvCell(v: string | number | null | undefined): string {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: readonly StudentRow[], blocks: readonly BlockId[]): string {
    const header = ['Vārds', 'Kods', 'Pabeigts', 'Minūtes', ...blocks, 'Biežākā kļūda'];
    const lines = rows.map((r) => {
        const counts = new Map<string, number>();
        for (const a of r.answers) if (a.misconceptionTag) counts.set(a.misconceptionTag, (counts.get(a.misconceptionTag) ?? 0) + 1);
        const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
        return [
            r.displayName,
            r.sessionCode,
            r.finishedAt ? r.finishedAt.slice(0, 10) : '',
            r.totalMs ? Math.round(r.totalMs / 60000) : '',
            ...blocks.map((b) => (r.radar[b] ? COLOR_LABEL[r.radar[b]!] : '')),
            top,
        ].map(csvCell).join(';');
    });
    return ['﻿' + header.join(';'), ...lines].join('\n');
}
