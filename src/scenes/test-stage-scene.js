import Phaser from 'phaser';

export class TestStageScene extends Phaser.Scene {
  constructor() {
    super('TestStageScene');
  }

  create() {
    this.cameras.main.setBackgroundColor('#181b27');
  }
}
