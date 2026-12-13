import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { DialogueRunner, evalCond, splitText, validateDialogue, MAX_WORDS } from '../src/systems/dialogue/runner';
import type { DialogueContext, DialogueFile } from '../src/systems/dialogue/types';
import { currentGoal, HintClock, HINT_DELAYS_MS } from '../src/systems/hints';
import { judge, allWitnessesHeard } from '../src/systems/case';
import { findPath, Grid, nearestFree } from '../src/systems/pathfinding';

const ctxOf = (flags: string[] = [], items: string[] = []): DialogueContext => ({
  flag: (f) => flags.includes(f),
  hasItem: (i) => items.includes(i),
});

const ACTIONS = ['acusar', 'terminal', 'noche', 'tablero', 'laboratorio', 'pociones', 'salir_lab', 'punteria'];
const dir = path.resolve(__dirname, '../src/data/dialogue');
const files = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as DialogueFile);

describe('burbujas', () => {
  it('nunca pasan de 12 palabras', () => {
    const long = 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince';
    const parts = splitText(long);
    expect(parts.every((p) => p.split(' ').length <= MAX_WORDS)).toBe(true);
    expect(parts.join(' ')).toBe(long);
    expect(parts.length).toBe(2);
  });
  it('agrupa frases cortas y separa por frases', () => {
    expect(splitText('Hola. ¿Cómo estás?')).toEqual(['Hola. ¿Cómo estás?']);
    expect(splitText('Esta es una frase de siete palabras. ¡Y esta otra tiene también siete palabras!')).toHaveLength(2);
  });
});

describe('condiciones', () => {
  it('evalúa banderas, ítems y combinaciones', () => {
    const ctx = ctxOf(['a'], ['reloj']);
    expect(evalCond({ flag: 'a' }, ctx)).toBe(true);
    expect(evalCond({ not: { flag: 'a' } }, ctx)).toBe(false);
    expect(evalCond({ all: [{ flag: 'a' }, { item: 'reloj' }] }, ctx)).toBe(true);
    expect(evalCond({ any: [{ flag: 'b' }, { item: 'hilo' }] }, ctx)).toBe(false);
    expect(evalCond(undefined, ctx)).toBe(true);
  });
});

describe('archivos de diálogo', () => {
  it('son coherentes', () => {
    for (const f of files) expect(validateDialogue(f, ACTIONS)).toEqual([]);
  });

  it('la opción de acusar solo aparece tras hablar con los tres testigos', () => {
    const bruno = files.find((f) => f.id === 'bruno')!;
    const menu = (flags: string[]) => new DialogueRunner(bruno, ctxOf(flags)).open('menu')!.choices.map((c) => c.action);
    expect(menu(['hablo_bruno', 'hablo_nora'])).not.toContain('acusar');
    expect(menu(['hablo_bruno', 'hablo_nora', 'hablo_teo'])).toContain('acusar');
    expect(menu(['hablo_bruno', 'hablo_nora', 'hablo_teo', 'bruno_confeso'])).not.toContain('acusar');
  });

  it('los objetos cambian de texto la segunda vez', () => {
    const obj = files.find((f) => f.id === 'objetos')!;
    expect(new DialogueRunner(obj, ctxOf()).open('vitrina')!.id).toBe('vitrina');
    expect(new DialogueRunner(obj, ctxOf(['vitrina_vista'])).open('vitrina')!.id).toBe('vitrina_otra');
    expect(new DialogueRunner(obj, ctxOf([], ['postit'])).open('pc')!.node.action).toBe('terminal');
    expect(new DialogueRunner(obj, ctxOf()).open('pc')!.id).toBe('pc_sin');
  });

  it('el laboratorio va antes de la noche', () => {
    const obj = files.find((f) => f.id === 'objetos')!;
    const caso = ['terminal_resuelta', 'bruno_confeso', 'piano_visto'];
    expect(new DialogueRunner(obj, ctxOf(['piano_visto'])).open('piano')!.id).toBe('piano_otra');
    expect(new DialogueRunner(obj, ctxOf(caso)).open('piano')!.node.action).toBe('laboratorio');
    expect(new DialogueRunner(obj, ctxOf(caso)).open('puerta_b')!.id).toBe('puerta_no');
    expect(new DialogueRunner(obj, ctxOf([...caso, 'laboratorio_resuelto'])).open('piano')!.id).toBe('piano_otra');
    expect(new DialogueRunner(obj, ctxOf([...caso, 'laboratorio_resuelto'])).open('puerta_b')!.node.action).toBe('noche');
    const lab = files.find((f) => f.id === 'lab')!;
    expect(new DialogueRunner(lab, ctxOf()).open('puerta')!.id).toBe('puerta_cerrada');
    expect(new DialogueRunner(lab, ctxOf()).open('mesa')!.node.action).toBe('punteria');
    expect(new DialogueRunner(lab, ctxOf(['sombras_limpias'])).open('mesa')!.node.action).toBe('pociones');
    expect(new DialogueRunner(lab, ctxOf(['sombras_limpias', 'pociones_listas'])).open('mesa')!.id).toBe('mesa_lista');
    expect(new DialogueRunner(lab, ctxOf(['pociones_listas'])).open('puerta')!.node.give).toContain('boton');
  });

  it('la entrada de Bruno cambia tras confesar', () => {
    const bruno = files.find((f) => f.id === 'bruno')!;
    expect(new DialogueRunner(bruno, ctxOf(['bruno_confeso'])).start()!.id).toBe('post');
  });
});

