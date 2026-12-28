import Phaser from 'phaser';
import { getSoundEngine } from '../audio/sound-engine.js';
import { getBundleManager } from '../objects/bundle-loader.js';
import { loadGlobalPlayerState } from '../logic/player-state.js';
import { loadPrefs } from '../logic/prefs.js';
import { loadSave } from '../logic/save-storage.js';
import {
  createChaseSequenceState,
  getStartPromptMessage,
  resolveStartDestination,
  resolveTripStartPlan,
  START_SCREEN_COPYRIGHT,
  stepChaseActors
} from '../logic/start-screen.js';
import {
  getPhaserPointViewportCenter,
  playIrisClose,
  playIrisOpen
} from '../ui/iris-transition.js';
import {
  detectTouchCapability,
  isPortraitHandheldViewport
} from '../ui/viewport-layout.js';

const CANVAS_WIDTH = 320;
const CANVAS_HEIGHT = 180;
const RUN_FLOOR_Y = 144;
const INPUT_GUARD_MS = 250;
const TITLE_LOGO_SRC = 'assets/images/titulo-mundo-python.png';

export class StartScreenScene extends Phaser.Scene {
  constructor() {
    super('StartScreenScene');
    this.prefs = null;
    this.audio = null;
    this.chaseState = null;
    this.professorSprite = null;
    this.characterSprite = null;
    this.dustPuffs = [];
    this.dustSpawnTimer = 0;
    this.elapsedSec = 0;
    this.controlSource = 'keyboard';
    this.isTransitioning = false;
    this.isTripping = false;
    this.enemyHoppedProfessor = false;
    this.overlayEl = null;
    this.logoOverlayEl = null;
    this.promptEl = null;
    this.keydownHandler = null;
    this.pointerHandler = null;
    this.resizeHandler = null;
    this.prevPadConfirm = false;
    this.actorScale = 1;
  }

  create() {
    this.elapsedSec = 0;
    this.dustSpawnTimer = 0;
    this.dustPuffs = [];
    this.isTransitioning = false;
    this.isTripping = false;
    this.enemyHoppedProfessor = false;
    this.prevPadConfirm = false;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    this.controlSource = this.detectInitialControlSource();
    getBundleManager(this.game)?.startBackground();

    this.audio = getSoundEngine();
    this.audio.setVolumes({
      musicVolume: this.prefs.volumeMusica,
      sfxVolume: this.prefs.volumeEfeitos
    });
    this.audio.preloadSfx(['guanabara-queda']);
    this.audio.playMusic('abertura', { loop: true });

    this.cameras.main.setBackgroundColor('rgba(0, 0, 0, 0)');
    this.cameras.main.setBounds(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.cameras.main.setScroll(0, 0);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.add('mp-start-screen-active');
      document.body.classList.add('mp-start-screen-active');
    }

    this.syncStageDimensions();
    this.chaseState = createChaseSequenceState({ width: CANVAS_WIDTH });
    this.createRunners();
    this.createOverlay();
    this.bindInputs();

    if (typeof window !== 'undefined') {
      this.resizeHandler = () => this.syncStageDimensions();
      window.addEventListener('resize', this.resizeHandler);
      window.addEventListener('orientationchange', this.resizeHandler);
    }

    this.events.once('shutdown', () => this.cleanup());
    this.events.once('destroy', () => this.cleanup());

    playIrisOpen({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      durationMs: 360
    });
  }

