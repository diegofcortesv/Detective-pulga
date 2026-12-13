import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { judge, WITNESSES } from '../systems/case';
import { DialogueRunner, type NodeView } from '../systems/dialogue/runner';
import type { DialogueFile } from '../systems/dialogue/types';
import { currentGoal, HintClock, type Goal } from '../systems/hints';
import { findPath, Grid, nearestFree, type Cell } from '../systems/pathfinding';
import { state } from '../systems/state';
import { t, tl } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { DialogueBox } from '../ui/DialogueBox';
import { goTo, sparkle, squash, twinkle } from '../ui/fx';
import { InventoryBar } from '../ui/InventoryBar';
import { SpeechBubble } from '../ui/SpeechBubble';
import { ptext } from '../ui/text';
import { ROOMS, roomTexture, WALL_H } from './art/backdrops';
import intro from '../data/dialogue/intro.json';
import objetos from '../data/dialogue/objetos.json';
import bruno from '../data/dialogue/bruno.json';
import nora from '../data/dialogue/nora.json';
import teo from '../data/dialogue/teo.json';

const WORLD_W = 960;
const S = 2; // todo el arte del mundo se dibuja a escala 2
const CELL = 16;
const FLOOR_TOP = WALL_H + 20;
const FLOOR_BOTTOM = GAME_H - 8;

interface Thing {
  id: string;
  /** Atlas del que sale el dibujo: 'props' (arte propio) o 'interiors' (paquete Modern Interiors). */
  atlas?: string;
  frame: string;
  x: number;
  y: number;
  /** Origen vertical: 1 = apoyado en el piso, 0 = colgado de la pared. */
  oy?: number;
  /** Huella que bloquea el paso: [ancho, alto] en px de pantalla, medida desde la base. */
  block?: [number, number];
  /** Nodo del archivo objetos.json; sin nodo es decoración. */
  node?: string;
  depth?: number;
  /** Zona tocable extra alrededor (para objetos pequeños). */
  pad?: number;
}

const THINGS: Thing[] = [
  { id: 'alfombra', atlas: 'interiors', frame: 'alfombra_rosa', x: 760, y: 300, oy: 0.5, depth: 1 },
  { id: 'puerta', frame: 'puerta', x: 56, y: WALL_H + 2, node: 'puerta', depth: 2 },
  { id: 'palma', atlas: 'interiors', frame: 'palma', x: 104, y: 178, block: [24, 14] },
  { id: 'ventana', frame: 'ventana', x: 150, y: 20, oy: 0, depth: 2 },
  { id: 'cuadro', frame: 'cuadro', x: 226, y: 34, oy: 0, node: 'cuadro', depth: 2 },
  { id: 'reloj', frame: 'reloj', x: 300, y: 28, oy: 0, node: 'reloj', depth: 2, pad: 8 },
  { id: 'estante', atlas: 'interiors', frame: 'estante_libros', x: 362, y: 160, block: [60, 14] },
  { id: 'vitrina', frame: 'vitrina', x: 430, y: 196, block: [56, 34], node: 'vitrina' },
  { id: 'planta', frame: 'planta', x: 482, y: 176, block: [28, 20], node: 'planta' },
  { id: 'mostrador', frame: 'mostrador', x: 610, y: 206, block: [190, 46] },
  { id: 'lampara', frame: 'lampara', x: 556, y: 134, node: 'lampara', depth: 207, pad: 6 },
  { id: 'pc', frame: 'pc', x: 626, y: 136, node: 'pc', depth: 207 },
  { id: 'postit', frame: 'postit', x: 664, y: 100, oy: 0.5, node: 'postit', depth: 208, pad: 14 },
  { id: 'planta_mini', atlas: 'interiors', frame: 'planta_mini', x: 684, y: 136, depth: 207 },
  { id: 'cuadro_a', atlas: 'interiors', frame: 'cuadro_a', x: 724, y: 40, oy: 0, depth: 2 },
  { id: 'cuadro_b', atlas: 'interiors', frame: 'cuadro_c', x: 764, y: 40, oy: 0, depth: 2 },
  { id: 'sofa', atlas: 'interiors', frame: 'sofa_rosa', x: 744, y: 206, block: [60, 30] },
  { id: 'lampara_pie', atlas: 'interiors', frame: 'lampara_pie', x: 800, y: 196, block: [20, 12] },
  { id: 'piano', frame: 'piano', x: 890, y: 232, block: [120, 50], node: 'piano' },
];

