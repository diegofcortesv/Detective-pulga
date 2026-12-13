/**
 * Genera los atlas PNG del juego a partir de los datos de arte:
 *   art/sprites/*.json    personajes del mundo (matrices de paleta)  -> public/assets/gen/chars.png
 *   art/portraits/*.json  retratos 96x96 (formas + rig de expresión)  -> public/assets/gen/portraits.png
 *   art/props/*.json      objetos, íconos y escenografía provisional  -> public/assets/gen/props.png
 * y public/assets/gen/anims.json con las animaciones. También deja láminas de revisión en art/preview/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { type KeyCanvas, type Palette, blit, fromRows, makeCanvas } from './art/canvas';
import { type MatrixSpriteDef, resolveMatrixFrames } from './art/matrix';
import { type Shape, drawShapes, silhouette } from './art/shapes';
import { EXPRESSIONS, type Rig, faceShapes } from './art/face';
import { shelfPack } from './art/pack';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/assets/gen');
const PREVIEW = path.join(ROOT, 'art/preview');

interface Frame {
  key: string;
  canvas: KeyCanvas;
  palette: Palette;
}
interface AnimOut {
  key: string;
  atlas: string;
  frames: string[];
  fps: number;
  repeat: number;
}

export interface PortraitDef {
  name: string;
  size: [number, number];
  palette: Palette;
  pre: Shape[];
  post?: Shape[];
  rig: Rig;
  silhouette?: string;
  /** Formas extra por expresión (p. ej. una mano en la barbilla en "pensativa"). */
  extra?: Partial<Record<string, Shape[]>>;
}

export interface PropDef {
  size: [number, number];
  shapes?: Shape[];
  rows?: string[];
  silhouette?: string;
  frames?: Record<string, { add: Shape[] }>;
}
interface PropFile {
  palette: Palette;
  props: Record<string, PropDef>;
}

function readJsonDir<T>(dir: string): T[] {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(full, f), 'utf8')) as T);
}

export function buildCharacters(defs: MatrixSpriteDef[]) {
  const byName = Object.fromEntries(defs.map((d) => [d.name, d]));
  const frames: Frame[] = [];
  const anims: AnimOut[] = [];
  const errors: string[] = [];
  for (const def of defs) {
    const r = resolveMatrixFrames(def, byName);
    errors.push(...r.errors);
    for (const [fname, rows] of Object.entries(r.frames)) frames.push({ key: `${def.name}/${fname}`, canvas: fromRows(rows), palette: r.palette });
    const allAnims = { ...(def.extends ? byName[def.extends]?.anims : {}), ...def.anims };
    for (const [an, a] of Object.entries(allAnims))
      anims.push({ key: `${def.name}_${an}`, atlas: 'chars', frames: a.frames.map((f) => `${def.name}/${f}`), fps: a.fps, repeat: a.repeat ?? -1 });
  }
  return { frames, anims, errors };
}

export function renderPortrait(def: PortraitDef, expr: (typeof EXPRESSIONS)[number], mouth: 0 | 1 | 2, blink: boolean): KeyCanvas {
  const [w, h] = def.size;
  const c = makeCanvas(w, h);
  drawShapes(c, def.pre, def.palette);
  drawShapes(c, faceShapes(def.rig, expr, mouth, blink), def.palette);
  drawShapes(c, def.post ?? [], def.palette);
  drawShapes(c, def.extra?.[expr] ?? [], def.palette);
  if (def.silhouette) silhouette(c, def.silhouette);
  return c;
}

export function buildPortraits(defs: PortraitDef[]) {
  const frames: Frame[] = [];
  const anims: AnimOut[] = [];
  for (const def of defs)
    for (const ex of EXPRESSIONS) {
      for (const m of [0, 1, 2] as const) frames.push({ key: `${def.name}/${ex}_${m}`, canvas: renderPortrait(def, ex, m, false), palette: def.palette });
      frames.push({ key: `${def.name}/${ex}_blink`, canvas: renderPortrait(def, ex, 0, true), palette: def.palette });
    }
  return { frames, anims };
}

