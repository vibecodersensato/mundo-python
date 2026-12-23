import Phaser from 'phaser';
import { showLoadError } from '../ui/error-overlay.js';

const BACKGROUND_LAYERS = [
  ['bg-ceu', 'assets/images/fase1/fundo/fundo-0-ceu.png'],
  ['bg-nuvens', 'assets/images/fase1/fundo/fundo-1-nuvens.png'],
  ['bg-montanha', 'assets/images/fase1/fundo/fundo-2-montanha.png'],
  ['bg-floresta', 'assets/images/fase1/fundo/fundo-3-floresta.png'],
  ['bg-arvores', 'assets/images/fase1/fundo/fundo-4-arvores.png']
];

const TERRAIN_AND_ITEMS = [
  ['tileset-chao', 'assets/images/fase1/terreno/tileset-chao-16x16.png'],
  ['plataforma-bloco', 'assets/images/fase1/terreno/plataforma-bloco.png'],
  ['plataforma-grande', 'assets/images/fase1/terreno/plataforma-grande.png'],
  ['plataforma-media-dir', 'assets/images/fase1/terreno/plataforma-media-dir.png'],
  ['plataforma-media-esq', 'assets/images/fase1/terreno/plataforma-media-esq.png'],
  ['bloco-comum', 'assets/images/fase1/itens/bloco-tijolo-fruta.png'],
  ['bloco-entrada', 'assets/images/fase1/itens/bloco-interrogacao.png'],
  ['bloco-fixo', 'assets/images/fase1/itens/bloco-dourado.png'],
  ['item-linha', 'assets/images/fase1/itens/item-moeda.png'],
  ['item-cafe', 'assets/images/fase1/itens/item-estrela.png']
];

const SCENERY_SPRITES = [
  'arbusto',
  'arvore-grande',
  'cipo-arco',
  'cipo-esq',
  'cipo-topo',
  'cogumelos',
  'pedra-grande',
  'pedra-media',
  'pedra-pequena',
  'placa-seta',
  'samambaia',
  'toco-arvore',
  'tronco-caido'
];

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
    this.hasLoadError = false;
  }

  preload() {
    this.load.on('loaderror', (file) => {
      this.hasLoadError = true;
      showLoadError(
        `Não foi possível carregar o recurso "${file?.key || 'desconhecido'}". Clique em recarregar para tentar novamente.`
      );
    });

    this.load.spritesheet('professor', 'assets/images/professor.png', {
      frameWidth: 24,
      frameHeight: 32
    });

    for (const [key, path] of BACKGROUND_LAYERS) {
      this.load.image(key, path);
    }

    for (const [key, path] of TERRAIN_AND_ITEMS) {
      this.load.image(key, path);
    }

    for (const name of SCENERY_SPRITES) {
      this.load.image(name, `assets/images/fase1/cenario/${name}.png`);
    }

    this.load.json('fase-teste-raw', 'assets/maps/fase-teste.json');
    this.load.tilemapTiledJSON('fase-teste', 'assets/maps/fase-teste.json');
  }

  create() {
    if (this.hasLoadError) {
      return;
    }

    this.registerAnimations();
    this.scene.start('TestStageScene');
  }

  registerAnimations() {
    if (!this.anims.exists('professor-idle')) {
      this.anims.create({
        key: 'professor-idle',
        frames: this.anims.generateFrameNumbers('professor', { start: 0, end: 3 }),
        frameRate: 6,
        repeat: -1
      });
    }

    if (!this.anims.exists('professor-walk')) {
      this.anims.create({
        key: 'professor-walk',
        frames: this.anims.generateFrameNumbers('professor', { start: 6, end: 11 }),
        frameRate: 10,
        repeat: -1
      });
    }

    if (!this.anims.exists('professor-run')) {
      this.anims.create({
        key: 'professor-run',
        frames: this.anims.generateFrameNumbers('professor', { start: 6, end: 11 }),
        frameRate: 16,
        repeat: -1
      });
    }

    if (!this.anims.exists('professor-jump')) {
      this.anims.create({
        key: 'professor-jump',
        frames: [{ key: 'professor', frame: 13 }],
        frameRate: 1,
        repeat: 0
      });
    }

    if (!this.anims.exists('professor-fall')) {
      this.anims.create({
        key: 'professor-fall',
        frames: [{ key: 'professor', frame: 14 }],
        frameRate: 1,
        repeat: 0
      });
    }
  }
}