const WITNESS_POS: Record<string, { x: number; y: number }> = {
  teo: { x: 236, y: 262 },
  bruno: { x: 560, y: 250 },
  nora: { x: 790, y: 318 },
};

const FILES: Record<string, DialogueFile> = {
  intro: intro as DialogueFile,
  objetos: objetos as DialogueFile,
  bruno: bruno as DialogueFile,
  nora: nora as DialogueFile,
  teo: teo as DialogueFile,
};

type Dir = 'down' | 'up' | 'left' | 'right';

export class ReceptionScene extends Phaser.Scene {
  private pul!: Phaser.GameObjects.Sprite;
  private lumi!: Phaser.GameObjects.Sprite;
  private lumiGlow!: Phaser.GameObjects.Image;
  private grid!: Grid;
  private things = new Map<string, Phaser.GameObjects.Image>();
  private witnesses = new Map<string, Phaser.GameObjects.Sprite>();
  private box!: DialogueBox;
  private inv!: InventoryBar;
  private crystals!: CrystalCounter;
  private hints = new HintClock();
  private hintShown = 0;
  private busy = false;
  private walkTween?: Phaser.Tweens.TweenChain;
  private dir: Dir = 'down';
  private marker!: Phaser.GameObjects.Image;
  private beam?: Phaser.GameObjects.Graphics;

  constructor() {
    super('Reception');
  }

  create() {
    this.busy = false;
    this.hintShown = 0;
    this.hints = new HintClock();
    this.things.clear();
    this.witnesses.clear();
    this.cameras.main.fadeIn(300, 27, 16, 48);
    audio.playMusic('hotel');
    const bg = roomTexture(this, 'reception', WORLD_W / S, GAME_H / S, ROOMS.hotel);
    this.add.image(0, 0, bg).setOrigin(0).setScale(S).setDepth(0);
    this.cameras.main.setBounds(0, 0, WORLD_W, GAME_H);

    this.grid = new Grid(Math.ceil(WORLD_W / CELL), Math.ceil(GAME_H / CELL));
    for (let cy = 0; cy < this.grid.h; cy++)
      for (let cx = 0; cx < this.grid.w; cx++) {
        const y = cy * CELL + CELL / 2;
        if (y < FLOOR_TOP || y > FLOOR_BOTTOM) this.grid.block(cx, cy);
      }

    for (const th of THINGS) this.placeThing(th);
    for (const w of WITNESSES) this.placeWitness(w);

    this.marker = this.add.image(0, 0, 'props', 'cristal').setVisible(false).setDepth(3).setAlpha(0.7);
    const start = this.registry.get('receptionSpawn') as { x: number; y: number } | undefined;
    this.registry.remove('receptionSpawn');
    this.pul = this.add.sprite(start?.x ?? 120, start?.y ?? 300, 'chars', 'pulguita/down_0').setScale(S).setOrigin(0.5, 1);
    this.pul.play('pulguita_idle_down');
    this.lumiGlow = this.add.image(0, 0, 'glow').setTint(COLORS.gold).setAlpha(0).setScale(0.5).setBlendMode(Phaser.BlendModes.ADD);
    this.lumi = this.add.sprite(this.pul.x - 30, this.pul.y - 40, 'chars', 'lumi/right_0').setScale(S).setOrigin(0.5, 1);
    this.lumi.play('lumi_idle_right').setInteractive({ useHandCursor: true, pixelPerfect: false });
    this.lumi.on('pointerup', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.askLumi();
    });
    this.cameras.main.startFollow(this.pul, true, 0.12, 0.12);

