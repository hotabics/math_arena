/**
 * Grade — the set of school grades the platform supports.
 *
 * Previously hard-coded as `9 | 12`; widened for the 7.–8. klase classroom
 * programme (see docs/PLAN-7-8-KLASE.md).
 */
export type Grade = 7 | 8 | 9 | 12;

export const GRADES: readonly Grade[] = [7, 8, 9, 12] as const;

export const DEFAULT_GRADE: Grade = 9;

export function isGrade(value: unknown): value is Grade {
    return typeof value === 'number' && (GRADES as readonly number[]).includes(value);
}

/** Parse a grade from a query/form string. Returns null when not a supported grade. */
export function parseGrade(raw: string | number | null | undefined): Grade | null {
    if (raw === null || raw === undefined || raw === '') return null;
    const n = typeof raw === 'number' ? raw : parseInt(raw, 10);
    return isGrade(n) ? n : null;
}
