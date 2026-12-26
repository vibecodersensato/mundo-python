import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    // Mantém a BootScene ativa em segundo plano como hospedeira segura do loader progressivo
    this.scene.launch('PreloadScene');
  }
}
