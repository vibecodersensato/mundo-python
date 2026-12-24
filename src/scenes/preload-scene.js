import Phaser from 'phaser';
import { showLoadError } from '../ui/error-overlay.js';

const BACKGROUND_LAYERS = [
  ['bg-ceu', 'assets/images/fase1/fundo/fundo-0-ceu.png'],
  ['bg-nuvens', 'assets/images/fase1/fundo/fundo-1-nuvens.png'],
  ['bg-montanha', 'assets/images/fase1/fundo/fundo-2-montanha.png'],
  ['bg-floresta', 'assets/images/fase1/fundo/fundo-3-floresta.png'],
  ['bg-arvores', 'assets/images/fase1/fundo/fundo-4-arvores.png']
];

const TERRAIN_AND_BLOCKS = [
  ['tileset-chao', 'assets/images/fase1/terreno/tileset-chao-16x16.png'],
  ['plataforma-bloco', 'assets/images/fase1/terreno/plataforma-bloco.png'],
  ['plataforma-grande', 'assets/images/fase1/terreno/plataforma-grande.png'],
  ['plataforma-media-dir', 'assets/images/fase1/terreno/plataforma-media-dir.png'],
  ['plataforma-media-esq', 'assets/images/fase1/terreno/plataforma-media-esq.png'],
  ['bloco-comum', 'assets/images/blocos/fase1/bloco-pedra.png'],
  ['bloco-entrada', 'assets/images/blocos/fase1/bloco-item-cheio.png'],
  ['bloco-fixo', 'assets/images/blocos/fase1/bloco-item-vazio.png']
];

const CHARACTER_SHEETS = [
  { key: 'personagem-bug-software', habitat: 'terrestre' },
  { key: 'personagem-elefante-php', habitat: 'terrestre' },
  { key: 'personagem-carangueijo-rust', habitat: 'terrestre' },
  { key: 'personagem-gopher-go', habitat: 'terrestre' },
  { key: 'personagem-cobra-amarela-python', habitat: 'terrestre' },
  { key: 'personagem-cobra-azul-python', habitat: 'terrestre' },
  { key: 'personagem-gato-github', habitat: 'terrestre' },
  { key: 'personagem-pato-borracha', habitat: 'anfibio' },
  { key: 'personagem-baleia-docker', habitat: 'aquatico' },
  { key: 'personagem-golfinho-mysql', habitat: 'aquatico' }
];

