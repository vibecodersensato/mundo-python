import { LINES_PER_LIFE } from '../logic/stage-flow.js';

const HUD_X = 8;
const HUD_Y = 8;
const PORTRAIT_SIZE = 20;
const HP_BAR_X = HUD_X + PORTRAIT_SIZE + 1;
const HP_BAR_Y = HUD_Y + 2;
const HP_BAR_W = 68;
const HP_BAR_H = 9;
const CODE_BAR_X = HP_BAR_X;
const CODE_BAR_Y = HP_BAR_Y + HP_BAR_H + 2;
const CODE_BAR_W = 48;
const CODE_BAR_H = 5;

export class HealthHud {
  constructor(scene) {
    this.scene = scene;
    this.elements = [];

    // Fundo escuro + moldura dourada do retrato no canto superior esquerdo do jogo
    this.frameGfx = scene.add.graphics().setScrollFactor(0).setDepth(60);
    // Sombra escura
    this.frameGfx.fillStyle(0x181b27, 0.9);
    this.frameGfx.fillRect(HUD_X - 1, HUD_Y - 1, PORTRAIT_SIZE + 2, PORTRAIT_SIZE + 2);
    // Borda dourada do retrato
    this.frameGfx.fillStyle(0xf6b94e, 1);
    this.frameGfx.fillRect(HUD_X, HUD_Y, PORTRAIT_SIZE, PORTRAIT_SIZE);
    // Fundo interno do retrato
    this.frameGfx.fillStyle(0x202331, 1);
    this.frameGfx.fillRect(HUD_X + 2, HUD_Y + 2, PORTRAIT_SIZE - 4, PORTRAIT_SIZE - 4);

    // Moldura dourada da barra vermelha de vida (HP)
    this.frameGfx.fillStyle(0x181b27, 0.85);
    this.frameGfx.fillRect(HP_BAR_X - 1, HP_BAR_Y - 1, HP_BAR_W + 2, HP_BAR_H + 2);
    this.frameGfx.fillStyle(0xf6b94e, 1);
    this.frameGfx.fillRect(HP_BAR_X, HP_BAR_Y, HP_BAR_W, HP_BAR_H);
    this.frameGfx.fillStyle(0xeff0ff, 1);
    this.frameGfx.fillRect(HP_BAR_X, HP_BAR_Y + 2, HP_BAR_W - 2, HP_BAR_H - 4);

    // Moldura escura da barra azul fina de linhas de código (0-100)
    this.frameGfx.fillStyle(0x181b27, 0.9);
    this.frameGfx.fillRect(CODE_BAR_X - 1, CODE_BAR_Y - 1, CODE_BAR_W + 2, CODE_BAR_H + 2);
    this.frameGfx.fillStyle(0x434654, 1);
    this.frameGfx.fillRect(CODE_BAR_X, CODE_BAR_Y, CODE_BAR_W, CODE_BAR_H);
    this.frameGfx.fillStyle(0x202331, 1);
    this.frameGfx.fillRect(CODE_BAR_X, CODE_BAR_Y + 1, CODE_BAR_W - 1, CODE_BAR_H - 2);
    this.elements.push(this.frameGfx);

    // Retrato 8 bits do professor em textura leve 32x32 (evita redimensionar 512x512 no primeiro quadro)
    if (scene.textures.exists('logo-portrait')) {
      const smallKey = 'logo-portrait-32';
      if (!scene.textures.exists(smallKey)) {
        const src = scene.textures.get('logo-portrait').getSourceImage();
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(src, 0, 0, 32, 32);
        }
        scene.textures.addCanvas(smallKey, canvas);
      }
      this.portrait = scene.add
        .image(HUD_X + PORTRAIT_SIZE / 2, HUD_Y + PORTRAIT_SIZE / 2, smallKey)
        .setDisplaySize(PORTRAIT_SIZE - 4, PORTRAIT_SIZE - 4)
        .setScrollFactor(0)
        .setDepth(61);
      this.elements.push(this.portrait);
    }

    // Preenchimentos dinâmicos (vermelho HP + azul linhas)
    this.fillGfx = scene.add.graphics().setScrollFactor(0).setDepth(61);
    this.elements.push(this.fillGfx);

    // Contador claro de vidas ao lado direito da barra azul (retrato fica limpo)
    this.livesText = scene.add
      .text(CODE_BAR_X + CODE_BAR_W + 4, CODE_BAR_Y + CODE_BAR_H / 2, '×4', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7px',
        color: '#f6b94e',
        backgroundColor: '#181b27',
        padding: { x: 2, y: 1 }
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(62);
    this.elements.push(this.livesText);

    this.lastHp = -1;
    this.lastCode = -1;
    this.lastLives = -1;
    this.update({ hp: 100, maxHp: 100, lives: 4, codeLines: 0 });
  }

  update({ hp = 100, maxHp = 100, lives = 4, codeLines = 0 } = {}) {
    const safeMax = maxHp > 0 ? maxHp : 100;
    const clampedHp = Math.max(0, Math.min(safeMax, hp));
    const clampedCode = Math.max(0, Math.min(LINES_PER_LIFE, codeLines));

    if (
      clampedHp === this.lastHp &&
      clampedCode === this.lastCode &&
      lives === this.lastLives
    ) {
      return;
    }

    this.lastHp = clampedHp;
    this.lastCode = clampedCode;
    this.lastLives = lives;

    const hpInnerW = HP_BAR_W - 2;
    const hpW = Math.round((clampedHp / safeMax) * hpInnerW);
    const codeInnerW = CODE_BAR_W - 1;
    const codeW = Math.round((clampedCode / LINES_PER_LIFE) * codeInnerW);

    this.fillGfx.clear();
    if (hpW > 0) {
      this.fillGfx.fillStyle(0xff5449, 1);
      this.fillGfx.fillRect(HP_BAR_X, HP_BAR_Y + 2, hpW, 2);
      this.fillGfx.fillStyle(0xd9261c, 1);
      this.fillGfx.fillRect(HP_BAR_X, HP_BAR_Y + 4, hpW, HP_BAR_H - 6);
    }
    if (codeW > 0) {
      this.fillGfx.fillStyle(0x5e8bff, 1);
      this.fillGfx.fillRect(CODE_BAR_X, CODE_BAR_Y + 1, codeW, 1);
      this.fillGfx.fillStyle(0x2a5be0, 1);
      this.fillGfx.fillRect(CODE_BAR_X, CODE_BAR_Y + 2, codeW, CODE_BAR_H - 3);
    }

    this.livesText.setText(`×${lives}`);
  }

  destroy() {
    for (const el of this.elements) {
      if (el && typeof el.destroy === 'function') {
        el.destroy();
      }
    }
    this.elements = [];
  }
}
