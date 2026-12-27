import Phaser from 'phaser';
import './ui/tokens.css';
import { FIXED_STEP_HZ, GRAVITY } from './logic/physics.js';
import { registerServiceWorker } from './logic/pwa-register.js';
import { ViewportLayoutController } from './ui/viewport-layout.js';
import { BootScene } from './scenes/boot-scene.js';
import { GameOverScene } from './scenes/game-over-scene.js';
import { PreloadScene } from './scenes/preload-scene.js';
import { RoomZeroScene } from './scenes/room-zero-scene.js';
import { Stage22IntroScene } from './scenes/stage-22-intro-scene.js';
import { Stage22UnderwaterScene } from './scenes/stage-22-underwater-scene.js';
import { StartScreenScene } from './scenes/start-screen-scene.js';
import { TestStageScene } from './scenes/test-stage-scene.js';
import { UnderConstructionScene } from './scenes/under-construction-scene.js';
import { WorldMapScene } from './scenes/world-map-scene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 320,
  height: 180,
  backgroundColor: '#000000',
  pixelArt: true,
  roundPixels: true,
  fps: {
    limit: 60,
    smoothStep: true
  },
  render: {
    powerPreference: 'high-performance'
  },
  input: {
    gamepad: true
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: GRAVITY },
      fps: FIXED_STEP_HZ,
      fixedStep: true
    }
  },
  scene: [
    BootScene,
    PreloadScene,
    StartScreenScene,
    WorldMapScene,
    RoomZeroScene,
    Stage22IntroScene,
    Stage22UnderwaterScene,
    TestStageScene,
    UnderConstructionScene,
    GameOverScene
  ]
};

export const game = new Phaser.Game(config);

if (typeof window !== 'undefined') {
  new ViewportLayoutController({
    refreshScale: () => {
      if (game?.scale && typeof game.scale.refresh === 'function') {
        game.scale.refresh();
      }
    }
  });
  registerServiceWorker();
}
