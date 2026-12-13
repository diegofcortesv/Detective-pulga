import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { answersSomething, BOARD_CARDS, BOARD_QUESTIONS, boardComplete, canRecord, fits } from '../systems/board';
import { state } from '../systems/state';
import { t, tl } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { goTo, sparkle, squash } from '../ui/fx';
import { ptext } from '../ui/text';

const CARD_W = 88;
const CARD_H = 74;
const PHOTO = { x: 320, y: 150 };
const SLOTS: Record<string, { x: number; y: number }> = {
  cuando: { x: 122, y: 112 },
  vitrina: { x: 518, y: 112 },
  mintio: { x: 122, y: 220 },
  escondite: { x: 518, y: 220 },
};
const THREAD = 0xd0304a;
const MAX_REC_MS = 90000;

interface Card {
  id: string;
  c: Phaser.GameObjects.Container;
  home: { x: number; y: number };
  placed: boolean;
}

/**
 * Tablero de detective: corcho con la foto de Puntadas y cuatro preguntas. Se arrastran tarjetas de pistas a
 * cada pregunta; la correcta se une con hilo rojo a la foto. Al final se cuenta la teoría en voz alta (se puede
 * grabar y escuchar si hay HTTPS) y se recibe el fragmento 1 de 3.
 */
export class BoardScene extends Phaser.Scene {
  private placed: Record<string, string> = {};
  private cards: Card[] = [];
  private feedback!: Phaser.GameObjects.BitmapText;
  private crystals!: CrystalCounter;
  private rightIdx = 0;
  private recorder?: MediaRecorder;
  private stream?: MediaStream;
  private clipUrl?: string;
  private player?: HTMLAudioElement;
  private tellUi?: Phaser.GameObjects.Container;

  constructor() {
    super('Board');
  }

  create() {
    this.placed = {};
    this.cards = [];
    this.rightIdx = 0;
    this.cameras.main.fadeIn(300, 27, 16, 48);
    audio.playMusic('hotel');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanupMedia());

    this.drawCork();
    this.drawPhoto();
    for (const q of BOARD_QUESTIONS) this.drawSlot(q.id);
    this.feedback = ptext(this, 320, 266, t('board.howto'), { color: COLORS.cream, origin: [0.5, 0.5], maxWidth: 600, align: 'center', depth: 50 });
    this.crystals = new CrystalCounter(this, 18, 14);
    ptext(this, 320, 22, t('board.title'), { scale: 2, color: COLORS.cream, origin: [0.5, 0.5], depth: 50 });

