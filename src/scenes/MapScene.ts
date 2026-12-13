import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { ptext } from '../ui/text';
import { goTo, sparkle, twinkle } from '../ui/fx';
import { SpeechBubble } from '../ui/SpeechBubble';
import { skyTexture } from './art/backdrops';
import { earnedBadges } from '../systems/badges';

const PORTALS = [
  { id: 'hotel', frame: 'portal_hotel', x: 150, open: true },
  { id: 'academia', frame: 'portal_academia', x: 320, open: false },
  { id: 'agencia', frame: 'portal_agencia', x: 490, open: false },
];

export class MapScene extends Phaser.Scene {
  private settings?: Phaser.GameObjects.Container;
  private pul!: Phaser.GameObjects.Sprite;

  constructor() {
    super('Map');
  }

  create() {
    this.cameras.main.fadeIn(300, 27, 16, 48);
    audio.playMusic('hotel');
    this.add.image(0, 0, skyTexture(this, 'sky', GAME_W, GAME_H)).setOrigin(0);
    // camino de baldosas entre portales
    const path = this.add.graphics();
    for (let x = 100; x < 560; x += 14) path.fillStyle(0xffc4e2, 0.8).fillRoundedRect(x, 262 + Math.sin(x / 40) * 4, 10, 6, 2);

    for (const p of PORTALS) {
      const glow = this.add.image(p.x, 168, 'glow').setScale(1.6).setTint(p.open ? 0xff6fb5 : 0x6a4fb0).setAlpha(p.open ? 0.6 : 0.25);
      this.tweens.add({ targets: glow, alpha: p.open ? 0.9 : 0.35, scale: 1.75, duration: 1200, yoyo: true, repeat: -1 });
      const img = this.add.sprite(p.x, 170, 'props', p.frame).setScale(2).setInteractive({ useHandCursor: true });
      if (!p.open) {
        img.setTint(0x9a8ab0);
        this.add.image(p.x, 178, 'props', 'candado').setScale(3);
      } else {
        this.time.addEvent({ delay: 500, loop: true, callback: () => img.setFrame(img.frame.name === p.frame ? `${p.frame}_spin` : p.frame) });
      }
      ptext(this, p.x, 236, t(`map.${p.id}`), { origin: [0.5, 0], maxWidth: 168, align: 'center', color: p.open ? COLORS.pinkSoft : 0xb9a2f4 });
      img.on('pointerup', () => this.tapPortal(p, img));
    }

    this.pul = this.add.sprite(320, 312, 'chars', 'pulguita/down_0').setScale(2).play('pulguita_idle_down');
    this.add.sprite(352, 300, 'chars', 'lumi/left_0').setScale(2).play('lumi_idle_left');

    new CrystalCounter(this);
    new Button(this, 106, GAME_H - 34, t('map.den'), () => goTo(this, 'Den'), { icon: 'icon_casa', fill: COLORS.lilac });
    const badgeBtn = new Button(this, GAME_W - 106, GAME_H - 34, t('map.badges'), () => goTo(this, 'Badges'), { icon: 'icon_medalla', fill: COLORS.gold, textColor: COLORS.ink });
    this.announceBadges(badgeBtn);
    new Button(this, GAME_W - 34, 30, '', () => this.openSettings(), { icon: 'icon_engranaje', w: 52, fill: COLORS.cream });
    this.time.addEvent({ delay: 500, loop: true, callback: () => twinkle(this, Phaser.Math.Between(20, GAME_W - 20), Phaser.Math.Between(10, 120)) });
  }

  /** Insignias ganadas desde la última visita al mapa: brillo en el botón y aviso de Lumi. */
  private announceBadges(btn: Button) {
    const s = state();
    const fresh = earnedBadges(s.data).filter((id) => !s.flag(`insignia_${id}`));
    if (!fresh.length) return;
    for (const id of fresh) s.setFlag(`insignia_${id}`);
    s.save();
    this.time.delayedCall(500, () => {
      audio.success();
      sparkle(this, btn.x, btn.y, 24);
      this.tweens.add({ targets: btn, scale: 1.12, duration: 260, yoyo: true, repeat: 3 });
      new SpeechBubble(this, t('badges.new'), { x: btn.x - 20, y: btn.y - 40 }, { voice: 'lumi' });
    });
  }

  private tapPortal(p: (typeof PORTALS)[number], img: Phaser.GameObjects.Sprite) {
    if (this.settings) return;
    if (!p.open) {
      audio.boing();
      this.tweens.add({ targets: img, x: p.x + 4, duration: 50, yoyo: true, repeat: 3, onComplete: () => img.setX(p.x) });
      new SpeechBubble(this, t('map.locked'), { x: p.x, y: 120 }, { voice: 'lumi' });
      return;
    }
    audio.open();
    sparkle(this, p.x, 170, 24);
    this.pul.play('pulguita_walk_up');
    this.tweens.add({ targets: this.pul, x: p.x, y: 236, duration: 600, onComplete: () => goTo(this, 'Reception') });
  }

  private openSettings() {
    if (this.settings) return;
    const s = state();
    const shade = this.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.ink, 0.8).setOrigin(0).setInteractive();
    const card = this.add.graphics();
    card.fillStyle(COLORS.ink, 1).fillRoundedRect(GAME_W / 2 - 184, 40, 368, 280, 18);
    card.fillStyle(0x3a2260, 1).fillRoundedRect(GAME_W / 2 - 180, 44, 360, 272, 16);
    const title = ptext(this, GAME_W / 2, 70, t('ui.settings'), { scale: 3, color: COLORS.pink, origin: [0.5, 0.5] });
    const soundLabel = () => `${t('ui.sound')}: ${s.data.settings.sound ? t('ui.on') : t('ui.off')}`;
    const scareLabel = () => `${t('ui.scare')}: ${s.data.settings.scare === 'suave' ? t('ui.scareSoft') : t('ui.scareNormal')}`;
    const sound: Button = new Button(this, GAME_W / 2, 124, soundLabel(), () => {
      s.data.settings.sound = !s.data.settings.sound;
      s.save();
      audio.setEnabled(s.data.settings.sound);
      sound.label?.setText(soundLabel());
    }, { w: 300, fill: COLORS.lilac });
    const scare: Button = new Button(this, GAME_W / 2, 184, scareLabel(), () => {
      s.data.settings.scare = s.data.settings.scare === 'suave' ? 'normal' : 'suave';
      s.save();
      audio.softScares = s.data.settings.scare === 'suave';
      scare.label?.setText(scareLabel());
    }, { w: 300, fill: COLORS.lilac });
    let armed = false;
    const reset: Button = new Button(this, GAME_W / 2, 244, t('ui.reset'), () => {
      if (!armed) {
        armed = true;
        reset.label?.setText(t('ui.resetConfirm'));
        return;
      }
      s.reset();
      this.scene.restart();
    }, { w: 300, fill: COLORS.cream });
    const close = new Button(this, GAME_W / 2, 296, t('ui.close'), () => {
      this.settings?.destroy();
      this.settings = undefined;
    }, { fill: COLORS.pink });
    this.settings = this.add.container(0, 0, [shade, card, title, sound, scare, reset, close]).setDepth(9800);
  }
}