export function buildProps(files: PropFile[]) {
  const frames: Frame[] = [];
  for (const file of files)
    for (const [name, p] of Object.entries(file.props)) {
      const render = (extra: Shape[]) => {
        const c = p.rows ? fromRows(p.rows) : makeCanvas(p.size[0], p.size[1]);
        if (p.rows && (c.w !== p.size[0] || c.h !== p.size[1])) throw new Error(`prop ${name}: tamaño de filas distinto a size`);
        drawShapes(c, [...(p.shapes ?? []), ...extra], file.palette);
        if (p.silhouette) silhouette(c, p.silhouette);
        return c;
      };
      frames.push({ key: `${name}`, canvas: render([]), palette: file.palette });
      for (const [fn, f] of Object.entries(p.frames ?? {})) frames.push({ key: `${name}_${fn}`, canvas: render(f.add), palette: file.palette });
    }
  return { frames };
}

function writeAtlas(name: string, frames: Frame[]) {
  const { placed, w, h } = shelfPack(frames.map((f) => ({ key: f.key, w: f.canvas.w, h: f.canvas.h })));
  if (w > 4096 || h > 4096) throw new Error(`Atlas ${name} demasiado grande: ${w}x${h}`);
  const png = new PNG({ width: w, height: h });
  png.data.fill(0);
  const byKey = new Map(frames.map((f) => [f.key, f]));
  const json: { frames: Record<string, unknown>; meta: unknown } = { frames: {}, meta: { image: `${name}.png`, size: { w, h }, scale: '1' } };
  for (const p of placed) {
    const f = byKey.get(p.key)!;
    blit(f.canvas, f.palette, png.data, w, p.x, p.y);
    json.frames[p.key] = {
      frame: { x: p.x, y: p.y, w: p.w, h: p.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: p.w, h: p.h },
      sourceSize: { w: p.w, h: p.h },
    };
  }
  fs.writeFileSync(path.join(OUT, `${name}.png`), PNG.sync.write(png));
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(json));
  return { w, h, count: placed.length };
}

/** Lámina de revisión ampliada: frames en filas, agrupados por prefijo. */
function writePreview(name: string, frames: Frame[], scale: number, perRow: number) {
  if (!frames.length) return;
  const cw = Math.max(...frames.map((f) => f.canvas.w)) + 4;
  const ch = Math.max(...frames.map((f) => f.canvas.h)) + 4;
  const cols = Math.min(perRow, frames.length);
  const rows = Math.ceil(frames.length / cols);
  const W = cols * cw * scale;
  const H = rows * ch * scale;
  const png = new PNG({ width: W, height: H });
  for (let i = 0; i < W * H; i++) {
    const y = Math.floor(i / W);
    const x = i % W;
    const cell = (Math.floor(x / scale / cw) + Math.floor(y / scale / ch)) % 2;
    const [r, g, b] = cell ? [234, 214, 247] : [222, 198, 240];
    png.data[i * 4] = r;
    png.data[i * 4 + 1] = g;
    png.data[i * 4 + 2] = b;
    png.data[i * 4 + 3] = 255;
  }
  frames.forEach((f, i) => {
    const small = new Uint8Array(f.canvas.w * f.canvas.h * 4);
    blit(f.canvas, f.palette, small, f.canvas.w, 0, 0);
    const ox = (i % cols) * cw * scale + 2 * scale;
    const oy = Math.floor(i / cols) * ch * scale + 2 * scale;
    for (let y = 0; y < f.canvas.h * scale; y++)
      for (let x = 0; x < f.canvas.w * scale; x++) {
        const s = (Math.floor(y / scale) * f.canvas.w + Math.floor(x / scale)) * 4;
        if (!small[s + 3]) continue;
        const d = ((oy + y) * W + ox + x) * 4;
        png.data[d] = small[s];
        png.data[d + 1] = small[s + 1];
        png.data[d + 2] = small[s + 2];
      }
  });
  fs.writeFileSync(path.join(PREVIEW, `${name}.png`), PNG.sync.write(png));
}

