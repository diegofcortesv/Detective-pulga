import { describe, expect, it } from 'vitest';
import { ALPHABET, decode, encode, innerUnder, mod } from '../src/systems/cipher';

describe('cifrado César', () => {
  it('desplaza y da la vuelta al alfabeto', () => {
    expect(encode('HOLA', 3)).toBe('KROD');
    expect(encode('XYZ', 3)).toBe('ABC');
  });
  it('conserva espacios y signos', () => {
    expect(encode('HOLA DETECTIVE!', 3)).toBe('KROD GHWHFWLYH!');
  });
  it('decode invierte encode para toda clave', () => {
    for (let k = -30; k <= 30; k++) expect(decode(encode('TE ESPERO ESTA NOCHE', k), k)).toBe('TE ESPERO ESTA NOCHE');
  });
  it('mod siempre es positivo', () => {
    expect(mod(-1)).toBe(25);
    expect(mod(52)).toBe(0);
  });
  it('la rueda alineada con la clave muestra el cifrado bajo cada letra', () => {
    for (const c of ALPHABET) expect(innerUnder(c, 5)).toBe(encode(c, 5));
  });
});
