import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { resolveMatrixFrames, type MatrixSpriteDef } from '../scripts/art/matrix';
import { drawShape, silhouette } from '../scripts/art/shapes';
import { makeCanvas, get } from '../scripts/art/canvas';
import { shelfPack } from '../scripts/art/pack';
import { buildCharacters } from '../scripts/build-sprites';

const tiny: MatrixSpriteDef = {
  name: 't',
  size: [3, 2],
  palette: { a: '#ff0000', b: '#00ff00' },
  frames: {
    base: { rows: ['ab.', '.ab'] },
    flip: { base: 'base', flipX: true },
    patched: { base: 'base', patch: { '1': 'bbb' } },
    stamped: { base: 'base', stamp: [{ x: 2, y: 0, rows: ['a'] }] },
  },
  anims: { idle: { frames: ['base', 'flip'], fps: 2 } },
};

describe('sprites de matriz', () => {
  it('deriva frames con espejo, parches y sellos', () => {
    const { frames, errors } = resolveMatrixFrames(tiny);
    expect(errors).toEqual([]);
    expect(frames.flip).toEqual(['.ba', 'ba.']);
    expect(frames.patched).toEqual(['ab.', 'bbb']);
    expect(frames.stamped).toEqual(['aba', '.ab']);
  });

  it('reporta filas de ancho incorrecto y claves sin color', () => {
    const bad: MatrixSpriteDef = { ...tiny, frames: { x: { rows: ['ab', 'zzz'] } }, anims: {} };
    const { errors } = resolveMatrixFrames(bad);
    expect(errors.some((e) => e.includes('ancho 2'))).toBe(true);
    expect(errors.some((e) => e.includes('"z"'))).toBe(true);
  });

  it('reporta animaciones con frames inexistentes', () => {
    const bad: MatrixSpriteDef = { ...tiny, anims: { a: { frames: ['nope'], fps: 1 } } };
    expect(resolveMatrixFrames(bad).errors.some((e) => e.includes('nope'))).toBe(true);
  });

  it('todos los personajes del repo son válidos', () => {
    const dir = path.resolve(__dirname, '../art/sprites');
    const defs = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as MatrixSpriteDef);
    const { errors, anims } = buildCharacters(defs);
    expect(errors).toEqual([]);
    expect(anims.map((a) => a.key)).toContain('pulguita_walk_left');
  });
});

describe('formas', () => {
  const pal = { a: '#111111', b: '#222222', c: '#333333', k: '#000000' };
  it('sombrea en tres tonos con luz arriba a la izquierda', () => {
    const c = makeCanvas(6, 6);
    drawShape(c, ['rect', 1, 1, 4, 4, 'a/b/c'], pal);
    expect(get(c, 1, 1)).toBe('c');
    expect(get(c, 4, 4)).toBe('b');
    expect(get(c, 2, 2)).toBe('a');
    expect(get(c, 0, 0)).toBe(null);
  });
  it('el contorno exterior no tapa lo que ya existe y la silueta rodea todo', () => {
    const c = makeCanvas(5, 5);
    drawShape(c, ['rect', 0, 2, 1, 1, 'b'], pal);
    drawShape(c, ['rect', 1, 1, 3, 3, 'a', { ol: 'k' }], pal);
    expect(get(c, 0, 2)).toBe('b');
    expect(get(c, 2, 0)).toBe('k');
    const s = makeCanvas(3, 3);
    drawShape(s, ['px', [[1, 1]], 'a'], pal);
    silhouette(s, 'k');
    expect(get(s, 1, 0)).toBe('k');
    expect(get(s, 0, 0)).toBe(null);
  });
  it('rechaza claves de paleta desconocidas', () => {
    expect(() => drawShape(makeCanvas(2, 2), ['rect', 0, 0, 1, 1, 'z'], pal)).toThrow(/"z"/);
  });
});

describe('empaquetado', () => {
  it('no superpone frames', () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ key: `f${i}`, w: 16 + (i % 3) * 8, h: 32 - (i % 2) * 16 }));
    const { placed, w, h } = shelfPack(items, 256);
    for (const a of placed) {
      expect(a.x + a.w).toBeLessThanOrEqual(w);
      expect(a.y + a.h).toBeLessThanOrEqual(h);
      for (const b of placed)
        if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
    }
  });
});
