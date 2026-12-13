import { describe, expect, it } from 'vitest';
import { LEGACY_KEY, SAVE_KEY, SAVE_VERSION, type StorageLike, defaultSave, loadSave, migrate, writeSave } from '../src/systems/save';

function memStorage(init: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

describe('guardado', () => {
  it('sin datos devuelve el guardado por defecto', () => {
    expect(loadSave(memStorage())).toEqual(defaultSave());
    expect(loadSave(undefined)).toEqual(defaultSave());
  });

  it('guarda y vuelve a cargar', () => {
    const s = memStorage();
    const d = defaultSave();
    d.crystals = 12;
    d.flags.vitrina = true;
    d.inventory.push('hilo');
    expect(writeSave(s, d)).toBe(true);
    expect(loadSave(s)).toEqual(d);
  });

  it('migra el prototipo v0 conservando los cristales y los ajustes', () => {
    const s = memStorage({ [LEGACY_KEY]: JSON.stringify({ room: 3, gems: 11, items: ['gafas'], sound: false, calm: false }) });
    const d = loadSave(s);
    expect(d.v).toBe(SAVE_VERSION);
    expect(d.crystals).toBe(11);
    expect(d.settings).toEqual({ sound: false, scare: 'normal' });
  });

  it('migra v1 a v2 agregando las recompensas cobradas', () => {
    const v1 = { ...defaultSave(), v: 1, crystals: 4 } as Record<string, unknown>;
    delete v1.rewards;
    expect(migrate(v1)).toMatchObject({ v: 2, crystals: 4, rewards: [] });
  });

  it('no se rompe con JSON dañado ni con tipos raros', () => {
    expect(loadSave(memStorage({ [SAVE_KEY]: '{no es json' }))).toEqual(defaultSave());
    const weird = { v: 2, crystals: -5, flags: { a: true, b: 'x' }, inventory: ['hilo', 3, 'hilo'], den: { placed: [{ id: 'p', x: 1.4, y: 'no' }] } };
    const d = loadSave(memStorage({ [SAVE_KEY]: JSON.stringify(weird) }));
    expect(d.crystals).toBe(0);
    expect(d.flags).toEqual({ a: true });
    expect(d.inventory).toEqual(['hilo']);
    expect(d.den.placed).toEqual([]);
  });

  it('rechaza guardados de versiones futuras sin romper', () => {
    expect(loadSave(memStorage({ [SAVE_KEY]: JSON.stringify({ v: 99 }) }))).toEqual(defaultSave());
  });

  it('si el almacenamiento falla al escribir, devuelve false', () => {
    const s = memStorage();
    s.setItem = () => {
      throw new Error('QuotaExceeded');
    };
    expect(writeSave(s, defaultSave())).toBe(false);
  });
});
