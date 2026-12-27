import { LINES_PER_LIFE } from '../logic/stage-flow.js';
import { PauseButton } from './pause-button.js';

export const UNIFIED_HUD_ID = 'mp-unified-hud';

const PORTRAIT_SRC = 'assets/logo.png';
const PENDRIVE_SRC = 'assets/images/itens/item-pendrive.png';
const KEY_AMMO_SRC = 'assets/images/itens/item-tecla-teclado.png';

export class HealthHud {
  constructor(
    scene,
    { onTogglePause, showTimer = true, showStageCounters = true } = {}
  ) {
    this.scene = scene;
    this.showTimer = Boolean(showTimer);
    this.showStageCounters = Boolean(showStageCounters);
    this.el = null;
    this.hpFillEl = null;
    this.codeFillEl = null;
    this.livesEl = null;
    this.ammoWrapEl = null;
    this.ammoTextEl = null;
    this.statusEl = null;
    this.timerEl = null;
    this.pointsEl = null;
    this.pendrivesEl = null;
    this.lastSignature = '';

    if (typeof document !== 'undefined') {
      document.getElementById('hud-timer-overlay')?.remove();
      document.getElementById(UNIFIED_HUD_ID)?.remove();

      const hud = document.createElement('div');
      hud.id = UNIFIED_HUD_ID;
      hud.className = 'mp-unified-hud';
      hud.setAttribute('aria-label', 'Indicadores da partida');

      // Esquerda: retrato, barra vermelha HP, barra azul linhas, vidas, munição e status
      const leftCol = document.createElement('div');
      leftCol.className = 'mp-hud__left';

      const vitalsRow = document.createElement('div');
      vitalsRow.className = 'mp-hud__vitals';

      const portraitBox = document.createElement('div');
      portraitBox.className = 'mp-hud__portrait';
      const portraitImg = document.createElement('img');
      portraitImg.src = PORTRAIT_SRC;
      portraitImg.alt = 'Professor Guanabara';
      portraitImg.draggable = false;
      portraitBox.appendChild(portraitImg);

      const barsCol = document.createElement('div');
      barsCol.className = 'mp-hud__bars';

      const hpTrack = document.createElement('div');
      hpTrack.className = 'mp-hud__hp-track';
      const hpFill = document.createElement('div');
      hpFill.className = 'mp-hud__hp-fill';
      hpTrack.appendChild(hpFill);

      const lowerRow = document.createElement('div');
      lowerRow.className = 'mp-hud__code-row';

      const codeTrack = document.createElement('div');
      codeTrack.className = 'mp-hud__code-track';
      const codeFill = document.createElement('div');
      codeFill.className = 'mp-hud__code-fill';
      codeTrack.appendChild(codeFill);

      const livesEl = document.createElement('span');
      livesEl.className = 'mp-hud__lives';
      livesEl.textContent = '×4';

      lowerRow.append(codeTrack, livesEl);
      barsCol.append(hpTrack, lowerRow);
      vitalsRow.append(portraitBox, barsCol);

      const extrasRow = document.createElement('div');
      extrasRow.className = 'mp-hud__extras';

      const ammoWrap = document.createElement('span');
      ammoWrap.className = 'mp-hud__ammo';
      ammoWrap.hidden = true;
      const ammoIcon = document.createElement('span');
      ammoIcon.className = 'mp-hud__ammo-icon';
      ammoIcon.style.backgroundImage = `url("${KEY_AMMO_SRC}")`;
      const ammoText = document.createElement('span');
      ammoText.className = 'mp-hud__ammo-text';
      ammoWrap.append(ammoIcon, ammoText);

      const statusEl = document.createElement('span');
      statusEl.className = 'mp-hud__status';
      statusEl.hidden = true;

      extrasRow.append(ammoWrap, statusEl);
      leftCol.append(vitalsRow, extrasRow);

      // Centro: cronômetro regressivo
      const centerCol = document.createElement('div');
      centerCol.className = 'mp-hud__center';
      const timerEl = document.createElement('span');
      timerEl.className = 'mp-hud__timer';
      timerEl.textContent = '300';
      timerEl.hidden = !this.showTimer;
      centerCol.appendChild(timerEl);

      // Direita: pontuação/pendrives colados ao botão de pausa no extremo direito da HUD
      const rightGroup = document.createElement('div');
      rightGroup.className = 'mp-hud__right-group';

      const rightCol = document.createElement('div');
      rightCol.className = 'mp-hud__right';
      rightCol.hidden = !this.showStageCounters;

      const pointsEl = document.createElement('span');
      pointsEl.className = 'mp-hud__points';
      pointsEl.textContent = '0000';

      const pendriveRow = document.createElement('span');
      pendriveRow.className = 'mp-hud__pendrives';
      const pendriveIcon = document.createElement('span');
      pendriveIcon.className = 'mp-hud__pendrive-icon';
      pendriveIcon.style.backgroundImage = `url("${PENDRIVE_SRC}")`;
      const pendrivesEl = document.createElement('span');
      pendrivesEl.className = 'mp-hud__pendrive-text';
      pendrivesEl.textContent = '0/3';
      pendriveRow.append(pendriveIcon, pendrivesEl);

      rightCol.append(pointsEl, pendriveRow);
      rightGroup.appendChild(rightCol);

      this.pauseButton = new PauseButton({
        inline: true,
        root: rightGroup,
        onClick: () => {
          if (typeof onTogglePause === 'function') {
            onTogglePause();
          }
        }
      });

      hud.append(leftCol, centerCol, rightGroup);
      const root = document.getElementById('app') || document.body;
      root.appendChild(hud);

      this.el = hud;
      this.hpFillEl = hpFill;
      this.codeFillEl = codeFill;
      this.livesEl = livesEl;
      this.ammoWrapEl = ammoWrap;
      this.ammoTextEl = ammoText;
      this.statusEl = statusEl;
      this.timerEl = timerEl;
      this.pointsEl = pointsEl;
      this.pendrivesEl = pendrivesEl;
    } else {
      this.pauseButton = new PauseButton({
        onClick: () => {
          if (typeof onTogglePause === 'function') {
            onTogglePause();
          }
        }
      });
    }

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

    if (this.hpFillEl) {
      this.hpFillEl.style.width = `${Math.round((clampedHp / safeMax) * 100)}%`;
    }
    if (this.codeFillEl) {
      this.codeFillEl.style.width = `${Math.round((clampedCode / LINES_PER_LIFE) * 100)}%`;
    }
    if (this.livesEl) {
      this.livesEl.textContent = `×${lives}`;
    }

    const showAmmo = keyboardAmmo > 0;
    if (this.ammoWrapEl) {
      this.ammoWrapEl.hidden = !showAmmo;
    }
    if (this.ammoTextEl && showAmmo) {
      this.ammoTextEl.textContent = `×${keyboardAmmo}`;
    }

    const statusParts = [];
    if (coffeeActive) {
      statusParts.push(wholeCoffee > 0 ? `CAFÉ ${wholeCoffee}s` : 'CAFÉ ON');
    }
    if (comboCount >= 2) {
      statusParts.push(`×${comboCount}`);
    }
    if (this.statusEl) {
      if (statusParts.length > 0) {
        this.statusEl.textContent = statusParts.join(' · ');
        this.statusEl.hidden = false;
      } else {
        this.statusEl.hidden = true;
      }
    }

    if (this.timerEl && this.showTimer) {
      this.timerEl.textContent = String(wholeSeconds).padStart(3, '0');
      this.timerEl.classList.toggle('is-warning', wholeSeconds <= 30);
    }

    if (this.showStageCounters) {
      if (this.pointsEl) {
        this.pointsEl.textContent = String(points).padStart(4, '0');
      }
      if (this.pendrivesEl) {
        this.pendrivesEl.textContent = `${pendrivesCount}/3`;
      }
    }
  }

  destroy() {
    if (this.pauseButton) {
      this.pauseButton.destroy();
      this.pauseButton = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }
}
