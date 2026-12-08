import Phaser from 'phaser';
import GameScene from './scenes/GameScene.js';
import { STAGE } from './shared/tuning.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: STAGE.VIEW_W,
  height: STAGE.VIEW_H,
  parent: 'game-container',
  backgroundColor: '#14101c',
  pixelArt: true,
  disableVisibilityChange: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [GameScene]
});
window.__game = game; // handy for headless checks
