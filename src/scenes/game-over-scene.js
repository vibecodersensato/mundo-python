import Phaser from 'phaser';
import { RetroAudio } from '../audio/retro-audio.js';
import {
  buildContinuePlayerState,
  computeGhostOrbitState,
  GAME_OVER_OPTIONS,
  resolveGameOverContinueNode,
  stepGameOverSelection
} from '../logic/game-over.js';
import {
  loadGlobalPlayerState,
  resetGlobalPlayerState,
  saveGlobalPlayerState
} from '../logic/player-state.js';
import { loadPrefs } from '../logic/prefs.js';
import { getBundleManager } from '../objects/bundle-loader.js';
import { clearSaveProgress } from '../logic/save-storage.js';
import { playIrisClose, playIrisOpen } from '../ui/iris-transition.js';

const CANVAS_WIDTH = 320;
const CANVAS_HEIGHT = 180;
const PLAYER_X = 160;
const PLAYER_FLOOR_Y = 114;
const INPUT_GUARD_MS = 400;
const STICK_DEADZONE = 0.5;

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
    this.stageId = '1-1';
    this.prefs = null;
    this.audio = null;
    this.selectedIndex = 0;
    this.elapsedSec = 0;
    this.isTransitioning = false;
    this.overlayEl = null;
    this.optionButtons = [];
    this.ghostSprite = null;
    this.dustMotes = [];
    this.keydownHandler = null;
    this.prevPadAxis = 0;
    this.prevPadConfirm = false;
  }

  init(data) {
    this.stageId = typeof data?.stageId === 'string' && data.stageId ? data.stageId : '1-1';
  }

  create() {
    this.selectedIndex = 0;
    this.elapsedSec = 0;
    this.isTransitioning = false;
    this.prevPadAxis = 0;
    this.prevPadConfirm = false;
    this.dustMotes = [];

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);

    this.audio = new RetroAudio({
      musicVolume: this.prefs.musicVolume,
      sfxVolume: this.prefs.sfxVolume
    });
    this.audio.unlock();
    this.audio.playSfx('gameover');

    this.cameras.main.setBackgroundColor('#000000');
    this.cameras.main.setBounds(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.cameras.main.setScroll(0, 0);

    this.drawSpotlight();
    this.createLyingProfessor();
    this.createOrbitingGhost();
    this.createOverlay();
    this.bindKeyboard();

    this.events.once('shutdown', () => this.cleanup());
    this.events.once('destroy', () => this.cleanup());

    playIrisOpen({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      durationMs: 420
    });
  }

  drawSpotlight() {
    const g = this.add.graphics().setDepth(5);

    // Feixe suave de luz cônica vindo de cima sobre o professor
    const beamLayers = [
      { topHalf: 28, bottomHalf: 72, alpha: 0.045, color: 0xfff4d6 },
      { topHalf: 20, bottomHalf: 54, alpha: 0.065, color: 0xfff7e2 },
      { topHalf: 13, bottomHalf: 38, alpha: 0.085, color: 0xfffaf0 }
    ];

    for (const layer of beamLayers) {
      g.fillStyle(layer.color, layer.alpha);
      g.beginPath();
      g.moveTo(PLAYER_X - layer.topHalf, 0);
      g.lineTo(PLAYER_X + layer.topHalf, 0);
      g.lineTo(PLAYER_X + layer.bottomHalf, PLAYER_FLOOR_Y + 6);
      g.lineTo(PLAYER_X - layer.bottomHalf, PLAYER_FLOOR_Y + 6);
      g.closePath();
      g.fillPath();
    }

    // Poça circular de luz no chão onde o jogador está deitado
    const poolLayers = [
      { rx: 66, ry: 15, alpha: 0.07, color: 0xfff4d6 },
      { rx: 46, ry: 11, alpha: 0.11, color: 0xfff7e2 },
      { rx: 28, ry: 7, alpha: 0.15, color: 0xfffdf5 }
    ];

    for (const pool of poolLayers) {
      g.fillStyle(pool.color, pool.alpha);
      g.fillEllipse(PLAYER_X, PLAYER_FLOOR_Y + 1, pool.rx * 2, pool.ry * 2);
    }

    // Sombra suave sob o corpo deitado
    const shadow = this.add.graphics().setDepth(18);
    shadow.fillStyle(0x000000, 0.45);
    shadow.fillEllipse(PLAYER_X, PLAYER_FLOOR_Y + 1, 28, 6);

    // Poeira sutil flutuando no feixe de luz (desligada no modo conforto visual)
    if (!this.prefs?.confortoVisual) {
      for (let i = 0; i < 8; i += 1) {
        const baseX = PLAYER_X + ((i % 4) - 1.5) * 14 + (i >= 4 ? 5 : -4);
        const baseY = 24 + i * 10;
        const mote = this.add
          .rectangle(baseX, baseY, 1, 1, 0xfff6d8, 0.35)
          .setDepth(12);
        this.dustMotes.push({
          obj: mote,
          baseX,
          baseY,
          phase: i * 0.9,
          speed: 0.6 + (i % 3) * 0.25
        });
      }
    }
  }

  createLyingProfessor() {
    if (!this.textures.exists('professor-acoes-extra')) {
      return;
    }
    this.add
      .sprite(PLAYER_X, PLAYER_FLOOR_Y + 2, 'professor-acoes-extra', 5)
      .setOrigin(0.5, 1)
      .setDepth(20);
  }

  createOrbitingGhost() {
    if (!this.textures.exists('professor-fantasma')) {
      return;
    }
    const initial = computeGhostOrbitState(0, PLAYER_X, PLAYER_FLOOR_Y, {
      comfortMode: Boolean(this.prefs?.confortoVisual)
    });
    this.ghostSprite = this.add
      .sprite(initial.x, initial.y, 'professor-fantasma', 0)
      .setOrigin(0.5, 1)
      .setDepth(initial.inFront ? 26 : 14)
      .setScale(initial.scale)
      .setAlpha(initial.alpha)
      .setFlipX(initial.flipX);

    if (this.anims.exists('professor-fantasma-subir')) {
      this.ghostSprite.play('professor-fantasma-subir');
    }
  }

  createOverlay() {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.getElementById('app') || document.body;
    const overlay = document.createElement('div');
    overlay.className = 'gameover-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Tela de Game Over');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:60',
      'pointer-events:none',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:space-between',
      'padding:clamp(20px, 6vh, 48px) 16px clamp(24px, 7vh, 52px)'
    ].join(';');

    const title = document.createElement('h1');
    title.textContent = 'GAME OVER';
    title.style.cssText = [
      'margin:0',
      "font-family:var(--font-arcade, 'Press Start 2P', monospace)",
      'font-size:clamp(22px, 4.8vw, 42px)',
      'letter-spacing:0.12em',
      'color:#ff5449',
      'text-shadow:0 4px 0 #410002, 0 0 18px rgba(255, 84, 73, 0.35)',
      'text-align:center',
      'user-select:none'
    ].join(';');

    const actions = document.createElement('div');
    actions.style.cssText = [
      'display:flex',
      'flex-wrap:wrap',
      'align-items:center',
      'justify-content:center',
      'gap:clamp(14px, 3vw, 28px)',
      'pointer-events:auto'
    ].join(';');

    const labels = [
      { id: 'continue', label: 'CONTINUAR' },
      { id: 'restart', label: 'REINICIAR' }
    ];

    this.optionButtons = labels.map((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.option = item.id;
      btn.textContent = item.label;
      btn.style.cssText = [
        'min-width:176px',
        'padding:13px 20px',
        "font-family:var(--font-arcade, 'Press Start 2P', monospace)",
        'font-size:clamp(11px, 1.8vw, 14px)',
        'letter-spacing:0.06em',
        'border-radius:4px',
        'cursor:pointer',
        'transition:transform 80ms ease-out, background-color 120ms ease, border-color 120ms ease, color 120ms ease',
        'outline:none'
      ].join(';');

      btn.addEventListener('pointerenter', () => {
        if (this.isTransitioning) {
          return;
        }
        this.selectedIndex = idx;
        this.syncOptionStyles();
      });

      btn.addEventListener('click', () => {
        if (this.isTransitioning || this.elapsedSec * 1000 < INPUT_GUARD_MS) {
          return;
        }
        this.selectedIndex = idx;
        this.syncOptionStyles();
        this.confirmSelection();
      });

      actions.appendChild(btn);
      return btn;
    });

    overlay.appendChild(title);
    overlay.appendChild(actions);
    root.appendChild(overlay);
    this.overlayEl = overlay;
    this.syncOptionStyles();
  }

  syncOptionStyles() {
    this.optionButtons.forEach((btn, idx) => {
      const isSelected = idx === this.selectedIndex;
      const baseLabel = idx === 0 ? 'CONTINUAR' : 'REINICIAR';
      btn.textContent = isSelected ? `▶ ${baseLabel}` : baseLabel;
      btn.setAttribute('aria-pressed', String(isSelected));

      if (isSelected) {
        btn.style.backgroundColor = idx === 0 ? '#f6b94e' : '#ff5449';
        btn.style.color = idx === 0 ? '#281900' : '#ffffff';
        btn.style.border = idx === 0 ? '3px solid #ffdead' : '3px solid #ffdad6';
        btn.style.boxShadow =
          idx === 0
            ? '0 4px 0 #604100, 0 0 14px rgba(246, 185, 78, 0.35)'
            : '0 4px 0 #690005, 0 0 14px rgba(255, 84, 73, 0.35)';
        btn.style.transform = 'translateY(-1px)';
      } else {
        btn.style.backgroundColor = 'rgba(32, 35, 49, 0.88)';
        btn.style.color = '#c4c5d6';
        btn.style.border = '2px solid #434654';
        btn.style.boxShadow = '0 3px 0 #0d0f17';
        btn.style.transform = 'translateY(0)';
      }
    });
  }

  bindKeyboard() {
    if (typeof window === 'undefined') {
      return;
    }
    this.keydownHandler = (event) => {
      if (this.isTransitioning || this.elapsedSec * 1000 < INPUT_GUARD_MS) {
        return;
      }
      const code = event.code;
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowUp' ||
        code === 'KeyA' ||
        code === 'KeyW'
      ) {
        event.preventDefault();
        this.selectedIndex = stepGameOverSelection(this.selectedIndex, -1);
        this.syncOptionStyles();
      } else if (
        code === 'ArrowRight' ||
        code === 'ArrowDown' ||
        code === 'KeyD' ||
        code === 'KeyS'
      ) {
        event.preventDefault();
        this.selectedIndex = stepGameOverSelection(this.selectedIndex, 1);
        this.syncOptionStyles();
      } else if (
        code === 'Enter' ||
        code === 'Space' ||
        code === 'KeyZ' ||
        code === 'KeyX'
      ) {
        event.preventDefault();
        this.confirmSelection();
      }
    };
    window.addEventListener('keydown', this.keydownHandler);
  }

  pollGamepad() {
    if (
      this.isTransitioning ||
      this.elapsedSec * 1000 < INPUT_GUARD_MS ||
      typeof navigator === 'undefined' ||
      typeof navigator.getGamepads !== 'function'
    ) {
      return;
    }
    const pads = navigator.getGamepads();
    let activePad = null;
    for (const pad of pads) {
      if (pad && pad.connected) {
        activePad = pad;
        break;
      }
    }
    if (!activePad) {
      this.prevPadAxis = 0;
      this.prevPadConfirm = false;
      return;
    }

    const leftPressed =
      Boolean(activePad.buttons?.[14]?.pressed) ||
      Boolean(activePad.buttons?.[12]?.pressed) ||
      (activePad.axes?.[0] ?? 0) < -STICK_DEADZONE;
    const rightPressed =
      Boolean(activePad.buttons?.[15]?.pressed) ||
      Boolean(activePad.buttons?.[13]?.pressed) ||
      (activePad.axes?.[0] ?? 0) > STICK_DEADZONE;
    const axis = leftPressed ? -1 : rightPressed ? 1 : 0;

    if (axis !== 0 && axis !== this.prevPadAxis) {
      this.selectedIndex = stepGameOverSelection(this.selectedIndex, axis);
      this.syncOptionStyles();
    }
    this.prevPadAxis = axis;

    const confirmPressed =
      Boolean(activePad.buttons?.[0]?.pressed) ||
      Boolean(activePad.buttons?.[9]?.pressed);
    if (confirmPressed && !this.prevPadConfirm) {
      this.confirmSelection();
    }
    this.prevPadConfirm = confirmPressed;
  }

  confirmSelection() {
    if (this.isTransitioning) {
      return;
    }
    this.isTransitioning = true;
    const option = GAME_OVER_OPTIONS[this.selectedIndex] ?? 'continue';
    const storage = typeof window !== 'undefined' ? window.localStorage : null;

    if (option === 'continue') {
      const current = loadGlobalPlayerState(storage);
      const nextState = buildContinuePlayerState(current);
      saveGlobalPlayerState(storage, nextState);
      const targetNode = resolveGameOverContinueNode(this.stageId);

      playIrisClose({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        durationMs: 360,
        onComplete: () => {
          this.scene.start('WorldMapScene', {
            node: targetNode,
            irisOpen: true
          });
        }
      });
      return;
    }

    // REINICIAR: zera todo o jogo e volta à Fase 0 já dormindo sobre o sofá
    clearSaveProgress(storage);
    resetGlobalPlayerState(storage);

    playIrisClose({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      durationMs: 360,
      onComplete: async () => {
        const mgr = getBundleManager(this.game);
        const ready = mgr ? await mgr.ensureStageReady('RoomZeroScene') : true;
        if (!ready) {
          this.isTransitioning = false;
          return;
        }
        this.scene.start('RoomZeroScene', {
          irisOpen: true,
          startSleepingOnSofa: true
        });
      }
    });
  }

  update(_time, delta) {
    const dtSec = Math.min(0.05, (delta || 16.67) / 1000);
    this.elapsedSec += dtSec;

    if (this.ghostSprite && this.ghostSprite.active) {
      const orbit = computeGhostOrbitState(
        this.elapsedSec,
        PLAYER_X,
        PLAYER_FLOOR_Y,
        { comfortMode: Boolean(this.prefs?.confortoVisual) }
      );
      this.ghostSprite.setPosition(orbit.x, orbit.y);
      this.ghostSprite.setDepth(orbit.inFront ? 26 : 14);
      this.ghostSprite.setScale(orbit.scale);
      this.ghostSprite.setAlpha(orbit.alpha);
      this.ghostSprite.setFlipX(orbit.flipX);
    }

    for (const mote of this.dustMotes) {
      if (mote.obj && mote.obj.active) {
        mote.obj.x = mote.baseX + Math.sin(this.elapsedSec * mote.speed + mote.phase) * 3;
        mote.obj.y = mote.baseY + Math.cos(this.elapsedSec * mote.speed * 0.8 + mote.phase) * 2;
      }
    }

    this.pollGamepad();
  }

  cleanup() {
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    if (this.overlayEl && this.overlayEl.parentNode) {
      this.overlayEl.parentNode.removeChild(this.overlayEl);
    }
    this.overlayEl = null;
    this.optionButtons = [];
  }
}
