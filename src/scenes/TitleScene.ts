import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { t } from '../systems/strings';
import { ptext } from '../ui/text';
import { goTo, sparkle, twinkle } from '../ui/fx';
import { skyTexture } from './art/backdrops';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.cameras.main.fadeIn(300, 27, 16, 48);
    this.add.image(0, 0, skyTexture(this, 'sky', GAME_W, GAME_H)).setOrigin(0);
    const title = ptext(this, GAME_W / 2, 74, t('title.name'), { scale: 4, color: COLORS.pink, origin: [0.5, 0.5] });
    title.setDropShadow(3, 3, COLORS.ink, 1);
    this.tweens.add({ targets: title, y: 80, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    ptext(this, GAME_W / 2, 118, t('title.subtitle'), { color: COLORS.pinkSoft, origin: [0.5, 0.5] });

    const pul = this.add.sprite(GAME_W / 2 - 30, 250, 'chars', 'pulguita/down_0').setScale(4).play('pulguita_idle_down');
    const lumi = this.add.sprite(GAME_W / 2 + 46, 236, 'chars', 'lumi/left_0').setScale(3).play('lumi_idle_left');
    this.tweens.add({ targets: lumi, y: 228, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    void pul;
    const tap = ptext(this, GAME_W / 2, 330, t('title.tap'), { color: COLORS.gold, origin: [0.5, 0.5] });
    this.tweens.add({ targets: tap, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    this.time.addEvent({ delay: 400, loop: true, callback: () => twinkle(this, Phaser.Math.Between(20, GAME_W - 20), Phaser.Math.Between(10, 180)) });

    this.input.once('pointerup', () => {
      audio.unlock();
      audio.success();
      audio.playMusic('hotel');
      sparkle(this, GAME_W / 2, 250, 24);
      goTo(this, 'Map');
    });
  }
}