    // Interfaz
    this.box = new DialogueBox(this);
    this.inv = new InventoryBar(this);
    this.crystals = new CrystalCounter(this);
    new Button(this, GAME_W - 34, 30, '', () => this.leave(), { icon: 'icon_mapa', w: 52, fill: COLORS.cream, depth: 9100 }).setScrollFactor(0);

    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length || this.busy) return;
      if (this.inv.closeIfIdle() || this.inv.opened) return;
      this.walkTo(p.worldX, p.worldY);
    });

    this.time.addEvent({ delay: 1400, loop: true, callback: () => this.sparkleSomething() });
    this.time.addEvent({ delay: 5200, loop: true, callback: () => this.witnessTic() });

    this.time.delayedCall(450, () => this.onEnter());
  }

  // ---------- Construcción ----------

  private placeThing(th: Thing) {
    const img = this.add.image(th.x, th.y, th.atlas ?? 'props', th.frame).setScale(S).setOrigin(0.5, th.oy ?? 1);
    img.setDepth(th.depth ?? th.y);
    this.things.set(th.id, img);
    if (th.block) {
      const [bw, bh] = th.block;
      const x0 = Math.floor((th.x - bw / 2) / CELL);
      const x1 = Math.floor((th.x + bw / 2 - 1) / CELL);
      const y0 = Math.floor((th.y - bh) / CELL);
      const y1 = Math.floor((th.y - 1) / CELL);
      this.grid.block(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    }
    if (th.id === 'pc' && state().flag('terminal_resuelta')) img.setFrame('pc_on');
    if (th.id === 'lampara' && state().flag('lampara_vista')) img.setFrame('lampara_on');
    if (!th.node) return;
    const pad = th.pad ?? 0;
    img.setInteractive({
      useHandCursor: true,
      hitArea: new Phaser.Geom.Rectangle(-pad / S, -pad / S, img.width + (2 * pad) / S, img.height + (2 * pad) / S),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
    });
    img.on('pointerup', () => this.tapThing(th));
  }

  private placeWitness(w: string) {
    const p = WITNESS_POS[w];
    const spr = this.add.sprite(p.x, p.y, 'chars', `${w}/down_0`).setScale(S).setOrigin(0.5, 1).setDepth(p.y);
    spr.play(`${w}_idle`);
    spr.setInteractive({ useHandCursor: true });
    spr.on('pointerup', () => this.tapWitness(w));
    const shadow = this.add.ellipse(p.x, p.y - 2, 26, 8, COLORS.ink, 0.25).setDepth(p.y - 1);
    void shadow;
    const cx = Math.floor(p.x / CELL);
    const cy = Math.floor((p.y - 4) / CELL);
    this.grid.block(cx - 1, cy, 2, 1);
    this.witnesses.set(w, spr);
  }

  // ---------- Bucle ----------

  update(_t: number, dt: number) {
    // Profundidad por y y Lumi siguiendo a Pulguita
    this.pul.setDepth(this.pul.y);
    const side = this.dir === 'left' ? 30 : -30;
    const tx = this.pul.x + side;
    const ty = this.pul.y - 30 + Math.sin(this.time.now / 300) * 4;
    this.lumi.x += (tx - this.lumi.x) * Math.min(1, dt / 220);
    this.lumi.y += (ty - this.lumi.y) * Math.min(1, dt / 220);
    this.lumi.setDepth(this.lumi.y + 40);
    const faceLeft = this.pul.x < this.lumi.x - 4;
    const anim = this.lumi.anims.currentAnim?.key ?? '';
    const want = anim.replace(/_(left|right)$/, faceLeft ? '_left' : '_right');
    if (want !== anim) this.lumi.play(want);
    this.lumiGlow.setPosition(this.lumi.x + (faceLeft ? -8 : 8), this.lumi.y - 26).setDepth(this.lumi.depth - 1);
    this.drawBeam();

    if (this.busy || this.box.showing || this.inv.opened) return;
    const goal = this.goal();
    const level = this.hints.update(dt, goal);
    if (level > this.hintShown) this.showHint(level, goal);
  }

  private goal(): Goal | null {
    return currentGoal(state());
  }

  // ---------- Movimiento ----------

  private cellOf(x: number, y: number): Cell {
    return { x: Phaser.Math.Clamp(Math.floor(x / CELL), 0, this.grid.w - 1), y: Phaser.Math.Clamp(Math.floor((y - 4) / CELL), 0, this.grid.h - 1) };
  }

  private walkTo(x: number, y: number, then?: () => void, face?: Dir) {
    let target = this.cellOf(x, y);
    if (!this.grid.isFree(target.x, target.y)) {
      const near = nearestFree(this.grid, target, 10);
      if (!near) return;
      target = near;
    }
    const path = findPath(this.grid, this.cellOf(this.pul.x, this.pul.y), target);
    if (!path) return;
    this.walkTween?.stop();
    this.marker.setPosition(target.x * CELL + CELL / 2, target.y * CELL + CELL - 2).setVisible(!then).setScale(1.5);
    this.tweens.add({ targets: this.marker, scale: 1, duration: 200 });
    const steps = path.slice(1);
    if (!steps.length) {
      this.arrive(then, face);
      return;
    }
    let i = 0;
    const tweens = steps.map((c) => ({
      x: c.x * CELL + CELL / 2,
      y: c.y * CELL + CELL + 3,
      duration: 70,
      onStart: () => {
        const dx = c.x * CELL + CELL / 2 - this.pul.x;
        const dy = c.y * CELL + CELL + 3 - this.pul.y;
        const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        if (d !== this.dir || !this.pul.anims.currentAnim?.key.startsWith('pulguita_walk')) {
          this.dir = d;
          this.pul.play(`pulguita_walk_${d}`);
        }
        if (i++ % 3 === 0) audio.footstep(true);
      },
    }));
    this.walkTween = this.tweens.chain({ targets: this.pul, tweens, onComplete: () => this.arrive(then, face) });
  }

  private arrive(then?: () => void, face?: Dir) {
    this.marker.setVisible(false);
    if (face) this.dir = face;
    this.pul.play(`pulguita_idle_${this.dir}`);
    then?.();
  }

  /** Camina hasta quedar frente a un punto (debajo de él) y luego ejecuta la acción. */
  private approach(x: number, y: number, then: () => void) {
    this.busy = true;
    const goalCell = nearestFree(this.grid, this.cellOf(x, Math.max(y, FLOOR_TOP + 8)), 10);
    if (!goalCell) {
      then();
      return;
    }
    const gx = goalCell.x * CELL + CELL / 2;
    const face: Dir = Math.abs(gx - x) > 40 ? (gx < x ? 'right' : 'left') : 'up';
    this.walkTo(gx, goalCell.y * CELL + CELL, then, face);
  }

  // ---------- Interacciones ----------

  private tapThing(th: Thing) {
    if (this.busy || this.box.showing || this.inv.opened) return;
    const img = this.things.get(th.id)!;
    const baseY = th.oy === 0 ? WALL_H + 30 : th.y + 4;
    this.approach(th.x, baseY, async () => {
      this.pul.play('pulguita_interact');
      squash(this, img, 0.08);
      audio.open();
      await this.wait(380);
      this.pul.play(`pulguita_idle_${this.dir}`);
      await this.runDialogue('objetos', th.node!, { x: th.x, y: th.oy === 0 ? th.y + 30 : th.y - img.displayHeight / 2 });
      this.afterThing(th.id);
      this.busy = false;
    });
  }

  private afterThing(id: string) {
    const img = this.things.get(id);
    if (id === 'lampara' && img) {
      state().setFlag('lampara_vista');
      img.setFrame('lampara_on');
    }
    if (id === 'piano') {
      [0, 2, 4, 7].forEach((n, i) => this.time.delayedCall(i * 140, () => audio.piano(n)));
      this.things.get('piano')?.setFrame('piano_play');
      this.time.delayedCall(700, () => this.things.get('piano')?.setFrame('piano'));
    }
  }

  private tapWitness(w: string) {
    if (this.busy || this.box.showing || this.inv.opened) return;
    const spr = this.witnesses.get(w)!;
    this.approach(spr.x, spr.y + 26, async () => {
      this.dir = 'up';
      this.pul.play('pulguita_idle_up');
      squash(this, spr, 0.06);
      await this.runDialogue(w, null, { x: spr.x, y: spr.y - 60 });
      this.busy = false;
    });
  }

  // ---------- Diálogo ----------

  private async runDialogue(fileId: string, nodeId: string | null, at: { x: number; y: number }) {
    const runner = new DialogueRunner(FILES[fileId], state());
    let v: NodeView | null = nodeId ? runner.open(nodeId) : runner.start();
    const before = this.goal()?.id;
    while (v) {
      await this.box.play(v.bubbles, v.choices.length > 0);
      this.applyNode(v, at);
      if (v.node.action) {
        this.box.close();
        await this.doAction(v.node.action, v.node.arg);
        return;
      }
      if (v.choices.length) {
        const c = await this.box.choose(v.choices);
        if (c.action) {
          this.box.close();
          await this.doAction(c.action, c.arg);
          return;
        }
        v = c.goto ? runner.open(c.goto) : null;
        continue;
      }
      v = v.node.next ? runner.open(v.node.next) : null;
    }
    this.box.close();
    if (this.goal()?.id !== before) this.progress();
  }

  private applyNode(v: NodeView, at: { x: number; y: number }) {
    const s = state();
    for (const [k, val] of Object.entries(v.node.set ?? {})) s.setFlag(k, val);
    for (const id of v.node.give ?? []) {
      if (s.addItem(id)) {
        const cam = this.cameras.main;
        this.inv.collect(id, at.x - cam.scrollX, at.y - cam.scrollY);
      }
    }
    if (v.node.reward) {
      const n = s.reward(v.node.reward.id, v.node.reward.n);
      if (n) {
        const cam = this.cameras.main;
        audio.crystal();
        sparkle(this, at.x, at.y, 14);
        this.crystals.fly(n, at.x - cam.scrollX, at.y - cam.scrollY);
      }
    }
  }

  private progress() {
    this.hints.reset();
    this.hintShown = 0;
    this.hideBeam();
  }

  private async doAction(action: string, arg?: string) {
    switch (action) {
      case 'acusar':
        await this.accuse(arg ?? '');
        break;
      case 'terminal':
        this.registry.set('receptionSpawn', { x: this.pul.x, y: this.pul.y });
        goTo(this, 'Cesar');
        break;
      case 'laboratorio':
        this.registry.set('receptionSpawn', { x: this.pul.x, y: this.pul.y });
        audio.piano(2);
        goTo(this, 'Lab');
        break;
      case 'noche':
        this.registry.set('receptionSpawn', { x: 110, y: 230 });
        audio.stopMusic();
        goTo(this, 'Flashlight');
        break;
      case 'fin':
        await this.endCard();
        break;
    }
  }

  private async accuse(witness: string) {
    const item = await this.inv.present();
    if (!item) {
      this.busy = false;
      return;
    }
    await this.objection();
    const verdict = judge(witness, item);
    const spr = this.witnesses.get(witness)!;
    const at = { x: spr.x, y: spr.y - 60 };
    if (verdict === 'correcto') {
      this.cameras.main.shake(250, 0.006);
      spr.play(`${witness}_tic`);
      await this.runDialogue(witness, 'confeso', at);
      spr.play(`${witness}_idle`);
      this.pul.play('pulguita_celebrate');
      sparkle(this, this.pul.x, this.pul.y - 40, 30);
      audio.success();
      await this.wait(900);
      this.pul.play(`pulguita_idle_${this.dir}`);
    } else if (verdict === 'prueba_equivocada') {
      await this.runDialogue(witness, 'prueba_floja', at);
    } else {
      await this.runDialogue(witness, 'inocente', at);
    }
    this.busy = false;
  }

  /** "¡Te pillé!": rótulo grande, sacudida y destello. */
  private objection(): Promise<void> {
    audio.objection();
    const flash = this.add.rectangle(0, 0, GAME_W, GAME_H, 0xffffff, 0.8).setOrigin(0).setScrollFactor(0).setDepth(9900);
    const bubble = this.add.container(GAME_W / 2, GAME_H / 2 - 20).setScrollFactor(0).setDepth(9901);
    const g = this.add.graphics();
    const pts = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? 118 : 150;
      return new Phaser.Math.Vector2(Math.cos(a) * r, Math.sin(a) * r * 0.5);
    });
    g.fillStyle(COLORS.ink, 1).fillPoints(pts.map((p) => p.clone().scale(1.06)), true);
    g.fillStyle(COLORS.gold, 1).fillPoints(pts, true);
    const label = ptext(this, 0, 0, t('accuse.objection'), { scale: 4, color: COLORS.pinkDark, origin: [0.5, 0.5] });
    bubble.add([g, label]).setScale(0.2).setAngle(-8);
    this.cameras.main.shake(200, 0.01);
    this.tweens.add({ targets: flash, alpha: 0, duration: 300 });
    return new Promise((resolve) => {
      this.tweens.add({
        targets: bubble,
        scale: 1,
        angle: -4,
        duration: 260,
        ease: 'Back.easeOut',
        onComplete: () =>
          this.time.delayedCall(800, () =>
            this.tweens.add({
              targets: bubble,
              alpha: 0,
              scale: 1.3,
              duration: 200,
              onComplete: () => {
                bubble.destroy();
                flash.destroy();
                resolve();
              },
            }),
          ),
      });
    });
  }

  private endCard(): Promise<void> {
    audio.playMusic('hotel');
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(9950);
    const shade = this.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.night, 0.92).setOrigin(0).setInteractive();
    const title = ptext(this, GAME_W / 2, 60, t('end.title'), { scale: 4, color: COLORS.pink, origin: [0.5, 0.5] });
    const body = ptext(this, GAME_W / 2, 108, t('end.body'), { color: COLORS.cream, origin: [0.5, 0.5], maxWidth: 560, align: 'center' });
    const next = ptext(this, GAME_W / 2, 140, t('end.next'), { color: COLORS.gold, origin: [0.5, 0.5], maxWidth: 560, align: 'center' });
    const p = this.add.sprite(GAME_W / 2 - 40, 290, 'chars', 'pulguita/celebrate_0').setScale(3).setOrigin(0.5, 1).play('pulguita_celebrate');
    const pun = this.add.sprite(GAME_W / 2 + 120, 290, 'chars', 'puntadas/down_0').setScale(3).setOrigin(0.5, 1).play('puntadas_laugh').setAlpha(0.6);
    c.add([shade, title, body, next, p, pun]);
    this.crystals.rain(6);
    return new Promise((resolve) => {
      this.time.delayedCall(1200, () => {
        const btn = new Button(this, GAME_W / 2, 326, t('ui.map'), () => {
          resolve();
          this.leave();
        }, { icon: 'icon_mapa', fill: COLORS.pink, depth: 9960 }).setScrollFactor(0);
        c.add(btn);
      });
    });
  }

  // ---------- Pistas de Lumi ----------

  private targetPos(id: string): { x: number; y: number } | null {
    const w = this.witnesses.get(id);
    if (w) return { x: w.x, y: w.y - 40 };
    const th = this.things.get(id);
    if (th) return { x: th.x, y: th.y - (th.originY === 1 ? th.displayHeight / 2 : -th.displayHeight / 2) };
    return null;
  }

  private showHint(level: number, goal: Goal | null) {
    this.hintShown = level;
    if (!goal) return;
    const lines = tl(`hints.${goal.id}`);
    this.lumi.play(this.lumi.anims.currentAnim?.key.endsWith('left') ? 'lumi_glow_left' : 'lumi_glow_right');
    this.tweens.add({ targets: this.lumiGlow, alpha: 0.8, scale: 0.7, duration: 300, yoyo: true, hold: 1400 });
    this.time.delayedCall(1900, () => this.lumi.play(this.lumi.anims.currentAnim?.key.endsWith('left') ? 'lumi_idle_left' : 'lumi_idle_right'));
    audio.blip('lumi');
    if (level >= 2) new SpeechBubble(this, lines[level >= 3 ? 1 : 0] ?? '', this.lumi, { voice: 'lumi', dy: -66 });
    this.showBeam(goal.target, level);
  }

  private askLumi() {
    if (this.busy || this.box.showing) return;
    squash(this, this.lumi, 0.15);
    const goal = this.goal();
    if (!goal) {
      new SpeechBubble(this, t('map.solved'), this.lumi, { voice: 'lumi', dy: -66 });
      return;
    }
    const level = this.hints.ask();
    this.showHint(Math.max(2, level), goal);
  }

  private beamTarget?: { x: number; y: number };
  private beamUntil = 0;

  private showBeam(target: string, level: number) {
    const pos = this.targetPos(target);
    if (!pos) return;
    this.beamTarget = pos;
    this.beamUntil = this.time.now + (level >= 3 ? 4000 : 2200);
    if (level >= 3) {
      for (let i = 0; i < 6; i++) this.time.delayedCall(i * 350, () => sparkle(this, pos.x + Phaser.Math.Between(-12, 12), pos.y + Phaser.Math.Between(-12, 12), 6));
      const cam = this.cameras.main;
      if (pos.x < cam.scrollX + 40 || pos.x > cam.scrollX + GAME_W - 40) {
        cam.stopFollow();
        cam.pan(pos.x, GAME_H / 2, 500, 'Sine.easeInOut', false, (_c, p) => {
          if (p === 1) this.time.delayedCall(1200, () => cam.startFollow(this.pul, true, 0.12, 0.12));
        });
      }
    }
  }

  private hideBeam() {
    this.beamUntil = 0;
    this.beam?.clear();
  }

  /** Rayito punteado del cuerno de Lumi hasta la meta. */
  private drawBeam() {
    if (!this.beam) this.beam = this.add.graphics().setDepth(8000);
    this.beam.clear();
    if (!this.beamTarget || this.time.now > this.beamUntil) return;
    const from = { x: this.lumiGlow.x, y: this.lumiGlow.y };
    const to = this.beamTarget;
    const d = Phaser.Math.Distance.BetweenPoints(from, to);
    const n = Math.floor(d / 14);
    const phase = (this.time.now / 60) % 1;
    for (let i = 1; i < n; i++) {
      const f = (i + phase) / n;
      const a = 1 - Math.abs(f - 0.5);
      this.beam.fillStyle(i % 2 ? COLORS.gold : COLORS.pink, 0.4 + a * 0.5).fillRect(Math.round(from.x + (to.x - from.x) * f) - 1, Math.round(from.y + (to.y - from.y) * f) - 1, 3, 3);
    }
  }

  // ---------- Ambiente ----------

  private sparkleSomething() {
    const goal = this.goal();
    const ids = THINGS.filter((th) => th.node).map((th) => th.id);
    const pick = goal && Math.random() < 0.5 ? goal.target : Phaser.Utils.Array.GetRandom(ids);
    const pos = this.targetPos(pick);
    if (pos) twinkle(this, pos.x + Phaser.Math.Between(-14, 14), pos.y + Phaser.Math.Between(-14, 10), 8100);
  }

  private witnessTic() {
    const w = Phaser.Utils.Array.GetRandom([...this.witnesses.keys()]);
    const spr = this.witnesses.get(w);
    if (!spr || this.box.showing) return;
    spr.play(`${w}_tic`);
    spr.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => spr.play(`${w}_idle`));
  }

  // ---------- Entrada y salida ----------

  private async onEnter() {
    const s = state();
    this.busy = true;
    if (!s.flag('intro_vista')) {
      this.lumi.play('lumi_talk_right');
      await this.runDialogue('intro', null, { x: this.pul.x, y: this.pul.y - 60 });
    } else if (s.flag('terminal_resuelta') && !s.flag('laboratorio_resuelto') && !s.flag('aviso_piano')) {
      audio.piano(0);
      await this.runDialogue('objetos', 'aviso_piano', { x: this.pul.x, y: this.pul.y - 60 });
    } else if (s.flag('laboratorio_resuelto') && !s.flag('aviso_noche')) {
      audio.giggle();
      await this.runDialogue('objetos', 'aviso_noche', { x: this.pul.x, y: this.pul.y - 60 });
    } else if (s.flag('noche_superada') && !s.flag('final_visto')) {
      await this.runDialogue('objetos', 'final', { x: this.pul.x, y: this.pul.y - 60 });
    }
    this.busy = false;
  }

  private leave() {
    if (this.box.showing) return;
    goTo(this, 'Map');
  }

  private wait(ms: number) {
    return new Promise<void>((r) => this.time.delayedCall(ms, r));
  }
}