  detectInitialControlSource() {
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      for (const pad of pads) {
        if (pad && pad.connected) {
          return 'gamepad';
        }
      }
    }
    if (
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)')?.matches ||
        (navigator?.maxTouchPoints || 0) > 0)
    ) {
      return 'touch';
    }
    return 'keyboard';
  }

  setControlSource(nextSource) {
    if (this.controlSource === nextSource) {
      return;
    }
    this.controlSource = nextSource;
    if (this.promptEl) {
      this.promptEl.textContent = getStartPromptMessage(this.controlSource);
    }
  }

  syncStageDimensions() {
    if (typeof window === 'undefined') {
      this.actorScale = 1;
      return;
    }
    const isPortrait = isPortraitHandheldViewport({
      width: Number(window.innerWidth || CANVAS_WIDTH),
      height: Number(window.innerHeight || CANVAS_HEIGHT),
      isTouch: detectTouchCapability()
    });
    this.actorScale = isPortrait ? 1.55 : 1;

    if (this.professorSprite && this.professorSprite.active) {
      this.professorSprite.setScale(this.actorScale);
    }
    if (this.characterSprite && this.characterSprite.active) {
      this.characterSprite.setScale(this.actorScale);
    }
  }

  createRunners() {
    this.professorSprite = this.add
      .sprite(this.chaseState.professorX, RUN_FLOOR_Y, 'professor', 6)
      .setOrigin(0.5, 1)
      .setScale(this.actorScale)
      .setDepth(20);

    if (this.anims.exists('professor-run')) {
      this.professorSprite.play('professor-run');
    }

    this.characterSprite = this.add
      .sprite(
        this.chaseState.characterX,
        RUN_FLOOR_Y + 2,
        this.chaseState.characterKey,
        6
      )
      .setOrigin(0.5, 1)
      .setScale(this.actorScale)
      .setDepth(24);

    this.applyRoundVisuals();
  }

  applyRoundVisuals() {
    const facingLeft = this.chaseState.direction < 0;
    if (this.professorSprite && this.professorSprite.active) {
      this.professorSprite.setPosition(this.chaseState.professorX, RUN_FLOOR_Y);
      this.professorSprite.setFlipX(facingLeft);
    }
    if (this.characterSprite && this.characterSprite.active) {
      const key = this.chaseState.characterKey;
      this.characterSprite.setPosition(this.chaseState.characterX, RUN_FLOOR_Y + 2);
      this.characterSprite.setFlipX(facingLeft);
      if (this.anims.exists(`${key}-walk`)) {
        this.characterSprite.play(`${key}-walk`, true);
      } else if (this.textures.exists(key)) {
        this.characterSprite.setTexture(key, 0);
      }
    }
  }

  spawnDustPuff(x, y, direction) {
    if (this.prefs?.confortoVisual) {
      return;
    }
    const puff = this.add
      .rectangle(x - direction * 8, y - 2, 3, 3, 0xe8e2d0, 0.85)
      .setDepth(15);
    this.dustPuffs.push({
      obj: puff,
      vx: -direction * 14,
      vy: -8,
      age: 0,
      life: 0.34
    });
  }

  updateDust(dtSec) {
    for (let i = this.dustPuffs.length - 1; i >= 0; i -= 1) {
      const puff = this.dustPuffs[i];
      puff.age += dtSec;
      if (puff.age >= puff.life || !puff.obj?.active) {
        if (puff.obj && puff.obj.active) {
          puff.obj.destroy();
        }
        this.dustPuffs.splice(i, 1);
        continue;
      }
      const t = puff.age / puff.life;
      puff.obj.x += puff.vx * dtSec;
      puff.obj.y += puff.vy * dtSec;
      puff.obj.setAlpha(Math.max(0, 0.85 * (1 - t)));
      puff.obj.setScale(1 + t * 0.5);
    }
  }

  createOverlay() {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.getElementById('app') || document.body;

    // Logo oficial em segundo plano (atrás da animação dos personagens em todo tipo de tela)
    const logoOverlay = document.createElement('div');
    logoOverlay.className = 'start-screen-logo-layer';
    logoOverlay.setAttribute('aria-hidden', 'true');
    logoOverlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:1',
      'pointer-events:none',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:flex-start',
      'padding:clamp(14px, 4.5vh, 38px) 16px 0'
    ].join(';');

    const logoWrap = document.createElement('div');
    logoWrap.className = 'start-screen-overlay__logo';
    logoWrap.style.cssText = [
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'width:min(66vw, 460px)',
      'max-height:44vh',
      'user-select:none'
    ].join(';');

    const logoImg = document.createElement('img');
    logoImg.src = TITLE_LOGO_SRC;
    logoImg.alt = 'Aprenda a Programar Python';
    logoImg.draggable = false;
    logoImg.style.cssText = [
      'width:100%',
      'height:auto',
      'max-height:42vh',
      'object-fit:contain',
      'display:block',
      'filter:drop-shadow(0 6px 18px rgba(0, 0, 0, 0.85))'
    ].join(';');
    logoWrap.appendChild(logoImg);
    logoOverlay.appendChild(logoWrap);
    root.appendChild(logoOverlay);

    const overlay = document.createElement('div');
    overlay.className = 'start-screen-overlay';
    overlay.setAttribute('role', 'region');
    overlay.setAttribute('aria-label', 'Tela inicial do jogo');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:60',
      'pointer-events:none',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:flex-end',
      'padding:0 16px clamp(14px, 4vh, 30px)'
    ].join(';');

    const footer = document.createElement('div');
    footer.style.cssText = [
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'gap:clamp(18px, 4.2vh, 36px)',
      'text-align:center',
      'user-select:none'
    ].join(';');

    const prompt = document.createElement('div');
    prompt.textContent = getStartPromptMessage(this.controlSource);
    prompt.style.cssText = [
      "font-family:var(--font-arcade, 'Press Start 2P', monospace)",
      'font-size:clamp(11px, 2.1vw, 18px)',
      'letter-spacing:0.08em',
      'color:#ffffff',
      'text-shadow:0 2px 0 #181b27',
      'transition:opacity 180ms ease'
    ].join(';');

    const copyright = document.createElement('div');
    copyright.textContent = START_SCREEN_COPYRIGHT;
    copyright.style.cssText = [
      "font-family:var(--font-arcade, 'Press Start 2P', monospace)",
      'font-size:clamp(8px, 1.35vw, 12px)',
      'letter-spacing:0.06em',
      'color:#d7d9ea',
      'text-shadow:0 2px 0 #000000'
    ].join(';');

    footer.appendChild(prompt);
    footer.appendChild(copyright);
    overlay.appendChild(footer);
    root.appendChild(overlay);

    this.logoOverlayEl = logoOverlay;
    this.overlayEl = overlay;
    this.promptEl = prompt;
  }

  bindInputs() {
    if (typeof window === 'undefined') {
      return;
    }

    this.keydownHandler = (event) => {
      this.setControlSource('keyboard');
      if (this.isTransitioning || this.elapsedSec * 1000 < INPUT_GUARD_MS) {
        return;
      }
      const code = event.code;
      if (
        code === 'KeyX' ||
        code === 'Enter' ||
        code === 'Space' ||
        code === 'KeyZ'
      ) {
        event.preventDefault();
        this.startGame();
      }
    };
    window.addEventListener('keydown', this.keydownHandler);

    this.pointerHandler = (event) => {
      if (event.pointerType === 'touch') {
        this.setControlSource('touch');
      }
      if (this.isTransitioning || this.elapsedSec * 1000 < INPUT_GUARD_MS) {
        return;
      }
      this.startGame();
    };
    window.addEventListener('pointerdown', this.pointerHandler);
  }

  pollGamepad() {
    if (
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
      this.prevPadConfirm = false;
      return;
    }

    const anyInput =
      activePad.buttons?.some((btn) => btn?.pressed) ||
      activePad.axes?.some((axis) => Math.abs(axis) > 0.5);
    if (anyInput) {
      this.setControlSource('gamepad');
    }

    const confirmPressed =
      Boolean(activePad.buttons?.[0]?.pressed) ||
      Boolean(activePad.buttons?.[1]?.pressed) ||
      Boolean(activePad.buttons?.[2]?.pressed) ||
      Boolean(activePad.buttons?.[3]?.pressed) ||
      Boolean(activePad.buttons?.[9]?.pressed);

    if (this.isTransitioning || this.elapsedSec * 1000 < INPUT_GUARD_MS) {
      this.prevPadConfirm = confirmPressed;
      return;
    }

    if (confirmPressed && !this.prevPadConfirm) {
      this.startGame();
    }
    this.prevPadConfirm = confirmPressed;
  }

  startGame() {
    if (this.isTransitioning) {
      return;
    }
    this.isTransitioning = true;
    this.isTripping = true;
    this.audio.unlock();
    this.audio.stopMusic();

    if (this.promptEl) {
      this.promptEl.style.opacity = '1';
    }

    const plan = resolveTripStartPlan(
      this.chaseState.professorX,
      this.chaseState.direction,
      { width: CANVAS_WIDTH }
    );

    const runFaceplant = () => {
      if (!this.professorSprite || !this.professorSprite.active) {
        this.enterRoomZero();
        return;
      }

      this.audio.playSfx('guanabara-queda');

      this.professorSprite.setFlipX(plan.direction < 0);
      if (this.anims.exists('professor-trip')) {
        this.professorSprite.play('professor-trip', true);
      }

      const slideTargetX = Math.max(
        24,
        Math.min(CANVAS_WIDTH - 24, this.professorSprite.x + plan.direction * 30)
      );
      this.tweens.add({
        targets: this.professorSprite,
        x: slideTargetX,
        duration: 620,
        ease: 'Quad.easeOut',
        onUpdate: (tween) => {
          if (tween.progress > 0.35 && tween.progress < 0.78 && Math.random() < 0.25) {
            this.spawnDustPuff(
              this.professorSprite.x - plan.direction * 6,
              RUN_FLOOR_Y,
              plan.direction
            );
          }
        },
        onComplete: () => {
          this.spawnDustPuff(
            this.professorSprite.x + plan.direction * 10,
            RUN_FLOOR_Y,
            -plan.direction
          );
          this.spawnDustPuff(
            this.professorSprite.x + plan.direction * 6,
            RUN_FLOOR_Y - 1,
            plan.direction
          );

          // Dispara o fechamento da tela assim que termina de cair no chão
          this.enterRoomZero();
        }
      });
    };

    if (plan.needsEntry && this.professorSprite && this.professorSprite.active) {
      this.professorSprite.setPosition(plan.startX, RUN_FLOOR_Y);
      this.professorSprite.setFlipX(plan.direction < 0);
      if (this.anims.exists('professor-run')) {
        this.professorSprite.play('professor-run', true);
      }
      this.tweens.add({
        targets: this.professorSprite,
        x: plan.tripX,
        duration: 280,
        ease: 'Linear',
        onComplete: () => runFaceplant()
      });
    } else {
      runFaceplant();
    }
  }

  enterRoomZero() {
    const durationMs = this.prefs?.confortoVisual ? 420 : 760;
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const playerState = loadGlobalPlayerState(storage);
    const saveState = loadSave(storage).save;
    const dest = resolveStartDestination(playerState, saveState);

    const center = this.professorSprite?.active
      ? getPhaserPointViewportCenter(
          this,
          this.professorSprite.x,
          this.professorSprite.y - 10
        )
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    playIrisClose({
      x: center.x,
      y: center.y,
      durationMs,
      onComplete: async () => {
        const mgr = getBundleManager(this.game);
        const ready = mgr ? await mgr.ensureStageReady(dest.sceneKey) : true;
        if (!ready) {
          this.isTransitioning = false;
          return;
        }
        this.scene.start(dest.sceneKey, {
          ...dest.data,
          irisDurationMs: durationMs
        });
      }
    });
  }

  playEnemyHopOnProfessor() {
    if (!this.characterSprite || !this.characterSprite.active) {
      return;
    }
    const baseY = RUN_FLOOR_Y + 2;

    // 1. Subidinha rápida até as costas do professor
    this.tweens.add({
      targets: this.characterSprite,
      y: baseY - 12,
      duration: 110,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (!this.characterSprite || !this.characterSprite.active) {
          return;
        }
        // 2. Pousa nas costas do professor (pisão rápido)
        this.tweens.add({
          targets: this.characterSprite,
          y: baseY - 7,
          duration: 75,
          ease: 'Quad.easeIn',
          onComplete: () => {
            this.audio.playSfx('stomp');
            if (this.professorSprite && this.professorSprite.active) {
              this.spawnDustPuff(
                this.professorSprite.x,
                RUN_FLOOR_Y - 4,
                this.chaseState.direction
              );
              // Pequeno amassadinho cômico no professor
              this.tweens.add({
                targets: this.professorSprite,
                scaleX: this.actorScale * 1.14,
                scaleY: this.actorScale * 0.82,
                duration: 75,
                yoyo: true,
                ease: 'Quad.easeOut'
              });
            }

            if (!this.characterSprite || !this.characterSprite.active) {
              return;
            }
            // 3. Impulso alegre saindo das costas e voltando ao chão
            this.tweens.add({
              targets: this.characterSprite,
              y: baseY - 22,
              duration: 150,
              ease: 'Quad.easeOut',
              onComplete: () => {
                if (!this.characterSprite || !this.characterSprite.active) {
                  return;
                }
                this.tweens.add({
                  targets: this.characterSprite,
                  y: baseY,
                  duration: 165,
                  ease: 'Quad.easeIn'
                });
              }
            });
          }
        });
      }
    });
  }

  update(_time, delta) {
    const dtSec = Math.min(0.05, (delta || 16.67) / 1000);
    this.elapsedSec += dtSec;

    if (!this.isTripping) {
      const stepResult = stepChaseActors(this.chaseState, dtSec, {
        width: CANVAS_WIDTH,
        comfortMode: Boolean(this.prefs?.confortoVisual)
      });
      this.chaseState = stepResult.state;

      if (stepResult.roundChanged) {
        this.applyRoundVisuals();
      } else {
        if (this.professorSprite && this.professorSprite.active) {
          this.professorSprite.x = this.chaseState.professorX;
        }
        if (this.characterSprite && this.characterSprite.active) {
          this.characterSprite.x = this.chaseState.characterX;
        }
      }

      this.dustSpawnTimer += dtSec;
      if (this.dustSpawnTimer >= 0.16) {
        this.dustSpawnTimer = 0;
        if (
          this.chaseState.professorX > -8 &&
          this.chaseState.professorX < CANVAS_WIDTH + 8
        ) {
          this.spawnDustPuff(
            this.chaseState.professorX,
            RUN_FLOOR_Y,
            this.chaseState.direction
          );
        }
        if (
          this.chaseState.characterX > -8 &&
          this.chaseState.characterX < CANVAS_WIDTH + 8
        ) {
          this.spawnDustPuff(
            this.chaseState.characterX,
            RUN_FLOOR_Y,
            this.chaseState.direction
          );
        }
      }
    } else if (this.characterSprite && this.characterSprite.active) {
      // Enquanto o professor cai de cara, o outro personagem continua correndo para fora da tela
      const dir = this.chaseState.direction;
      this.characterSprite.x += dir * 112 * dtSec;

      // Se o inimigo alcançar o professor caído, dá um pulinho nas costas dele e segue caminho
      if (!this.enemyHoppedProfessor && this.professorSprite?.active) {
        const deltaToProf = (this.professorSprite.x - this.characterSprite.x) * dir;
        if (deltaToProf >= 4 && deltaToProf <= 24) {
          this.enemyHoppedProfessor = true;
          this.playEnemyHopOnProfessor();
        }
      }
    }

    this.updateDust(dtSec);

    // Pulso suave no texto de início (<= 1 Hz; estático no modo conforto visual)
    if (this.promptEl && !this.prefs?.confortoVisual) {
      const pulse = 0.55 + 0.45 * Math.sin(this.elapsedSec * 3.4);
      this.promptEl.style.opacity = pulse.toFixed(2);
    } else if (this.promptEl) {
      this.promptEl.style.opacity = '1';
    }

    this.pollGamepad();
  }

  cleanup() {
    if (this.audio && this.audio.currentTrackId === 'abertura') {
      this.audio.stopMusic();
    }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('mp-start-screen-active');
      document.body.classList.remove('mp-start-screen-active');
    }
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    if (this.pointerHandler && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.pointerHandler);
      this.pointerHandler = null;
    }
    if (this.resizeHandler && typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeHandler);
      window.removeEventListener('orientationchange', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.logoOverlayEl && this.logoOverlayEl.parentNode) {
      this.logoOverlayEl.parentNode.removeChild(this.logoOverlayEl);
    }
    this.logoOverlayEl = null;
    if (this.overlayEl && this.overlayEl.parentNode) {
      this.overlayEl.parentNode.removeChild(this.overlayEl);
    }
    this.overlayEl = null;
    this.promptEl = null;
    for (const puff of this.dustPuffs) {
      if (puff.obj && puff.obj.active) {
        puff.obj.destroy();
      }
    }
    this.dustPuffs = [];
  }
}
