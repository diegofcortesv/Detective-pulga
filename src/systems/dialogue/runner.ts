import type { Bubble, Choice, Cond, DNode, DialogueContext, DialogueFile } from './types';

export const MAX_WORDS = 12;

export function evalCond(c: Cond | undefined, ctx: DialogueContext): boolean {
  if (!c) return true;
  if ('flag' in c) return ctx.flag(c.flag);
  if ('item' in c) return ctx.hasItem(c.item);
  if ('not' in c) return !evalCond(c.not, ctx);
  if ('all' in c) return c.all.every((x) => evalCond(x, ctx));
  if ('any' in c) return c.any.some((x) => evalCond(x, ctx));
  return false;
}

/**
 * Parte un texto en burbujas de máximo `max` palabras: primero por frases y, si una frase es larga,
 * en trozos parejos (mejor 7 + 7 que 12 + 2).
 */
export function splitText(text: string, max = MAX_WORDS): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?…])\s+(?=[¡¿A-ZÁÉÍÓÚÑ0-9"«])/u)
    .filter(Boolean);
  const out: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    if (cur.length) out.push(cur.join(' '));
    cur = [];
  };
  for (const s of sentences) {
    const words = s.split(' ');
    if (words.length > max) {
      flush();
      const parts = Math.ceil(words.length / max);
      const size = Math.ceil(words.length / parts);
      for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '));
    } else if (cur.length + words.length > max) {
      flush();
      cur = words;
    } else cur.push(...words);
  }
  flush();
  return out;
}

export interface NodeView {
  id: string;
  bubbles: Bubble[];
  choices: Choice[];
  node: DNode;
}

export class DialogueRunner {
  constructor(
    readonly file: DialogueFile,
    private readonly ctx: DialogueContext,
  ) {}

  entryNode(): string | null {
    for (const e of this.file.entry) if (evalCond(e.if, this.ctx)) return e.node;
    return null;
  }

  start(): NodeView | null {
    const id = this.entryNode();
    return id ? this.open(id) : null;
  }

  /** Abre un nodo resolviendo sus condiciones (if / else). */
  open(id: string, depth = 0): NodeView | null {
    const node = this.file.nodes[id];
    if (!node) throw new Error(`Diálogo ${this.file.id}: nodo desconocido "${id}"`);
    if (depth > 20) throw new Error(`Diálogo ${this.file.id}: demasiados saltos desde "${id}"`);
    if (!evalCond(node.if, this.ctx)) return node.else ? this.open(node.else, depth + 1) : null;
    const bubbles: Bubble[] = [];
    for (const l of node.say ?? []) for (const text of splitText(l.text)) bubbles.push({ who: l.who, face: l.face ?? 'neutral', text });
    const choices = (node.choices ?? []).filter((c) => evalCond(c.if, this.ctx));
    return { id, bubbles, choices, node };
  }
}

/** Revisa que un archivo de diálogo sea coherente: nodos referenciados que existan y textos cortos. */
export function validateDialogue(file: DialogueFile, knownActions: string[] = []): string[] {
  const errs: string[] = [];
  const has = (id?: string) => !id || id in file.nodes;
  for (const e of file.entry) if (!has(e.node)) errs.push(`${file.id}: entry apunta a "${e.node}"`);
  for (const [id, n] of Object.entries(file.nodes)) {
    if (!has(n.next)) errs.push(`${file.id}/${id}: next "${n.next}" no existe`);
    if (!has(n.else)) errs.push(`${file.id}/${id}: else "${n.else}" no existe`);
    if (n.action && knownActions.length && !knownActions.includes(n.action)) errs.push(`${file.id}/${id}: acción desconocida "${n.action}"`);
    for (const c of n.choices ?? []) {
      if (!has(c.goto)) errs.push(`${file.id}/${id}: opción "${c.label}" va a "${c.goto}"`);
      if (!c.goto && !c.action) errs.push(`${file.id}/${id}: opción "${c.label}" no hace nada`);
      if (c.label.split(' ').length > 5) errs.push(`${file.id}/${id}: opción demasiado larga "${c.label}"`);
    }
    for (const l of n.say ?? []) for (const b of splitText(l.text)) if (b.split(' ').length > MAX_WORDS) errs.push(`${file.id}/${id}: burbuja larga`);
  }
  return errs;
}
