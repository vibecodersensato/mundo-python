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

const AMMO_Y = CODE_BAR_Y + CODE_BAR_H + 6;
const TIMER_X = 160;
const TIMER_Y = 12;
const PAUSE_BTN_X = 303;
const PAUSE_BTN_Y = 13;
const RIGHT_COL_X = 290;

export class HealthHud {
  constructor(
    scene,
    { onTogglePause, showTimer = true, showStageCounters = true } = {}
  ) {
    this.scene = scene;
    this.elements = [];
    this.showTimer = Boolean(showTimer);
    this.showStageCounters = Boolean(showStageCounters);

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
    this.frameGfx.fillStyle(0x000000, 1);
    this.frameGfx.fillRect(HP_BAR_X, HP_BAR_Y + 2, HP_BAR_W - 2, HP_BAR_H - 4);

    // Moldura escura da barra azul fina de linhas de código (0-100%)
    this.frameGfx.fillStyle(0x181b27, 0.9);
    this.frameGfx.fillRect(CODE_BAR_X - 1, CODE_BAR_Y - 1, CODE_BAR_W + 2, CODE_BAR_H + 2);
    this.frameGfx.fillStyle(0x434654, 1);
    this.frameGfx.fillRect(CODE_BAR_X, CODE_BAR_Y, CODE_BAR_W, CODE_BAR_H);
    this.frameGfx.fillStyle(0x202331, 1);
    this.frameGfx.fillRect(CODE_BAR_X, CODE_BAR_Y + 1, CODE_BAR_W - 1, CODE_BAR_H - 2);
    this.elements.push(this.frameGfx);

    // Retrato 8 bits do professor em textura leve 32x32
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

    // Contador claro de vidas ao lado direito da barra azul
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

    // Quantidade de teclas abaixo da barra azul (aparece só quando keyboardAmmo > 0)
    if (scene.textures.exists('item-tecla-teclado')) {
      this.ammoIcon = scene.add
        .image(CODE_BAR_X + 5, AMMO_Y, 'item-tecla-teclado', 0)
        .setDisplaySize(10, 10)
        .setScrollFactor(0)
        .setDepth(62)
        .setVisible(false);
      this.elements.push(this.ammoIcon);
    }
    this.ammoText = scene.add
      .text(CODE_BAR_X + 12, AMMO_Y, '', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6px',
        color: '#eff0ff',
        backgroundColor: '#181b27',
        padding: { x: 2, y: 1 }
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(62)
      .setVisible(false);
    this.elements.push(this.ammoText);

    // Indicador discreto de combo/café logo abaixo da barra azul quando não conflitar
    this.statusText = scene.add
      .text(HUD_X, AMMO_Y + 11, '', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6px',
        color: '#f6b94e',
        backgroundColor: '#181b27',
        padding: { x: 2, y: 1 }
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(62)
      .setVisible(false);
    this.elements.push(this.statusText);

    // Tempo restante centralizado no topo em camada HTML fixa (zero tremor ao mover a câmera)
    this.timerOverlayEl = null;
    this.timerText = null;
    if (this.showTimer) {
      if (typeof document !== 'undefined') {
        const staleTimer = document.getElementById('hud-timer-overlay');
        if (staleTimer) {
          staleTimer.remove();
        }
        const timerEl = document.createElement('div');
        timerEl.id = 'hud-timer-overlay';
        timerEl.textContent = '300';
        timerEl.style.position = 'fixed';
        timerEl.style.top = 'clamp(6px, 2.2vh, 18px)';
        timerEl.style.left = '50%';
        timerEl.style.transform = 'translate3d(-50%, 0, 0)';
        timerEl.style.fontFamily = '"Press Start 2P", monospace';
        timerEl.style.fontSize = 'clamp(10px, 2.6vh, 20px)';
        timerEl.style.lineHeight = '1';
        timerEl.style.color = '#f6b94e';
        timerEl.style.textShadow =
          '-2px 0 #181b27, 2px 0 #181b27, 0 -2px #181b27, 0 2px #181b27, 2px 2px #181b27';
        timerEl.style.fontVariantNumeric = 'tabular-nums';
        timerEl.style.letterSpacing = '1px';
        timerEl.style.pointerEvents = 'none';
        timerEl.style.userSelect = 'none';
        timerEl.style.zIndex = '18';
        timerEl.style.willChange = 'transform';
        const root = document.getElementById('app') || document.body;
        root.appendChild(timerEl);
        this.timerOverlayEl = timerEl;
      } else {
        this.timerText = scene.add
          .text(TIMER_X, TIMER_Y, '300', {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '8px',
            color: '#f6b94e',
            stroke: '#181b27',
            strokeThickness: 3
          })
          .setOrigin(0.5, 0.5)
          .setScrollFactor(0)
          .setDepth(62);
        this.elements.push(this.timerText);
      }
    }

    // Canto superior direito: pontos, pendrives e botão de pausa
    this.pointsText = scene.add
      .text(RIGHT_COL_X, 11, '0000', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7px',
        color: '#eff0ff',
        stroke: '#181b27',
        strokeThickness: 3
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(62)
      .setVisible(this.showStageCounters);
    this.elements.push(this.pointsText);

    this.pendrivesText = scene.add
      .text(RIGHT_COL_X, 22, '0/3', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6px',
        color: '#f6b94e',
        stroke: '#181b27',
        strokeThickness: 3
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(62)
      .setVisible(this.showStageCounters);
    this.elements.push(this.pendrivesText);

    if (scene.textures.exists('item-pendrive')) {
      this.pendriveIcon = scene.add
        .image(RIGHT_COL_X - 24, 22, 'item-pendrive', 0)
        .setDisplaySize(10, 10)
        .setScrollFactor(0)
        .setDepth(62)
        .setVisible(this.showStageCounters);
      this.elements.push(this.pendriveIcon);
    }

    this.pauseBtn = scene.add
      .text(PAUSE_BTN_X, PAUSE_BTN_Y, 'II', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7px',
        color: '#f6b94e',
        backgroundColor: '#181b27',
        padding: { x: 3, y: 3 }
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(63)
      .setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerdown', () => {
      if (typeof onTogglePause === 'function') {
        onTogglePause();
      }
    });
    this.elements.push(this.pauseBtn);

    this.lastSignature = '';
    this.update({
      hp: 100,
      maxHp: 100,
      lives: 4,
      codeLines: 0,
      pendrivesCount: 0,
      points: 0,
      remainingSeconds: 300,
      keyboardAmmo: 0,
      comboCount: 0,
      coffeeActive: false,
      coffeeTimer: 0
    });
  }

  update({
    hp = 100,
    maxHp = 100,
    lives = 4,
    codeLines = 0,
    pendrivesCount = 0,
    points = 0,
    remainingSeconds = 300,
    keyboardAmmo = 0,
    comboCount = 0,
    coffeeActive = false,
    coffeeTimer = 0
  } = {}) {
    const safeMax = maxHp > 0 ? maxHp : 100;
    const clampedHp = Math.max(0, Math.min(safeMax, hp));
    const clampedCode = Math.max(0, Math.min(LINES_PER_LIFE, codeLines));
    const wholeSeconds = Math.max(0, Math.ceil(remainingSeconds));
    const wholeCoffee = coffeeTimer > 0 ? Math.ceil(coffeeTimer) : 0;

    const sig = `${clampedHp}|${safeMax}|${lives}|${clampedCode}|${pendrivesCount}|${points}|${wholeSeconds}|${keyboardAmmo}|${comboCount}|${coffeeActive}|${wholeCoffee}`;
    if (sig === this.lastSignature) {
      return;
    }
    this.lastSignature = sig;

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

    const showAmmo = keyboardAmmo > 0;
    if (this.ammoIcon) {
      this.ammoIcon.setVisible(showAmmo);
    }
    this.ammoText.setVisible(showAmmo);
    if (showAmmo) {
      this.ammoText.setText(`×${keyboardAmmo}`);
    }

    const statusParts = [];
    if (coffeeActive) {
      statusParts.push(wholeCoffee > 0 ? `CAFÉ ${wholeCoffee}s` : 'CAFÉ ON');
    }
    if (comboCount >= 2) {
      statusParts.push(`×${comboCount}`);
    }
    if (statusParts.length > 0) {
      this.statusText.setText(statusParts.join(' · '));
      this.statusText.setVisible(true);
    } else {
      this.statusText.setVisible(false);
    }

    const formattedTime = String(wholeSeconds).padStart(3, '0');
    const timeColor = wholeSeconds <= 30 ? '#ff5449' : '#f6b94e';
    if (this.timerOverlayEl) {
      this.timerOverlayEl.textContent = formattedTime;
      this.timerOverlayEl.style.color = timeColor;
    } else if (this.timerText) {
      this.timerText.setText(formattedTime);
      this.timerText.setColor(timeColor);
    }

    if (this.showStageCounters) {
      this.pointsText.setText(String(points).padStart(4, '0'));
      this.pendrivesText.setText(`${pendrivesCount}/3`);
      if (this.pendriveIcon) {
        this.pendriveIcon.setX(RIGHT_COL_X - this.pendrivesText.width - 7);
      }
    }
  }

  destroy() {
    if (this.timerOverlayEl) {
      this.timerOverlayEl.remove();
      this.timerOverlayEl = null;
    }
    for (const el of this.elements) {
      if (el && typeof el.destroy === 'function') {
        el.destroy();
      }
    }
    this.elements = [];
  }
}
