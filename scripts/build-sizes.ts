/**
 * Anota el tamaño exacto de cada PNG generado (public/assets/gen/sizes.json). El juego lo compara con lo
 * que recibe: si un CDN entrega una imagen reescalada, la devuelve a su tamaño original antes de recortar
 * sprites por coordenadas (ver PreloadScene).
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const GEN = path.resolve(import.meta.dirname, '../public/assets/gen');
const sizes: Record<string, [number, number]> = {};

function walk(dir: string) {
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (name.endsWith('.png') && !name.startsWith('icon') && !name.startsWith('apple')) {
      const png = PNG.sync.read(fs.readFileSync(full));
      sizes[path.relative(GEN, full).split(path.sep).join('/')] = [png.width, png.height];
    }
  }
}

walk(GEN);
fs.writeFileSync(path.join(GEN, 'sizes.json'), JSON.stringify(sizes, null, 1));
console.log(`tamaños de ${Object.keys(sizes).length} imágenes`);
