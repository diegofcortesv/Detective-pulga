/** Cifrado César con el alfabeto de 26 letras (los mensajes del juego no usan Ñ). Espacios y signos se conservan. */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const N = ALPHABET.length;

export const mod = (n: number, m = N) => ((n % m) + m) % m;

export function shiftChar(ch: string, k: number): string {
  const i = ALPHABET.indexOf(ch.toUpperCase());
  return i < 0 ? ch : ALPHABET[mod(i + k)];
}

export const encode = (text: string, key: number) => [...text.toUpperCase()].map((c) => shiftChar(c, key)).join('');
export const decode = (text: string, key: number) => encode(text, -key);

/** Letra de la rueda interior que queda bajo la letra exterior `outer` cuando la rueda está girada `shift` pasos. */
export const innerUnder = (outer: string, shift: number) => shiftChar(outer, shift);
