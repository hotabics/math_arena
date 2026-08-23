/**
 * Minimal exact rational arithmetic for answer canonicalisation.
 * Canonical string: reduced, denominator positive, "p/q" or "p" when q = 1.
 */

export interface Rational { readonly n: number; readonly d: number }

export function gcd(a: number, b: number): number {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) [x, y] = [y, x % y];
    return x;
}

export function lcm(a: number, b: number): number {
    return Math.abs(a * b) / gcd(a, b);
}

export function rational(n: number, d = 1): Rational {
    if (d === 0) throw new RangeError('zero denominator');
    const sign = d < 0 ? -1 : 1;
    const g = gcd(n, d) || 1;
    return { n: (sign * n) / g, d: (sign * d) / g };
}

export function addR(a: Rational, b: Rational): Rational {
    return rational(a.n * b.d + b.n * a.d, a.d * b.d);
}

export function fmtRational(r: Rational): string {
    return r.d === 1 ? String(r.n) : `${r.n}/${r.d}`;
}

/** LaTeX form: \frac{p}{q} with the sign in front. */
export function latexRational(r: Rational): string {
    if (r.d === 1) return String(r.n);
    const sign = r.n < 0 ? '-' : '';
    return `${sign}\\frac{${Math.abs(r.n)}}{${r.d}}`;
}

/** "kx + c" with conventional simplifications (1x → x, + -3 → - 3, 0 terms dropped). */
export function fmtLinear(k: number, c: number, variable = 'x'): string {
    const kPart =
        k === 0 ? '' : k === 1 ? variable : k === -1 ? `-${variable}` : `${k}${variable}`;
    if (c === 0) return kPart || '0';
    if (kPart === '') return String(c);
    return `${kPart} ${c < 0 ? '-' : '+'} ${Math.abs(c)}`;
}
