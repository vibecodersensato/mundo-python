import { RUNNER_GROUND_Y, RUNNER_PLAYER_X, RUNNER_SPAWN_X } from '../logic/under-construction.js';

const TAMAGOTCHI_IMAGE_SRC = 'assets/images/obras/tamagotchi-python.png';
const STYLE_ID = 'mundo-python-tamagotchi-styles';

// Grade de pixels quadrados da tela LCD (proporção 36x20 compatível com a janela 52.1% x 33.7%)
export const LCD_COLS = 36;
export const LCD_ROWS = 20;
const LCD_GROUND_ROW = 18;
const LCD_CELL_PX = 8;
const LCD_GAP_PX = 1;
const LCD_PIXEL_ON = '#162015';
const LCD_PIXEL_OFF = 'rgba(22, 32, 21, 0.08)';

// Assets em baixa resolução feitos exclusivamente com quadrados pretos (0/1)
export const LCD_SPRITES = Object.freeze({
  playerRun1: Object.freeze([
    '01110',
    '11111',
    '01010',
    '01110',
    '11110',
    '01100',
    '01010',
    '10001'
  ]),
  playerRun2: Object.freeze([
    '01110',
    '11111',
    '01010',
    '01110',
    '01111',
    '01100',
    '00100',
    '01010'
  ]),
  playerJump: Object.freeze([
    '01110',
    '11111',
    '01010',
    '11111',
    '01110',
    '01010',
    '10001',
    '00000'
  ]),
  playerCrash: Object.freeze([
    '10001',
    '01010',
    '01110',
    '11111',
    '01010',
    '10101'
  ]),
  bug1: Object.freeze([
    '010010',
    '011110',
    '111111',
    '101101'
  ]),
  bug2: Object.freeze([
    '100001',
    '011110',
    '111111',
    '010010'
  ]),
  obstacleLow: Object.freeze([
    '01110',
    '11011',
    '10101',
    '11111'
  ]),
  obstacleHigh: Object.freeze([
    '01110',
    '01010',
    '01110',
    '11011',
    '11111',
    '10101',
    '11111'
  ]),
  obstacleAir: Object.freeze([
    '111111',
    '100011',
    '101101',
    '111111'
  ]),
  codeItem: Object.freeze([
    '010',
    '101',
    '010'
  ])
});

const DIGITS_3X5 = Object.freeze({
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '001', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111']
});

function ensureTamagotchiStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .mp-tama-backdrop {
      position: fixed;
      inset: 0;
      z-index: 26;
      background: rgba(0, 0, 0, 0.58);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      opacity: 0;
      transition: opacity 260ms ease-out;
    }

    .mp-tama-backdrop--visible {
      opacity: 1;
    }

    .mp-tama-backdrop[hidden] {
      display: none !important;
    }

    .mp-tama-shell {
      position: relative;
      width: min(82vw, calc(72vh * 1.1594), 520px);
      aspect-ratio: 640 / 552;
      transform: translateY(105vh);
      transition: transform 460ms cubic-bezier(0.22, 1.08, 0.36, 1);
      user-select: none;
      -webkit-user-select: none;
      touch-action: manipulation;
    }

    .mp-tama-backdrop--visible .mp-tama-shell {
      transform: translateY(0);
    }

    .mp-tama-backdrop--comfort,
    .mp-tama-backdrop--comfort .mp-tama-shell {
      transition: none !important;
    }

    .mp-tama-image {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      pointer-events: none;
      filter: drop-shadow(0 16px 28px rgba(0, 0, 0, 0.85));
    }

    .mp-tama-lcd {
      position: absolute;
      left: 24.737%;
      top: 34.375%;
      width: 52.105%;
      height: 33.689%;
      display: block;
      image-rendering: pixelated;
      pointer-events: none;
    }

    .mp-tama-center-btn {
      position: absolute;
      left: 43.5%;
      top: 76.5%;
      width: 13%;
      height: 14.5%;
      border: 0;
      border-radius: 999px;
      background: transparent;
      cursor: pointer;
      padding: 0;
      touch-action: manipulation;
    }

    .mp-tama-center-btn:focus-visible {
      outline: 3px solid #f6b94e;
      outline-offset: 2px;
    }

    .mp-tama-footer {
      position: absolute;
      bottom: max(10px, env(safe-area-inset-bottom));
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: min(94vw, 540px);
      z-index: 2;
    }

    .mp-tama-hint {
      font-family: "Varela Round", sans-serif;
      font-size: clamp(11px, 1.5vw, 13px);
      color: #eff0ff;
      background: rgba(18, 24, 38, 0.88);
      border: 1px solid #434654;
      border-radius: 6px;
      padding: 5px 10px;
    }
  `;
  document.head.appendChild(style);
}

export class TamagotchiOverlay {
  constructor({ onJumpTap, onJumpRelease } = {}) {
    ensureTamagotchiStyles();

    document.getElementById('tamagotchi-minigame-overlay')?.remove();
    document.getElementById('tamagotchi-pause-overlay')?.remove();

    this.onJumpTap = onJumpTap;
    this.onJumpRelease = onJumpRelease;
    this.visible = false;
    this.grid = Array.from({ length: LCD_ROWS }, () => new Uint8Array(LCD_COLS));

    const backdrop = document.createElement('div');
    backdrop.id = 'tamagotchi-minigame-overlay';
    backdrop.className = 'mp-tama-backdrop';
    backdrop.hidden = true;

    const shell = document.createElement('div');
    shell.className = 'mp-tama-shell';

    const img = document.createElement('img');
    img.className = 'mp-tama-image';
    img.src = TAMAGOTCHI_IMAGE_SRC;
    img.alt = 'Tamagotchi Mundo Python';
    img.draggable = false;

    const canvas = document.createElement('canvas');
    canvas.className = 'mp-tama-lcd';
    canvas.width = LCD_COLS * (LCD_CELL_PX + LCD_GAP_PX) + LCD_GAP_PX;
    canvas.height = LCD_ROWS * (LCD_CELL_PX + LCD_GAP_PX) + LCD_GAP_PX;

    const centerBtn = document.createElement('button');
    centerBtn.type = 'button';
    centerBtn.className = 'mp-tama-center-btn';
    centerBtn.setAttribute('aria-label', 'Botão pular do Tamagotchi');
    const handleRelease = () => {
      if (typeof this.onJumpRelease === 'function') {
        this.onJumpRelease();
      }
    };

    centerBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (typeof this.onJumpTap === 'function') {
        this.onJumpTap();
      }
    });
    centerBtn.addEventListener('pointerup', handleRelease);
    centerBtn.addEventListener('pointercancel', handleRelease);
    centerBtn.addEventListener('pointerleave', handleRelease);

    shell.addEventListener('pointerdown', (event) => {
      if (event.target === centerBtn) return;
      event.preventDefault();
      if (typeof this.onJumpTap === 'function') {
        this.onJumpTap();
      }
    });
    shell.addEventListener('pointerup', handleRelease);
    shell.addEventListener('pointercancel', handleRelease);
    shell.addEventListener('pointerleave', handleRelease);

    shell.append(img, canvas, centerBtn);

    const footer = document.createElement('div');
    footer.className = 'mp-tama-footer';

    const hintEl = document.createElement('span');
    hintEl.className = 'mp-tama-hint';
    hintEl.textContent = 'Pulo: Espaço / Botão amarelo / A · ESC: Sair';

    footer.append(hintEl);
    backdrop.append(shell, footer);

    const root = document.getElementById('app') || document.body;
    root.appendChild(backdrop);

    this.backdrop = backdrop;
    this.shell = shell;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hintEl = hintEl;
  }

  show({ comfortMode = false } = {}) {
    this.visible = true;
    this.backdrop.classList.toggle('mp-tama-backdrop--comfort', Boolean(comfortMode));
    this.backdrop.hidden = false;
    this.hintEl.textContent = 'Pulo: Espaço / Botão amarelo / A · ESC: Sair';

    if (comfortMode) {
      this.backdrop.classList.add('mp-tama-backdrop--visible');
    } else {
      this.backdrop.classList.remove('mp-tama-backdrop--visible');
      void this.shell.offsetWidth;
      requestAnimationFrame(() => {
        if (this.visible) {
          this.backdrop.classList.add('mp-tama-backdrop--visible');
        }
      });
    }
  }

  hide({ comfortMode = false } = {}) {
    this.visible = false;
    this.backdrop.classList.remove('mp-tama-backdrop--visible');
    if (comfortMode) {
      this.backdrop.hidden = true;
      return;
    }
    setTimeout(() => {
      if (!this.visible && this.backdrop) {
        this.backdrop.hidden = true;
      }
    }, 320);
  }

  showCrashNotice({ score = 0, bestScore = 0, isNewRecord = false } = {}) {
    if (!this.hintEl) return;
    this.hintEl.textContent = isNewRecord
      ? `NOVO RECORDE! ${score} PTS`
      : `FIM! ${score} PTS · RECORDE ${bestScore}`;
  }

  clearGrid() {
    for (let r = 0; r < LCD_ROWS; r += 1) {
      this.grid[r].fill(0);
    }
  }

  setPixel(col, row) {
    const c = Math.round(col);
    const r = Math.round(row);
    if (c >= 0 && c < LCD_COLS && r >= 0 && r < LCD_ROWS) {
      this.grid[r][c] = 1;
    }
  }

  blitSprite(bitmap, leftCol, topRow) {
    for (let r = 0; r < bitmap.length; r += 1) {
      const line = bitmap[r];
      for (let c = 0; c < line.length; c += 1) {
        if (line[c] === '1') {
          this.setPixel(leftCol + c, topRow + r);
        }
      }
    }
  }

  drawNumber(value, rightCol, topRow) {
    const str = String(Math.max(0, Math.floor(value))).slice(-4);
    let col = rightCol - (str.length * 4 - 1) + 1;
    for (const ch of str) {
      const glyph = DIGITS_3X5[ch];
      if (glyph) {
        this.blitSprite(glyph, col, topRow);
      }
      col += 4;
    }
  }

  worldXToLcdCol(worldX) {
    // Mapeia x do jogador (56) para coluna 5 e spawn (340) para coluna 35
    const norm = (worldX - RUNNER_PLAYER_X) / (RUNNER_SPAWN_X - RUNNER_PLAYER_X);
    return Math.round(5 + norm * 30);
  }

  renderState(state, elapsedSec = 0) {
    if (!this.ctx || !state) return;

    this.clearGrid();

    // Linha de chão pontilhada deslizando
    const groundShift = Math.floor(elapsedSec * 14) % 3;
    for (let c = 0; c < LCD_COLS; c += 1) {
      this.setPixel(c, LCD_GROUND_ROW);
      if ((c + groundShift) % 3 === 0) {
        this.setPixel(c, LCD_GROUND_ROW + 1);
      }
    }

    // Pontuação no canto superior direito do LCD
    this.drawNumber(state.score, LCD_COLS - 2, 1);

    // Coletáveis (linhas de código 3x3)
    for (const item of state.collectibles || []) {
      const col = this.worldXToLcdCol(item.x) - 1;
      const heightAboveGround = Math.max(0, RUNNER_GROUND_Y - item.y);
      const row = Math.max(2, LCD_GROUND_ROW - 3 - Math.round(heightAboveGround / 6));
      this.blitSprite(LCD_SPRITES.codeItem, col, row);
    }

    // Obstáculos (bug, baixo, alto e aéreo)
    const bugAnimFrame = Math.floor(elapsedSec * 8) % 2;
    for (const obs of state.obstacles || []) {
      const col = this.worldXToLcdCol(obs.x) - 2;
      if (obs.kind === 'bug') {
        const sprite = bugAnimFrame === 0 ? LCD_SPRITES.bug1 : LCD_SPRITES.bug2;
        this.blitSprite(sprite, col, LCD_GROUND_ROW - sprite.length);
      } else if (obs.kind === 'alto') {
        this.blitSprite(LCD_SPRITES.obstacleHigh, col, LCD_GROUND_ROW - LCD_SPRITES.obstacleHigh.length);
      } else if (obs.kind === 'popup') {
        this.blitSprite(LCD_SPRITES.obstacleAir, col, LCD_GROUND_ROW - 10);
      } else {
        this.blitSprite(LCD_SPRITES.obstacleLow, col, LCD_GROUND_ROW - LCD_SPRITES.obstacleLow.length);
      }
    }

    // Professor em baixa resolução
    const jumpHeightPx = Math.max(0, RUNNER_GROUND_Y - state.playerY);
    const jumpRows = Math.round(jumpHeightPx / 6.2);
    if (state.gameOver) {
      const spr = LCD_SPRITES.playerCrash;
      this.blitSprite(spr, 4, Math.max(2, LCD_GROUND_ROW - spr.length - jumpRows));
    } else if (!state.grounded) {
      const spr = LCD_SPRITES.playerJump;
      this.blitSprite(spr, 4, Math.max(1, LCD_GROUND_ROW - spr.length - jumpRows));
    } else {
      const runFrame = Math.floor(elapsedSec * 10) % 2;
      const spr = runFrame === 0 ? LCD_SPRITES.playerRun1 : LCD_SPRITES.playerRun2;
      this.blitSprite(spr, 4, LCD_GROUND_ROW - spr.length);
    }

    // Renderiza a matriz de quadrados pretos sobre o vidro LCD transparente
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const stride = LCD_CELL_PX + LCD_GAP_PX;
    for (let r = 0; r < LCD_ROWS; r += 1) {
      for (let c = 0; c < LCD_COLS; c += 1) {
        const on = this.grid[r][c] === 1;
        ctx.fillStyle = on ? LCD_PIXEL_ON : LCD_PIXEL_OFF;
        ctx.fillRect(
          LCD_GAP_PX + c * stride,
          LCD_GAP_PX + r * stride,
          LCD_CELL_PX,
          LCD_CELL_PX
        );
      }
    }
  }

  destroy() {
    this.backdrop?.remove();
    this.backdrop = null;
    this.shell = null;
    this.canvas = null;
    this.ctx = null;
  }
}
