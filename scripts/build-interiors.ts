/**
 * Recorta y recolorea los tiles y muebles del paquete Modern Interiors según art/interiors.json y genera
 * public/assets/gen/interiors.png + .json (atlas de Phaser). Los pisos y zócalos salen además como imágenes
 * sueltas (tiles/*.png) para usarlos con TileSprite.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { shelfPack } from './art/pack';
import { type RecolorRule, recolorPixel } from './art/recolor';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/assets/gen');

interface FrameDef {
  sheet: string;
  rect: [number, number, number, number];
  trim?: boolean;
  recolor?: RecolorRule[];
}
interface Spec {
  sheets: Record<string, string>;
  frames: Record<string, FrameDef>;
}
interface Img {
  w: number;
  h: number;
  data: Buffer;
}

export function crop(src: Img, x: number, y: number, w: number, h: number): Img {
  const data = Buffer.alloc(w * h * 4);
  for (let j = 0; j < h; j++) src.data.copy(data, j * w * 4, ((y + j) * src.w + x) * 4, ((y + j) * src.w + x + w) * 4);
  return { w, h, data };
}

export function trim(img: Img): Img {
  let x0 = img.w;
  let y0 = img.h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++)
      if (img.data[(y * img.w + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) throw new Error('Recorte vacío');
  return crop(img, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

export function recolor(img: Img, rules: RecolorRule[]) {
  for (let i = 0; i < img.data.length; i += 4) {
    if (!img.data[i + 3]) continue;
    const [r, g, b] = recolorPixel(img.data[i], img.data[i + 1], img.data[i + 2], rules);
    img.data[i] = r;
    img.data[i + 1] = g;
    img.data[i + 2] = b;
  }
}

function main() {
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'art/interiors.json'), 'utf8')) as Spec;
  const sheets: Record<string, Img> = {};
  for (const [k, p] of Object.entries(spec.sheets)) {
    const file = path.join(ROOT, p);
    if (!fs.existsSync(file)) throw new Error(`Falta el paquete: ${p}. Ver TODO-ASSETS.md`);
    const png = PNG.sync.read(fs.readFileSync(file));
    sheets[k] = { w: png.width, h: png.height, data: png.data };
  }
  const imgs = new Map<string, Img>();
  for (const [name, f] of Object.entries(spec.frames)) {
    const [tx, ty, tw, th] = f.rect;
    let img = crop(sheets[f.sheet], tx * 16, ty * 16, tw * 16, th * 16);
    if (f.trim) img = trim(img);
    if (f.recolor) recolor(img, f.recolor);
    imgs.set(name, img);
  }
  const { placed, w, h } = shelfPack([...imgs].map(([key, i]) => ({ key, w: i.w, h: i.h })));
  const png = new PNG({ width: w, height: h });
  png.data.fill(0);
  const json: { frames: Record<string, unknown>; meta: unknown } = { frames: {}, meta: { image: 'interiors.png', size: { w, h }, scale: '1' } };
  for (const p of placed) {
    const img = imgs.get(p.key)!;
    for (let j = 0; j < img.h; j++) img.data.copy(png.data, ((p.y + j) * w + p.x) * 4, j * img.w * 4, (j + 1) * img.w * 4);
    json.frames[p.key] = { frame: { x: p.x, y: p.y, w: p.w, h: p.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: p.w, h: p.h }, sourceSize: { w: p.w, h: p.h } };
  }
  fs.mkdirSync(path.join(OUT, 'tiles'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'interiors.png'), PNG.sync.write(png));
  fs.writeFileSync(path.join(OUT, 'interiors.json'), JSON.stringify(json));
  // Tiles repetibles sueltos (TileSprite necesita una textura propia para repetir sin costuras).
  for (const [name, img] of imgs) {
    if (!/^(piso|zocalo)_/.test(name)) continue;
    const t = new PNG({ width: img.w, height: img.h });
    img.data.copy(t.data);
    fs.writeFileSync(path.join(OUT, 'tiles', `${name}.png`), PNG.sync.write(t));
  }
  console.log(`interiors: ${placed.length} recortes en ${w}x${h}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
