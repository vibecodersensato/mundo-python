import Phaser from 'phaser';
import { preloadWaterfallAssets } from '../objects/waterfall.js';
import { showLoadError } from '../ui/error-overlay.js';
import { preloadWorldMapAssets } from './world-map-scene.js';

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
  { key: 'item-codigo', frameWidth: 24, frameHeight: 24, frameRate: 14, endFrame: 11 },
  { key: 'item-cracha', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-estrela', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-framboesa', frameWidth: 24, frameHeight: 24, frameRate: 12, endFrame: 11 },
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
    this.createLoadingBar();

    this.load.on('progress', (value) => {
      this.updateLoadingBar(value);
    });

    this.load.on('loaderror', (file) => {
      this.hasLoadError = true;
      showLoadError(
        `Não foi possível carregar o recurso "${file?.key || 'desconhecido'}". Clique em recarregar para tentar novamente.`
      );
    });

    this.load.image('logo-portrait', 'assets/logo.png');
    this.load.image('titulo-mundo-python', 'assets/images/titulo-mundo-python.png');
    this.load.image('mapa-mundo', 'assets/images/mapa/mapa-mundo.webp');
    this.load.image('mapa-professor-pequeno', 'assets/images/mapa/professor-pequeno.png');
    this.load.image('mapa-icones', 'assets/images/mapa/mapa-icones.png');
    this.load.image('fase-0-cenario', 'assets/images/fase0/fase-0-cenario.jpeg');
    this.load.image(
      'fase-0-cenario-apagado',
      'assets/images/fase0/fase-0-cenario-apagado.jpeg'
    );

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

    this.load.spritesheet(
      'professor-fantasma',
      'assets/images/professor-fantasma.png',
      {
        frameWidth: 32,
        frameHeight: 48
      }
    );

    this.load.spritesheet(
      'professor-nadando',
      'assets/images/professor-nadando.png',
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
      'mundo-2-chefe-laco-infinito',
      'assets/images/mundo-2-chefe-laco-infinito.png',
      {
        frameWidth: 48,
        frameHeight: 48
      }
    );

    this.load.spritesheet(
      'alavanca-break',
      'assets/images/fase2-sub/alavanca-break.png',
      {
        frameWidth: 32,
        frameHeight: 32
      }
    );

    this.load.spritesheet(
      'item-bandeira-checkpoint',
      'assets/images/itens/item-bandeira-checkpoint.png',
      {
        frameWidth: 32,
        frameHeight: 48
      }
    );

    this.load.image('item-bloqueio', 'assets/images/itens/item-bloqueio.png');

    for (const name of SCENERY_SPRITES) {
      this.load.image(name, `assets/images/fase1/cenario/${name}.png`);
    }

    this.load.json('mundo-1-fase-1-raw', 'assets/maps/mundo-1-fase-1.json');
    this.load.tilemapTiledJSON('mundo-1-fase-1', 'assets/maps/mundo-1-fase-1.json');
    this.load.json('mundo-1-fase-2-raw', 'assets/maps/mundo-1-fase-2.json');
    this.load.tilemapTiledJSON('mundo-1-fase-2', 'assets/maps/mundo-1-fase-2.json');
    this.load.json('mundo-2-fase-1-raw', 'assets/maps/mundo-2-fase-1.json');
    this.load.tilemapTiledJSON('mundo-2-fase-1', 'assets/maps/mundo-2-fase-1.json');
    this.load.json('fase-teste-raw', 'assets/maps/fase-teste.json');
    this.load.tilemapTiledJSON('fase-teste', 'assets/maps/fase-teste.json');

    preloadWaterfallAssets(this);

    this.load.image('sub-oceano', 'assets/images/fase2-sub/oceano.png');
    this.load.image('sub-ruinas', 'assets/images/fase2-sub/ruinas.png');
    this.load.image('sub-corais', 'assets/images/fase2-sub/corais.png');
    this.load.image('sub-chao', 'assets/images/fase2-sub/chao.png');
    this.load.image('sub-plataforma-1', 'assets/images/fase2-sub/plataforma-1.png');
    this.load.image('sub-plataforma-2', 'assets/images/fase2-sub/plataforma-2.png');
    this.load.image('sub-plataforma-3', 'assets/images/fase2-sub/plataforma-3.png');
    this.load.image('sub-plataforma-4', 'assets/images/fase2-sub/plataforma-4.png');
  }

  createLoadingBar() {
    const cx = 160;
    const cy = 92;
    const barW = 168;
    const barH = 12;

    this.loadTitle = this.add
      .text(cx, cy - 26, 'MUNDO PYTHON', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '10px',
        color: '#f6b94e'
      })
      .setOrigin(0.5);

    this.loadLabel = this.add
      .text(cx, cy - 11, 'Carregando... 0%', {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: '8px',
        color: '#c4c5d6'
      })
      .setOrigin(0.5);

    this.loadTrack = this.add.graphics();
    this.loadTrack.fillStyle(0x202331, 1);
    this.loadTrack.fillRect(cx - barW / 2, cy, barW, barH);
    this.loadTrack.lineStyle(2, 0xf6b94e, 1);
    this.loadTrack.strokeRect(cx - barW / 2, cy, barW, barH);

    this.loadFill = this.add.graphics();
    this.loadBarRect = { x: cx - barW / 2 + 2, y: cy + 2, w: barW - 4, h: barH - 4 };
  }

  updateLoadingBar(value) {
    if (!this.loadFill || !this.loadBarRect) {
      return;
    }
    const clamped = Math.max(0, Math.min(1, value));
    const fillW = Math.round(this.loadBarRect.w * clamped);
    this.loadFill.clear();
    if (fillW > 0) {
      this.loadFill.fillStyle(0xf6b94e, 1);
      this.loadFill.fillRect(this.loadBarRect.x, this.loadBarRect.y, fillW, this.loadBarRect.h);
    }
    if (this.loadLabel) {
      this.loadLabel.setText(`Carregando... ${Math.round(clamped * 100)}%`);
    }
  }

  warmPortraitTexture() {
    const smallKey = 'logo-portrait-32';
    if (!this.textures.exists('logo-portrait') || this.textures.exists(smallKey)) {
      return;
    }
    const src = this.textures.get('logo-portrait').getSourceImage();
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, 0, 0, 32, 32);
    }
    this.textures.addCanvas(smallKey, canvas);
  }

  destroyLoadingBar() {
    if (this.loadTitle) this.loadTitle.destroy();
    if (this.loadLabel) this.loadLabel.destroy();
    if (this.loadTrack) this.loadTrack.destroy();
    if (this.loadFill) this.loadFill.destroy();
  }

  create() {
    if (this.hasLoadError) {
      return;
    }

    this.updateLoadingBar(1);
    if (this.loadLabel) {
      this.loadLabel.setText('Preparando fase...');
    }

    this.registerAnimations();
    this.warmPortraitTexture();
    preloadWorldMapAssets();

    const startStage = () => {
      if (this.hasLoadError || !this.scene.isActive('PreloadScene')) {
        return;
      }
      this.destroyLoadingBar();
      this.scene.start('StartScreenScene');
    };

    // Aguarda fontes locais (com limite curto para nunca travar offline) e um breve respiro de GPU
    const fontsPromise =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready,
            new Promise((resolve) => setTimeout(resolve, 400))
          ])
        : Promise.resolve();

    fontsPromise.then(() => {
      this.time.delayedCall(120, startStage);
    });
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
      { key: 'professor-laptop-enter', frames: [6, 7, 8, 10], frameRate: 6, repeat: 0 },
      { key: 'professor-laptop-loop', frames: [10, 9, 10, 11], frameRate: 5, repeat: -1 },
      { key: 'professor-dance', frames: [12, 13, 14, 15, 16, 17], frameRate: 8, repeat: -1 },
      { key: 'professor-sleep-enter', frames: [18, 19, 20], frameRate: 5, repeat: 0 },
      { key: 'professor-sleep-loop', frames: [21, 22, 23, 22], frameRate: 2.5, repeat: -1 }
    ];
    if (!this.anims.exists('professor-fantasma-subir')) {
      this.anims.create({
        key: 'professor-fantasma-subir',
        frames: this.anims.generateFrameNumbers('professor-fantasma', { start: 0, end: 5 }),
        frameRate: 9,
        repeat: -1
      });
    }
    if (!this.anims.exists('professor-swim')) {
      this.anims.create({
        key: 'professor-swim',
        frames: this.anims.generateFrameNumbers('professor-nadando', { start: 0, end: 5 }),
        frameRate: 8,
        repeat: -1
      });
    }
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

    // Animações do chefe Laço Infinito (6x4 quadros 48x48)
    const boss2Anims = [
      { key: 'chefe-laco-girando', start: 0, end: 5, frameRate: 10, repeat: -1 },
      { key: 'chefe-laco-ataque', start: 6, end: 11, frameRate: 10, repeat: 0 },
      { key: 'chefe-laco-tonto', start: 12, end: 17, frameRate: 8, repeat: -1 },
      { key: 'chefe-laco-atingido', start: 18, end: 23, frameRate: 10, repeat: 0 }
    ];
    for (const cfg of boss2Anims) {
      if (!this.anims.exists(cfg.key)) {
        this.anims.create({
          key: cfg.key,
          frames: this.anims.generateFrameNumbers('mundo-2-chefe-laco-infinito', {
            start: cfg.start,
            end: cfg.end
          }),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    // Animações de rotação contínua dos itens e da tecla lançada
    for (const { key, frameRate, endFrame = 7 } of ITEM_SHEETS) {
      if (!this.anims.exists(`${key}-spin`)) {
        this.anims.create({
          key: `${key}-spin`,
          frames: this.anims.generateFrameNumbers(key, { start: 0, end: endFrame }),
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
