/** Class join codes: 5 chars, unambiguous alphabet (no 0/O, 1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeJoinCode(rng: () => number = Math.random, length = 5): string {
    return Array.from({ length }, () => ALPHABET[Math.floor(rng() * ALPHABET.length)]).join('');
}

export function isValidJoinCode(code: string): boolean {
    return /^[A-Z0-9]{4,8}$/.test(code);
}
