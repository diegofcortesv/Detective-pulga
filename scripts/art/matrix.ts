/**
 * Sprites del mundo definidos como matrices: cada fila es un string y cada carácter es una clave de paleta
 * ('.' = transparente). Los frames pueden derivarse de otro frame con operaciones simples.
 */
export interface MatrixFrameDef {
  rows?: string[];
  base?: string;
  /** Reemplaza filas completas: { "7": "...." } */
  patch?: Record<string, string>;
  /** Pega un bloque de filas en (x, y); los '.' del bloque no tapan. */
  stamp?: { x: number; y: number; rows: string[] }[];
  /** Espejo horizontal de las filas [desde, hasta] (inclusive). */
  flipRows?: [number, number];
  /** Espejo horizontal del frame completo. */
  flipX?: boolean;
  /** Desplaza horizontalmente las filas [from, to]. */
  shiftX?: { from: number; to: number; dx: number };
  /** Desplaza verticalmente todo el frame (positivo = abajo). */
  shiftY?: number;
  /** Quita una fila y agrega una vacía arriba (el cuerpo "respira" hacia abajo). */
  dropRow?: number;
  insertBlankAt?: number;
}

export interface AnimDef {
  frames: string[];
  fps: number;
  repeat?: number;
}

export interface MatrixSpriteDef {
  name: string;
  size: [number, number];
  palette: Record<string, string>;
  frames: Record<string, MatrixFrameDef>;
  anims?: Record<string, AnimDef>;
  /** Hereda frames y paleta de otro sprite (la paleta propia sobrescribe). */
  extends?: string;
}

const mirror = (r: string) => [...r].reverse().join('');

export function resolveMatrixFrames(
  def: MatrixSpriteDef,
  all: Record<string, MatrixSpriteDef> = {},
): { frames: Record<string, string[]>; palette: Record<string, string>; errors: string[] } {
  const [W, H] = def.size;
  const errors: string[] = [];
  let frameDefs = def.frames;
  let palette = def.palette;
  if (def.extends) {
    const parent = all[def.extends];
    if (!parent) errors.push(`${def.name}: extends desconocido "${def.extends}"`);
    else {
      frameDefs = { ...parent.frames, ...def.frames };
      palette = { ...parent.palette, ...def.palette };
    }
  }
  const out: Record<string, string[]> = {};
  const visiting = new Set<string>();
  const build = (name: string): string[] => {
    if (out[name]) return out[name];
    const f = frameDefs[name];
    if (!f) {
      errors.push(`${def.name}: frame desconocido "${name}"`);
      return Array.from({ length: H }, () => '.'.repeat(W));
    }
    if (visiting.has(name)) {
      errors.push(`${def.name}: ciclo en "${name}"`);
      return Array.from({ length: H }, () => '.'.repeat(W));
    }
    visiting.add(name);
    let rows: string[] = f.rows ? [...f.rows] : f.base ? [...build(f.base)] : [];
    for (const [i, r] of Object.entries(f.patch ?? {})) rows[Number(i)] = r;
    for (const s of f.stamp ?? [])
      s.rows.forEach((sr, dy) => {
        const y = s.y + dy;
        if (y < 0 || y >= rows.length) return;
        const chars = [...rows[y]];
        [...sr].forEach((ch, dx) => {
          const x = s.x + dx;
          if (ch !== '.' && x >= 0 && x < chars.length) chars[x] = ch;
        });
        rows[y] = chars.join('');
      });
    if (f.flipRows) for (let i = f.flipRows[0]; i <= f.flipRows[1]; i++) rows[i] = mirror(rows[i]);
    if (f.flipX) rows = rows.map(mirror);
    if (f.shiftX) {
      const { from, to, dx } = f.shiftX;
      for (let i = from; i <= to; i++)
        rows[i] = dx > 0 ? '.'.repeat(dx) + rows[i].slice(0, W - dx) : rows[i].slice(-dx) + '.'.repeat(-dx);
    }
    if (f.shiftY) {
      const blank = '.'.repeat(W);
      if (f.shiftY > 0) rows = [...Array(f.shiftY).fill(blank), ...rows.slice(0, H - f.shiftY)];
      else rows = [...rows.slice(-f.shiftY), ...Array(-f.shiftY).fill(blank)];
    }
    if (f.dropRow !== undefined) rows.splice(f.dropRow, 1);
    if (f.insertBlankAt !== undefined) rows.splice(f.insertBlankAt, 0, '.'.repeat(W));
    rows.forEach((r, i) => {
      if (r === undefined) errors.push(`${def.name}/${name}: falta la fila ${i}`);
      else if (r.length !== W) errors.push(`${def.name}/${name} fila ${i}: ancho ${r.length}, se esperaba ${W}: "${r}"`);
      else for (const ch of r) if (ch !== '.' && !palette[ch]) errors.push(`${def.name}/${name} fila ${i}: clave "${ch}" sin color`);
    });
    if (rows.length !== H) errors.push(`${def.name}/${name}: alto ${rows.length}, se esperaba ${H}`);
    visiting.delete(name);
    return (out[name] = rows);
  };
  Object.keys(frameDefs).forEach(build);
  for (const [an, a] of Object.entries(def.anims ?? {}))
    for (const fr of a.frames) if (!out[fr]) errors.push(`${def.name}: la animación "${an}" usa el frame desconocido "${fr}"`);
  return { frames: out, palette, errors };
}
