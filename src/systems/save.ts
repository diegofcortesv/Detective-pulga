/**
 * Guardado en localStorage con esquema versionado y migraciones. Todo acceso va envuelto en try/catch:
 * si el almacenamiento no existe, está lleno o el JSON está dañado, el juego sigue con datos por defecto.
 */
import type { TopicState } from './math/adaptive';

export const SAVE_KEY = 'pulguita:save';
/** Clave del prototipo v0 (un solo HTML). Si existe, se importan sus cristales. */
export const LEGACY_KEY = 'pulguita-v1';
export const SAVE_VERSION = 2;

export type ScareLevel = 'suave' | 'normal';

export interface PlacedDecor {
  id: string;
  x: number;
  y: number;
}

export interface SaveData {
  v: typeof SAVE_VERSION;
  crystals: number;
  flags: Record<string, boolean>;
  inventory: string[];
  den: { owned: string[]; placed: PlacedDecor[] };
  settings: { sound: boolean; scare: ScareLevel };
  math: Record<string, TopicState>;
  /** Cristales ya cobrados por cada logro, para no pagarlos dos veces. */
  rewards: string[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function defaultSave(): SaveData {
  return {
    v: SAVE_VERSION,
    crystals: 0,
    flags: {},
    inventory: [],
    den: { owned: [], placed: [] },
    settings: { sound: true, scare: 'suave' },
    math: {},
    rewards: [],
  };
}

type AnyObj = Record<string, unknown>;

/**
 * migrations[n] convierte un guardado de la versión n a la versión n + 1.
 * v0: formato del prototipo { room, gems, items, wear, sound, calm }.
 * v1: primer esquema del juego, sin la lista de recompensas cobradas.
 */
export const MIGRATIONS: Record<number, (old: AnyObj) => AnyObj> = {
  0: (old) => ({
    v: 1,
    crystals: typeof old.gems === 'number' ? Math.max(0, Math.floor(old.gems)) : 0,
    flags: {},
    inventory: [],
    den: { owned: [], placed: [] },
    settings: { sound: old.sound !== false, scare: old.calm === false ? 'normal' : 'suave' },
    math: {},
  }),
  1: (old) => ({ ...old, v: 2, rewards: [] }),
};

export function migrate(raw: AnyObj): SaveData {
  let data: AnyObj = raw;
  let v = typeof data.v === 'number' ? data.v : 0;
  if (v > SAVE_VERSION) throw new Error(`Guardado de una versión futura (${v})`);
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`Falta la migración desde v${v}`);
    data = step(data);
    v = data.v as number;
  }
  return sanitize(data);
}

/** Corrige tipos y valores fuera de rango para que un guardado dañado no rompa el juego. */
export function sanitize(d: AnyObj): SaveData {
  const def = defaultSave();
  const str = (a: unknown): string[] => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);
  const den = (d.den ?? {}) as AnyObj;
  const settings = (d.settings ?? {}) as AnyObj;
  const flags: Record<string, boolean> = {};
  for (const [k, val] of Object.entries((d.flags ?? {}) as AnyObj)) if (typeof val === 'boolean') flags[k] = val;
  const placed = Array.isArray(den.placed)
    ? (den.placed as AnyObj[])
        .filter((p) => p && typeof p.id === 'string' && Number.isFinite(p.x) && Number.isFinite(p.y))
        .map((p) => ({ id: p.id as string, x: Math.round(p.x as number), y: Math.round(p.y as number) }))
    : [];
  return {
    v: SAVE_VERSION,
    crystals: Number.isFinite(d.crystals) ? Math.max(0, Math.floor(d.crystals as number)) : 0,
    flags,
    inventory: [...new Set(str(d.inventory))],
    den: { owned: [...new Set(str(den.owned))], placed },
    settings: {
      sound: typeof settings.sound === 'boolean' ? settings.sound : def.settings.sound,
      scare: settings.scare === 'normal' ? 'normal' : 'suave',
    },
    math: typeof d.math === 'object' && d.math !== null ? (d.math as Record<string, TopicState>) : {},
    rewards: [...new Set(str(d.rewards))],
  };
}

export function loadSave(storage: StorageLike | undefined): SaveData {
  try {
    if (!storage) return defaultSave();
    const raw = storage.getItem(SAVE_KEY);
    if (raw) return migrate(JSON.parse(raw) as AnyObj);
    const legacy = storage.getItem(LEGACY_KEY);
    if (legacy) return migrate(JSON.parse(legacy) as AnyObj);
  } catch (e) {
    console.warn('No se pudo leer el guardado; se empieza de cero.', e);
  }
  return defaultSave();
}

export function writeSave(storage: StorageLike | undefined, data: SaveData): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.warn('No se pudo guardar el progreso.', e);
    return false;
  }
}

export function safeStorage(): StorageLike | undefined {
  try {
    const s = window.localStorage;
    const probe = '__pulguita_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return undefined;
  }
}
