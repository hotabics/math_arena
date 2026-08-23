/**
 * Block metadata for the UI and for mapping radar → competency codes.
 */
import type { BlockId } from '@/lib/generators';

export interface BlockMeta {
    name: string;
    competencyCode: string;
    icon: string;
}

export const BLOCKS: Readonly<Record<BlockId, BlockMeta>> = {
    A1: { name: 'Negatīvie skaitļi', competencyCode: 'M7.NT.1', icon: '➖' },
    A2: { name: 'Parastās daļas', competencyCode: 'M7.NT.2', icon: '🍕' },
    A3: { name: 'Procenti', competencyCode: 'M7.NT.3', icon: '🏷️' },
    A4: { name: 'Lineārs vienādojums', competencyCode: 'M7.A.1', icon: '⚖️' },
    A5: { name: 'Laukums un perimetrs', competencyCode: 'M7.G.1', icon: '📐' },
    B1: { name: 'Iekavu atvēršana', competencyCode: 'M8.A.1', icon: '🧩' },
    B2: { name: 'Nevienādības', competencyCode: 'M8.A.2', icon: '↔️' },
    B3: { name: 'Lineārā funkcija', competencyCode: 'M8.A.3', icon: '📈' },
    B4: { name: 'Pakāpes', competencyCode: 'M8.A.4', icon: '🔢' },
    B5: { name: 'Trijstūra leņķi', competencyCode: 'M8.G.1', icon: '🔺' },
};

export const BLOCK_COMPETENCY: Readonly<Record<BlockId, string>> = Object.fromEntries(
    Object.entries(BLOCKS).map(([k, v]) => [k, v.competencyCode])
) as Record<BlockId, string>;
