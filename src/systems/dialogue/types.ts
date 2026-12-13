export type Expression = 'neutral' | 'feliz' | 'pensativa' | 'asustada' | 'sospechosa';

/** Condición sobre las banderas del juego y el inventario. */
export type Cond = { flag: string } | { item: string } | { not: Cond } | { all: Cond[] } | { any: Cond[] };

export interface Line {
  /** Personaje que habla (id del retrato) o "narrador". */
  who: string;
  face?: Expression;
  text: string;
}

export interface Choice {
  label: string;
  /** Ícono de la ficha: pregunta, lupa, adios, acusar. */
  icon?: string;
  goto?: string;
  action?: string;
  arg?: string;
  if?: Cond;
}

export interface DNode {
  /** Si la condición no se cumple se salta al nodo "else". */
  if?: Cond;
  else?: string;
  say?: Line[];
  set?: Record<string, boolean>;
  give?: string[];
  reward?: { id: string; n: number };
  choices?: Choice[];
  next?: string;
  /** Acción que resuelve la escena (abrir la terminal, acusar, empezar la noche...). */
  action?: string;
  arg?: string;
}

export interface DialogueFile {
  id: string;
  /** Primer nodo según el estado: se usa el primero cuya condición se cumpla. */
  entry: { if?: Cond; node: string }[];
  nodes: Record<string, DNode>;
}

export interface DialogueContext {
  flag(name: string): boolean;
  hasItem(id: string): boolean;
}

export interface Bubble {
  who: string;
  face: Expression;
  text: string;
}