    const ids = Phaser.Utils.Array.Shuffle([...BOARD_CARDS]);
    ids.forEach((id, i) => this.makeCard(id, 58 + i * 104, 318));
  }

  // ---------- Dibujo ----------

  private drawCork() {
    const g = this.add.graphics();
    g.fillStyle(0x5a3428, 1).fillRect(0, 0, GAME_W, GAME_H);
    g.fillStyle(0x7a4a32, 1).fillRect(6, 6, GAME_W - 12, GAME_H - 12);
    g.fillStyle(0xc9925e, 1).fillRect(14, 40, GAME_W - 28, 236);
    const rnd = new Phaser.Math.RandomDataGenerator(['corcho']);
    for (let i = 0; i < 900; i++) g.fillStyle(rnd.pick([0xb57f4e, 0xd8a670, 0xa86f42]), 1).fillRect(rnd.between(14, GAME_W - 16), rnd.between(40, 274), 2, 2);
    // bandeja de tarjetas
    g.fillStyle(0x3b2016, 1).fillRect(14, 282, GAME_W - 28, 70);
  }

  private drawPhoto() {
    const g = this.add.graphics().setDepth(6);
    g.fillStyle(0x000000, 0.25).fillRect(PHOTO.x - 50, PHOTO.y - 50, 106, 118);
    g.fillStyle(0xfff8ee, 1).fillRect(PHOTO.x - 54, PHOTO.y - 56, 108, 120);
    g.fillStyle(0x2a1840, 1).fillRect(PHOTO.x - 46, PHOTO.y - 48, 92, 92);
    this.add.image(PHOTO.x, PHOTO.y - 2, 'portraits', 'puntadas/sospechosa_0').setScale(92 / 96).setDepth(7);
    ptext(this, PHOTO.x, PHOTO.y + 54, 'Puntadas', { color: COLORS.ink, shadow: false, origin: [0.5, 0.5], depth: 7 });
    this.pin(PHOTO.x, PHOTO.y - 58, 8);
  }

  private drawSlot(id: string) {
    const s = SLOTS[id];
    const g = this.add.graphics().setDepth(4);
    g.lineStyle(2, COLORS.ink, 0.6);
    for (let x = s.x - CARD_W / 2; x < s.x + CARD_W / 2; x += 8) {
      g.lineBetween(x, s.y - CARD_H / 2, Math.min(x + 4, s.x + CARD_W / 2), s.y - CARD_H / 2);
      g.lineBetween(x, s.y + CARD_H / 2, Math.min(x + 4, s.x + CARD_W / 2), s.y + CARD_H / 2);
    }
    for (let y = s.y - CARD_H / 2; y < s.y + CARD_H / 2; y += 8) {
      g.lineBetween(s.x - CARD_W / 2, y, s.x - CARD_W / 2, Math.min(y + 4, s.y + CARD_H / 2));
      g.lineBetween(s.x + CARD_W / 2, y, s.x + CARD_W / 2, Math.min(y + 4, s.y + CARD_H / 2));
    }
    const q = ptext(this, s.x, s.y - CARD_H / 2 - 14, t(`board.q.${id}`), { color: COLORS.ink, shadow: false, origin: [0.5, 0.5], depth: 4 });
    g.fillStyle(0xfff3b0, 1).fillRect(s.x - q.width / 2 - 6, q.y - 12, q.width + 12, 24);
    ptext(this, s.x, s.y + 2, '?', { scale: 3, color: COLORS.ink, shadow: false, origin: [0.5, 0.5], depth: 4 }).setAlpha(0.35);
  }

  private pin(x: number, y: number, depth: number) {
    const g = this.add.graphics().setDepth(depth);
    g.fillStyle(0x000000, 0.3).fillCircle(x + 2, y + 2, 5);
    g.fillStyle(THREAD, 1).fillCircle(x, y, 5);
    g.fillStyle(0xffffff, 0.8).fillCircle(x - 2, y - 2, 1.5);
    return g;
  }

  private makeCard(id: string, x: number, y: number) {
    const c = this.add.container(x, y).setDepth(20);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3).fillRect(-CARD_W / 2 + 3, -CARD_H / 2 + 3, CARD_W, CARD_H);
    g.fillStyle(0xfffaf0, 1).fillRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H);
    g.lineStyle(2, COLORS.ink, 1).strokeRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H);
    const icon = id === 'bruno' ? this.add.image(0, -8, 'portraits', 'bruno/sospechosa_0').setScale(0.5) : this.add.image(0, -8, 'props', `item_${id}`).setScale(3);
    const label = ptext(this, 0, CARD_H / 2 - 10, t(`board.cards.${id}`), { scale: 1, color: COLORS.ink, shadow: false, origin: [0.5, 0.5] });
    c.add([g, icon, label]);
    c.setSize(CARD_W, CARD_H).setInteractive({ draggable: true, useHandCursor: true });
    const card: Card = { id, c, home: { x, y }, placed: false };
    c.on('dragstart', () => {
      if (card.placed) return;
      audio.tap();
      c.setDepth(30).setScale(1.08).setAngle(-3);
    });
    c.on('drag', (_p: Phaser.Input.Pointer, dx: number, dy: number) => {
      if (!card.placed) c.setPosition(dx, dy);
    });
    c.on('dragend', () => {
      if (card.placed) return;
      c.setScale(1).setAngle(0).setDepth(20);
      this.drop(card);
    });
    this.cards.push(card);
  }

  // ---------- Lógica ----------

  private drop(card: Card) {
    const target = Object.entries(SLOTS).find(([, s]) => Math.abs(card.c.x - s.x) < CARD_W * 0.75 && Math.abs(card.c.y - s.y) < CARD_H * 0.75);
    if (!target) {
      this.goHome(card);
      return;
    }
    const [qid, s] = target;
    if (this.placed[qid]) {
      this.goHome(card);
      return;
    }
    if (fits(qid, card.id)) {
      card.placed = true;
      this.placed[qid] = card.id;
      card.c.disableInteractive();
      this.tweens.add({ targets: card.c, x: s.x, y: s.y, angle: Phaser.Math.Between(-4, 4), duration: 160, ease: 'Back.easeOut' });
      this.pin(s.x, s.y - CARD_H / 2 + 4, 25);
      this.drawThread(s.x, s.y - CARD_H / 2 + 4);
      audio.success();
      sparkle(this, s.x, s.y, 14);
      const lines = tl('board.right');
      this.say(lines[this.rightIdx++ % lines.length]);
      if (boardComplete(this.placed)) this.time.delayedCall(900, () => this.complete());
      return;
    }
    audio.boing();
    this.say(answersSomething(card.id, this.placed) ? t('board.wrong') : t('board.useless'));
    this.goHome(card);
  }

  private goHome(card: Card) {
    this.tweens.add({ targets: card.c, x: card.home.x, y: card.home.y, duration: 200, ease: 'Back.easeOut' });
  }

  /** Hilo rojo que cuelga un poco entre el alfiler de la tarjeta y el de la foto. Se dibuja creciendo. */
  private drawThread(x: number, y: number) {
    const from = new Phaser.Math.Vector2(x, y);
    const to = new Phaser.Math.Vector2(PHOTO.x, PHOTO.y - 58);
    const mid = new Phaser.Math.Vector2((x + to.x) / 2, Math.max(y, to.y) + 34);
    const curve = new Phaser.Curves.QuadraticBezier(from, mid, to);
    const done = { v: 0 };
    const prev = this.add.graphics().setDepth(5);
    this.tweens.add({
      targets: done,
      v: 1,
      duration: 420,
      onUpdate: () => {
        const pts = curve.getPoints(24).slice(0, Math.max(2, Math.round(done.v * 25)));
        prev.clear();
        prev.lineStyle(4, 0x6a1020, 0.6).strokePoints(pts.map((p) => ({ x: p.x + 1, y: p.y + 2 })));
        prev.lineStyle(3, THREAD, 1).strokePoints(pts);
      },
    });
  }

  private say(text: string) {
    this.feedback.setText(text);
    squash(this, this.feedback, 0.15);
  }

  // ---------- Contar la teoría ----------

  private complete() {
    state().setFlag('teoria_armada');
    const n = state().reward('tablero', 5);
    state().save();
    if (n) this.crystals.fly(n, PHOTO.x, PHOTO.y);
    for (const c of this.cards.filter((k) => !k.placed)) this.tweens.add({ targets: c.c, alpha: 0, y: c.c.y + 40, duration: 300, onComplete: () => c.c.destroy() });
    this.time.delayedCall(350, () => this.buildTell());
  }

  private buildTell() {
    const rec = canRecord({
      isSecureContext: window.isSecureContext,
      hasMediaDevices: !!navigator.mediaDevices?.getUserMedia,
      hasMediaRecorder: typeof MediaRecorder !== 'undefined',
    });
    const ui = this.add.container(0, 0).setDepth(60);
    this.tellUi = ui;
    this.say(rec ? t('board.tell') : t('board.tellNoRec'));
    const lumi = this.add.sprite(40, 350, 'chars', 'lumi/right_0').setScale(3).setOrigin(0.5, 1).play('lumi_idle_right');
    ui.add(lumi);
    if (rec) {
      let playBtn: Button | undefined;
      const toggle = () => {
        if (this.recorder?.state === 'recording') {
          this.recorder.stop();
          return;
        }
        void this.startRecording(
          () => recBtn.label?.setText(t('board.stop')),
          () => {
            recBtn.label?.setText(t('board.rec'));
            if (!playBtn) {
              playBtn = new Button(this, 320, 318, t('board.play'), () => this.playClip(), { fill: COLORS.mint, w: 140, depth: 61 });
              ui.add(playBtn);
            }
          },
        );
      };
      const recBtn: Button = new Button(this, 170, 318, t('board.rec'), toggle, { fill: COLORS.pink, w: 140, depth: 61 });
      ui.add(recBtn);
    }
    ui.add(new Button(this, 480, 318, t('board.done'), () => this.finish(), { fill: COLORS.gold, textColor: COLORS.ink, w: 140, depth: 61 }));
  }

  private async startRecording(onStart: () => void, onStop: () => void) {
    try {
      audio.stopMusic();
      this.stream ??= await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const r = new MediaRecorder(this.stream);
      this.recorder = r;
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        if (this.clipUrl) URL.revokeObjectURL(this.clipUrl);
        this.clipUrl = URL.createObjectURL(new Blob(chunks, { type: r.mimeType || 'audio/webm' }));
        this.say(t('board.recorded'));
        onStop();
      };
      r.start();
      onStart();
      this.say(t('board.recording'));
      this.time.delayedCall(MAX_REC_MS, () => r.state === 'recording' && r.stop());
    } catch {
      this.say(t('board.micDenied'));
    }
  }

  private playClip() {
    if (!this.clipUrl) return;
    this.player?.pause();
    this.player = new Audio(this.clipUrl);
    void this.player.play().catch(() => undefined);
  }

  private cleanupMedia() {
    if (this.recorder?.state === 'recording') this.recorder.stop();
    this.stream?.getTracks().forEach((tr) => tr.stop());
    this.stream = undefined;
    this.player?.pause();
    if (this.clipUrl) URL.revokeObjectURL(this.clipUrl);
    this.clipUrl = undefined;
    this.recorder = undefined;
  }

  // ---------- Cierre ----------

  private finish() {
    this.cleanupMedia();
    this.tellUi?.destroy();
    const s = state();
    s.addItem('fragmento');
    s.setFlag('caso_cerrado');
    s.save();
    audio.playMusic('hotel');
    const c = this.add.container(0, 0).setDepth(100);
    const shade = this.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.night, 0.92).setOrigin(0).setInteractive();
    const glow = this.add.image(GAME_W / 2, 130, 'glow').setTint(COLORS.pink).setAlpha(0.6).setScale(1.2).setBlendMode(Phaser.BlendModes.ADD);
    const shard = this.add.image(GAME_W / 2, 130, 'props', 'item_fragmento').setScale(0);
    const title = ptext(this, GAME_W / 2, 40, t('end.title'), { scale: 3, color: COLORS.pink, origin: [0.5, 0.5] });
    const frag = ptext(this, GAME_W / 2, 206, t('board.fragment'), { scale: 2, color: COLORS.gold, origin: [0.5, 0.5] });
    const body = ptext(this, GAME_W / 2, 238, t('board.fragmentBody'), { color: COLORS.cream, origin: [0.5, 0.5], maxWidth: 480, align: 'center' });
    const next = ptext(this, GAME_W / 2, 270, t('end.next'), { color: COLORS.mint, origin: [0.5, 0.5] });
    c.add([shade, glow, shard, title, frag, body, next]);
    this.tweens.add({ targets: shard, scale: 6, angle: 360, duration: 900, ease: 'Back.easeOut' });
    this.tweens.add({ targets: glow, alpha: 0.3, scale: 1.4, duration: 1200, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: shard, y: 122, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 900 });
    audio.success();
    this.time.delayedCall(500, () => sparkle(this, GAME_W / 2, 130, 40, undefined, 160, 101));
    const n = s.reward('caso_1', 10);
    if (n) this.crystals.setDepth(102).rain(n);
    this.time.delayedCall(1300, () => c.add(new Button(this, GAME_W / 2, 320, t('ui.map'), () => goTo(this, 'Map'), { icon: 'icon_mapa', fill: COLORS.pink, depth: 101 })));
  }
}
