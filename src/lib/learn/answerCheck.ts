/**
 * Deterministic check: does the student's free-text message end with the
 * canonical answer? Used in learn mode so "solved" never depends on the LLM.
 */
import { fmtRational, rational } from '@/lib/generators/rational';

function normalise(s: string): string {
    return s
        .toLowerCase()
        .replace(/\\geq|≥|>=/g, '>=')
        .replace(/\\leq|≤|<=/g, '<=')
        .replace(/\\frac\{(-?\d+)\}\{(\d+)\}/g, '$1/$2')
        .replace(/\^\{(\d+)\}/g, '^$1')
        .replace(/\\cdot|·|×/g, '*')
        .replace(/[$\s]/g, '')
        .replace(/,/g, '.');
}

/** Canonicalise "p/q" or decimal to the generator's fraction format. */
function canonNumber(token: string): string | null {
    const frac = /^(-?\d+)\/(\d+)$/.exec(token);
    if (frac) return fmtRational(rational(Number(frac[1]), Number(frac[2])));
    if (/^-?\d+(\.\d+)?$/.test(token)) {
        const n = Number(token);
        if (Number.isInteger(n)) return String(n);
        const dec = token.split('.')[1]?.length ?? 0;
        return fmtRational(rational(Math.round(n * 10 ** dec), 10 ** dec));
    }
    return null;
}

export function isAnswerInMessage(message: string, correctAnswer: string): boolean {
    const msg = normalise(message);
    const ans = normalise(correctAnswer);
    if (msg.length === 0) return false;

    // Non-numeric answers (x>=-3, 3x-5, y=2x+1, x^5): last "=" segment or whole message must match.
    if (canonNumber(ans) === null) {
        const tail = msg.split('=').pop() ?? msg;
        return tail === ans || msg.endsWith(ans) || msg === ans.replace(/^x=/, '');
    }

    // Numeric: the LAST number-like token in the message is the student's final answer.
    const tokens = msg.match(/-?\d+(?:\.\d+)?(?:\/\d+)?/g) ?? [];
    const last = tokens[tokens.length - 1];
    return last !== undefined && canonNumber(last) === ans;
}