interface FontDef {
  cell: [number, number];
  glyphs: Record<string, string[]>;
  accents: Record<string, string[]>;
  composed: Record<string, [string, string]>;
  flipped: Record<string, string>;
}

/** Fuente pixel monoespaciada: celda de 6x11 (5 de glifo + 1 de espacio), tildes compuestas encima. */
export function buildFont(def: FontDef) {
  const [cw, ch] = def.cell;
  const glyphs = new Map<string, string[]>();
  const pad = (rows: string[]) => ['.....', '.....', ...rows].map((r) => r + '.');
  for (const [c, rows] of Object.entries(def.glyphs)) glyphs.set(c, pad(rows));
  for (const [c, [base, acc]] of Object.entries(def.composed)) {
    const rows = [...glyphs.get(base)!];
    const upper = base !== base.toLowerCase();
    const at = upper ? 0 : 2;
    def.accents[acc].forEach((r, i) => (rows[at + i] = r + '.'));
    glyphs.set(c, rows);
  }
  for (const [c, base] of Object.entries(def.flipped)) {
    const body = def.glyphs[base].slice(0, 7);
    const flipped = [...body].reverse().map((r) => [...r].reverse().join(''));
    glyphs.set(c, pad([...flipped, '.....', '.....']));
  }
  const chars = [...glyphs.keys()].join('');
  const perRow = 16;
  const rows = Math.ceil(chars.length / perRow);
  const png = new PNG({ width: perRow * cw, height: rows * ch });
  png.data.fill(0);
  [...glyphs.values()].forEach((g, i) => {
    const ox = (i % perRow) * cw;
    const oy = Math.floor(i / perRow) * ch;
    g.forEach((r, y) =>
      [...r].forEach((px, x) => {
        if (px !== '#') return;
        const o = ((oy + y) * png.width + ox + x) * 4;
        png.data[o] = png.data[o + 1] = png.data[o + 2] = png.data[o + 3] = 255;
      }),
    );
  });
  for (const [c, g] of glyphs) if (g.length !== ch || g.some((r) => r.length !== cw)) throw new Error(`Glifo mal formado: "${c}"`);
  return { png, meta: { chars, width: cw, height: ch, perRow } };
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(PREVIEW, { recursive: true });
  const chars = buildCharacters(readJsonDir<MatrixSpriteDef>('art/sprites'));
  if (chars.errors.length) {
    console.error(chars.errors.join('\n'));
    process.exit(1);
  }
  const portraits = buildPortraits(readJsonDir<PortraitDef>('art/portraits'));
  const props = buildProps(readJsonDir<PropFile>('art/props'));
  const report = [
    ['chars', writeAtlas('chars', chars.frames)],
    ['portraits', writeAtlas('portraits', portraits.frames)],
    ['props', writeAtlas('props', props.frames)],
  ];
  fs.writeFileSync(path.join(OUT, 'anims.json'), JSON.stringify([...chars.anims, ...portraits.anims], null, 1));
  // láminas de revisión por personaje
  const groups = new Map<string, Frame[]>();
  for (const f of [...chars.frames]) {
    const g = f.key.split('/')[0];
    groups.set(g, [...(groups.get(g) ?? []), f]);
  }
  for (const [g, fs_] of groups) writePreview(`chars-${g}`, fs_, 8, 12);
  const pgroups = new Map<string, Frame[]>();
  for (const f of portraits.frames) {
    const g = f.key.split('/')[0];
    pgroups.set(g, [...(pgroups.get(g) ?? []), f]);
  }
  for (const [g, fs_] of pgroups) writePreview(`portrait-${g}`, fs_, 3, 8);
  writePreview('props', props.frames, 4, 10);
  const font = buildFont(JSON.parse(fs.readFileSync(path.join(ROOT, 'art/font.json'), 'utf8')) as FontDef);
  fs.writeFileSync(path.join(OUT, 'font.png'), PNG.sync.write(font.png));
  fs.writeFileSync(path.join(OUT, 'font.json'), JSON.stringify(font.meta));
  console.log(`font: ${font.meta.chars.length} caracteres`);
  for (const [n, r] of report) console.log(`${n}: ${JSON.stringify(r)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
