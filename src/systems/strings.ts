/** Textos del juego en español de Colombia, centralizados en src/data/strings.es.json. */
import strings from '../data/strings.es.json';

type Tree = { [k: string]: string | string[] | Tree };

function lookup(key: string): string | string[] | undefined {
  let node: string | string[] | Tree | undefined = strings as Tree;
  for (const part of key.split('.')) {
    if (!node || typeof node === 'string' || Array.isArray(node)) return undefined;
    node = node[part];
  }
  return typeof node === 'string' || Array.isArray(node) ? node : undefined;
}

const fill = (s: string, vars?: Record<string, string | number>) =>
  vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : s;

/** Texto por clave, con variables {nombre}. Si falta la clave devuelve la clave, para verla en pruebas. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const v = lookup(key);
  if (v === undefined) return key;
  return fill(Array.isArray(v) ? v[0] : v, vars);
}

/** Lista de textos (por ejemplo, varias burbujas seguidas). */
export function tl(key: string, vars?: Record<string, string | number>): string[] {
  const v = lookup(key);
  if (v === undefined) return [key];
  return (Array.isArray(v) ? v : [v]).map((s) => fill(s, vars));
}

export function hasString(key: string) {
  return lookup(key) !== undefined;
}
