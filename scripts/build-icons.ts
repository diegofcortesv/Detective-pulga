/**
 * Íconos para instalar el juego en la pantalla de inicio (manifest y apple-touch-icon).
 * Se recorta el retrato feliz de Pulguita del atlas generado y se agranda sin suavizado.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const GEN = path.join(ROOT, 'public/assets/gen');
const FRAME = 'pulguita/feliz_0';
const BG = [0x1b, 0x10, 0x30];

const atlas = JSON.parse(fs.readFileSync(path.join(GEN, 'portraits.json'), 'utf8')) as {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
};
const src = PNG.sync.read(fs.readFileSync(path.join(GEN, 'portraits.png')));
const f = atlas.frames[FRAME]?.frame;
if (!f) throw new Error(`No existe el retrato ${FRAME}`);

function icon(size: number, file: string) {
  const scale = Math.floor(size / f!.w);
  const off = Math.floor((size - f!.w * scale) / 2);
  const out = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let [r, g, b] = BG;
      const sx = Math.floor((x - off) / scale);
      const sy = Math.floor((y - off) / scale);
      if (sx >= 0 && sy >= 0 && sx < f!.w && sy < f!.h) {
        const j = ((f!.y + sy) * src.width + f!.x + sx) * 4;
        const a = src.data[j + 3] / 255;
        r = Math.round(src.data[j] * a + r * (1 - a));
        g = Math.round(src.data[j + 1] * a + g * (1 - a));
        b = Math.round(src.data[j + 2] * a + b * (1 - a));
      }
      out.data[i] = r;
      out.data[i + 1] = g;
      out.data[i + 2] = b;
      out.data[i + 3] = 255;
    }
  fs.writeFileSync(path.join(GEN, file), PNG.sync.write(out));
}

icon(192, 'icon-192.png');
icon(512, 'icon-512.png');
icon(180, 'apple-touch-icon.png');
console.log('íconos listos');