describe('caso y pistas', () => {
  it('solo el reloj desenmascara a Bruno', () => {
    expect(judge('bruno', 'reloj')).toBe('correcto');
    expect(judge('bruno', 'hilo')).toBe('prueba_equivocada');
    expect(judge('nora', 'reloj')).toBe('testigo_equivocado');
    expect(allWitnessesHeard((f) => ['hablo_bruno', 'hablo_nora', 'hablo_teo'].includes(f))).toBe(true);
  });

  it('la meta avanza con el caso', () => {
    expect(currentGoal(ctxOf())!.target).toBe('vitrina');
    expect(currentGoal(ctxOf(['vitrina_vista', 'reloj_visto', 'hablo_bruno']))!.target).toBe('nora');
    expect(currentGoal(ctxOf(['vitrina_vista', 'reloj_visto', 'hablo_bruno', 'hablo_nora', 'hablo_teo']))!.id).toBe('acusar');
    const mid = ['vitrina_vista', 'reloj_visto', 'hablo_bruno', 'hablo_nora', 'hablo_teo', 'bruno_confeso', 'terminal_resuelta'];
    expect(currentGoal(ctxOf(mid, ['postit']))!.id).toBe('piano');
    expect(currentGoal(ctxOf([...mid, 'laboratorio_resuelto'], ['postit']))!.id).toBe('puerta');
    const all = [...mid, 'laboratorio_resuelto', 'noche_superada'];
    expect(currentGoal(ctxOf(all, ['postit']))).toBeNull();
  });

  it('las pistas suben con el tiempo y al tocar a Lumi, y se reinician al cambiar de meta', () => {
    const h = new HintClock();
    const g = { id: 'vitrina', target: 'vitrina' };
    expect(h.update(1000, g)).toBe(0);
    expect(h.update(HINT_DELAYS_MS[0], g)).toBe(1);
    expect(h.ask()).toBe(2);
    expect(h.ask()).toBe(3);
    expect(h.ask()).toBe(3);
    expect(h.update(10, { id: 'reloj', target: 'reloj' })).toBe(0);
  });
});

describe('rutas', () => {
  it('rodea obstáculos', () => {
    const g = new Grid(5, 5);
    g.block(1, 0, 1, 4);
    const p = findPath(g, { x: 0, y: 0 }, { x: 2, y: 0 })!;
    expect(p[0]).toEqual({ x: 0, y: 0 });
    expect(p[p.length - 1]).toEqual({ x: 2, y: 0 });
    expect(p.some((c) => c.y === 4)).toBe(true);
    expect(p.every((c) => g.isFree(c.x, c.y))).toBe(true);
  });
  it('sin camino devuelve null y busca la celda libre más cercana', () => {
    const g = new Grid(3, 3);
    g.block(1, 0, 1, 3);
    expect(findPath(g, { x: 0, y: 0 }, { x: 2, y: 2 })).toBeNull();
    expect(nearestFree(g, { x: 1, y: 1 })).not.toBeNull();
  });
});