const ITEM_SHEETS = [
  { key: 'item-caneca', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-codigo', frameWidth: 24, frameHeight: 24, frameRate: 14 },
  { key: 'item-cracha', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-estrela', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-pendrive', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-teclado', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-tecla-teclado', frameWidth: 16, frameHeight: 16, frameRate: 16 }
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

    this.load.image('logo-portrait', 'assets/logo.png');

    this.load.spritesheet('professor', 'assets/images/professor.png', {
      frameWidth: 24,
      frameHeight: 32
    });

    this.load.spritesheet('professor-acoes', 'assets/images/professor-acoes.png', {
      frameWidth: 32,
      frameHeight: 32
    });

    this.load.spritesheet(
      'professor-acoes-extra',
      'assets/images/professor-acoes-extra.png',
      {
        frameWidth: 32,
        frameHeight: 32
      }
    );

    for (const [key, path] of BACKGROUND_LAYERS) {
      this.load.image(key, path);
    }

    for (const [key, path] of TERRAIN_AND_BLOCKS) {
      this.load.image(key, path);
    }

    for (const { key } of CHARACTER_SHEETS) {
      this.load.spritesheet(key, `assets/images/personagens/${key}.png`, {
        frameWidth: 32,
        frameHeight: 32
      });
    }

    for (const { key, frameWidth, frameHeight } of ITEM_SHEETS) {
      this.load.spritesheet(key, `assets/images/itens/${key}.png`, {
        frameWidth,
        frameHeight
      });
    }

    this.load.spritesheet(
      'mundo-1-chefe-erro-sintaxe',
      'assets/images/mundo-1-chefe-erro-sintaxe.png',
      {
        frameWidth: 48,
        frameHeight: 48
      }
    );

    this.load.spritesheet(
      'item-bandeira-checkpoint',
      'assets/images/itens/item-bandeira-checkpoint.png',
      {
        frameWidth: 32,
        frameHeight: 32
      }
    );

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

    // Ações especiais do professor (professor-acoes.png, 6x4 quadros 32x32)
    const professorExtraAnims = [
      { key: 'professor-trip', start: 0, end: 5, frameRate: 10, repeat: 0 },
      { key: 'professor-knockback', start: 6, end: 11, frameRate: 10, repeat: 0 },
      { key: 'professor-teeter', start: 12, end: 17, frameRate: 11, repeat: 0 },
      { key: 'professor-celebrate', start: 18, end: 21, frameRate: 7, repeat: 0 }
    ];
    for (const cfg of professorExtraAnims) {
      if (!this.anims.exists(cfg.key)) {
        this.anims.create({
          key: cfg.key,
          frames: this.anims.generateFrameNumbers('professor-acoes', {
            start: cfg.start,
            end: cfg.end
          }),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    // Ações extras de derrota e ócio (professor-acoes-extra.png, 6x4 quadros 32x32)
    const professorExtra2Anims = [
      { key: 'professor-die', frames: [0, 1, 2, 3, 4, 5], frameRate: 6, repeat: 0 },
      { key: 'professor-laptop-enter', frames: [6, 7, 8, 9], frameRate: 6, repeat: 0 },
      { key: 'professor-laptop-loop', frames: [9, 10, 11, 10], frameRate: 3.5, repeat: -1 },
      { key: 'professor-dance', frames: [12, 13, 14, 15, 16, 17], frameRate: 8, repeat: -1 },
      { key: 'professor-sleep-enter', frames: [18, 19, 20], frameRate: 5, repeat: 0 },
      { key: 'professor-sleep-loop', frames: [21, 22, 23, 22], frameRate: 2.5, repeat: -1 }
    ];
    for (const cfg of professorExtra2Anims) {
      if (!this.anims.exists(cfg.key)) {
        this.anims.create({
          key: cfg.key,
          frames: cfg.frames.map((frame) => ({
            key: 'professor-acoes-extra',
            frame
          })),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    for (const { key } of CHARACTER_SHEETS) {
      if (!this.anims.exists(`${key}-idle`)) {
        this.anims.create({
          key: `${key}-idle`,
          frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }),
          frameRate: 6,
          repeat: -1
        });
      }
      if (!this.anims.exists(`${key}-walk`)) {
        this.anims.create({
          key: `${key}-walk`,
          frames: this.anims.generateFrameNumbers(key, { start: 6, end: 11 }),
          frameRate: 8,
          repeat: -1
        });
      }
    }

    // Caranguejo com garras levantadas (quadros 13 e 14 da linha 3)
    if (!this.anims.exists('personagem-carangueijo-rust-guard')) {
      this.anims.create({
        key: 'personagem-carangueijo-rust-guard',
        frames: this.anims.generateFrameNumbers('personagem-carangueijo-rust', {
          start: 13,
          end: 14
        }),
        frameRate: 5,
        repeat: -1
      });
    }

    // Animações do chefe Erro de Sintaxe (6x4 quadros 48x48)
    const bossAnims = [
      { key: 'chefe-erro-sintaxe-fechado', start: 0, end: 5, frameRate: 8, repeat: -1 },
      { key: 'chefe-erro-sintaxe-abrindo', start: 6, end: 11, frameRate: 7, repeat: 0 },
      { key: 'chefe-erro-sintaxe-aberto', start: 12, end: 17, frameRate: 8, repeat: -1 },
      { key: 'chefe-erro-sintaxe-atingido', start: 18, end: 23, frameRate: 9, repeat: -1 }
    ];
    for (const cfg of bossAnims) {
      if (!this.anims.exists(cfg.key)) {
        this.anims.create({
          key: cfg.key,
          frames: this.anims.generateFrameNumbers('mundo-1-chefe-erro-sintaxe', {
            start: cfg.start,
            end: cfg.end
          }),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    // Animações de rotação contínua dos itens e da tecla lançada (8 quadros)
    for (const { key, frameRate } of ITEM_SHEETS) {
      if (!this.anims.exists(`${key}-spin`)) {
        this.anims.create({
          key: `${key}-spin`,
          frames: this.anims.generateFrameNumbers(key, { start: 0, end: 7 }),
          frameRate,
          repeat: -1
        });
      }
    }

    // Bandeira de checkpoint (6x3 quadros 32x32): sobe (0..5) e balança em loop (6..17)
    if (!this.anims.exists('bandeira-checkpoint-subir')) {
      this.anims.create({
        key: 'bandeira-checkpoint-subir',
        frames: this.anims.generateFrameNumbers('item-bandeira-checkpoint', {
          start: 0,
          end: 5
        }),
        frameRate: 10,
        repeat: 0
      });
    }
    if (!this.anims.exists('bandeira-checkpoint-balancar')) {
      this.anims.create({
        key: 'bandeira-checkpoint-balancar',
        frames: this.anims.generateFrameNumbers('item-bandeira-checkpoint', {
          start: 6,
          end: 17
        }),
        frameRate: 8,
        repeat: -1
      });
    }
  }
}
