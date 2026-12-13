import Phaser from 'phaser';
import { CSS, FONT, GAME_H, GAME_W } from '../config';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.add
      .text(GAME_W / 2, GAME_H / 2, 'Detective Pulguita', { fontFamily: FONT, fontSize: '32px', color: CSS.pink })
      .setOrigin(0.5);
  }
}
