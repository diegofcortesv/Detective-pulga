/**
 * Estado del juego en memoria, respaldado por el guardado. Las escenas leen y escriben aquí; cada cambio se
 * persiste enseguida y avisa a quien escuche (HUD de cristales, inventario...).
 */
import { AdaptiveMath } from './math/adaptive';
import { type SaveData, type StorageLike, defaultSave, loadSave, writeSave } from './save';

type Listener = (s: SaveData) => void;

export class GameState {
  data: SaveData;
  readonly math: AdaptiveMath;
  private listeners = new Set<Listener>();

  constructor(private readonly storage?: StorageLike) {
    this.data = loadSave(storage);
    this.math = new AdaptiveMath(this.data.math);
  }

  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  save() {
    writeSave(this.storage, this.data);
    for (const fn of this.listeners) fn(this.data);
  }

  flag(name: string): boolean {
    return this.data.flags[name] === true;
  }

  setFlag(name: string, value = true) {
    if (this.data.flags[name] === value) return;
    this.data.flags[name] = value;
    this.save();
  }

  hasItem(id: string) {
    return this.data.inventory.includes(id);
  }

  addItem(id: string): boolean {
    if (this.hasItem(id)) return false;
    this.data.inventory.push(id);
    this.save();
    return true;
  }

  addCrystals(n: number) {
    this.data.crystals = Math.max(0, this.data.crystals + n);
    this.save();
  }

  /** Paga una recompensa una sola vez. Devuelve los cristales entregados (0 si ya se había cobrado). */
  reward(id: string, crystals: number): number {
    if (this.data.rewards.includes(id)) return 0;
    this.data.rewards.push(id);
    this.data.crystals += crystals;
    this.save();
    return crystals;
  }

  spend(n: number): boolean {
    if (this.data.crystals < n) return false;
    this.data.crystals -= n;
    this.save();
    return true;
  }

  reset() {
    const settings = this.data.settings;
    this.data = { ...defaultSave(), settings };
    (this as { math: AdaptiveMath }).math = new AdaptiveMath(this.data.math);
    this.save();
  }
}

let instance: GameState | undefined;
export function initState(storage?: StorageLike) {
  instance = new GameState(storage);
  return instance;
}
export function state(): GameState {
  if (!instance) instance = new GameState(undefined);
  return instance;
}
