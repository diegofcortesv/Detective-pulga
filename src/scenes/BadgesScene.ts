import Phaser from 'phaser';
import { COLORS, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { type Badge, BADGES, earnedBadges } from '../systems/badges';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { goTo, sparkle, squash } from '../ui/fx';
import { ptext } from '../ui/text';
import { skyTexture } from './art/backdrops';

const ROWS = { detective: 118, hacker: 236 };
const GAP = 94;

/** Vitrina de insignias: las ganadas brillan en dorado, las demás son siluetas que dicen cómo ganarlas. */
export class BadgesScene extends Phaser.Scene {
  private info!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('Badges');
  }

  create() {
    this.cameras.main.fadeIn(250, 27, 16, 48);
    this.add.image(0, 0, skyTexture(this, 'sky', GAME_W, 360)).setOrigin(0);
    this.add.rectangle(0, 0, GAME_W, 360, COLORS.night, 0.55).setOrigin(0);
    const earned = new Set(earnedBadges(state().data));
    ptext(this, GAME_W / 2, 26, t('badges.title'), { scale: 3, color: COLORS.pink, origin: [0.5, 0.5] });
    ptext(this, GAME_W / 2, 50, t('badges.count', { n: earned.size, t: BADGES.length }), { color: COLORS.gold, origin: [0.5, 0.5] });
    for (const group of ['detective', 'hacker'] as const) {
      const list = BADGES.filter((b) => b.group === group);
      ptext(this, 24, ROWS[group] - 46, t(`badges.${group}`), { color: group === 'detective' ? COLORS.pinkSoft : COLORS.mint, origin: [0, 0.5] });
      list.forEach((b, i) => this.medal(b, GAME_W / 2 + (i - (list.length - 1) / 2) * GAP, ROWS[group], earned.has(b.id)));
    }
    this.info = ptext(this, GAME_W / 2, 318, t('badges.tap'), { color: COLORS.cream, origin: [0.5, 0.5], maxWidth: 520, align: 'center' });
    new CrystalCounter(this);
    new Button(this, GAME_W - 34, 30, '', () => goTo(this, 'Map'), { icon: 'icon_mapa', w: 52, fill: COLORS.cream });
  }

  private medal(b: Badge, x: number, y: number, on: boolean) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(on ? COLORS.pink : 0x3a2a58, 1).fillTriangle(-16, -30, -4, -30, -12, -6).fillTriangle(16, -30, 4, -30, 12, -6);
    g.fillStyle(COLORS.ink, 1).fillCircle(0, 6, 33);
    g.fillStyle(on ? COLORS.gold : 0x4a3a68, 1).fillCircle(0, 6, 30);
    g.fillStyle(on ? 0xfff0b0 : 0x2e2048, 1).fillCircle(0, 6, 24);
    const icon = this.add.image(0, 6, b.atlas, b.frame);
    const s = 34 / Math.max(icon.width, icon.height);
    icon.setScale(Math.max(1, Math.floor(s * 2) / 2));
    if (!on) icon.setTintFill(0x5a4a7a);
    const name = ptext(this, 0, 50, on ? t(`badges.list.${b.id}.name`) : '???', { scale: 1, color: on ? COLORS.cream : COLORS.lilac, origin: [0.5, 0.5] });
    c.add([g, icon, name]);
    c.setSize(80, 96).setInteractive({ useHandCursor: true });
    if (on) this.tweens.add({ targets: icon, angle: { from: -4, to: 4 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    let down = false;
    c.on('pointerdown', () => (down = true));
    c.on('pointerout', () => (down = false));
    c.on('pointerup', () => {
      if (!down) return;
      down = false;
      squash(this, c, 0.1);
      const desc = t(`badges.list.${b.id}.desc`);
      if (on) {
        audio.crystal();
        sparkle(this, x, y, 10);
        this.info.setText(`${t(`badges.list.${b.id}.name`)}: ${desc}`);
      } else {
        audio.tap();
        this.info.setText(t('badges.locked', { d: desc }));
      }
    });
  }
}
