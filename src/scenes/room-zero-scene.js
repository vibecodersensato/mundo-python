import Phaser from 'phaser';
import { getSoundEngine } from '../audio/sound-engine.js';
import {
  createDialogueInputTracker,
  hasDialogueAdvanceInput
} from '../logic/dialogue-standard.js';
import { InputManager } from '../input/input-manager.js';
import { MAX_HP } from '../logic/combat.js';
import {
  loadGlobalPlayerState,
  resetGlobalPlayerState,
  saveGlobalPlayerState,
  setGlobalDevMode
} from '../logic/player-state.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import { clearSaveProgress, loadSave } from '../logic/save-storage.js';
import {
  advanceDialogueState,
  clampRoomZeroX,
  COMPUTER_INTRO_DIALOGUE_PART1,
  COMPUTER_INTRO_DIALOGUE_PART2,
  COMPUTER_INTRO_POST_ZOOM_LINE,
  createDialogueState,
  findNearestInteractable,
  getInteractHintMessage,
  HINT_DURATION_MS,
  HINT_IDLE_DELAY_MS,
  nextComputerStillDownMessage,
  nextDoorBlockedMessage,
  ROOM_ZERO_BOUNDS,
  ROOM_ZERO_INTERACTABLES,
  SOFA_HEAL_RATE_PER_SEC,
  SOFA_REST_POSITION,
  WAKEUP_DIALOGUE_LINES
} from '../logic/room-zero.js';
import { ensureAuxTextures } from '../objects/placeholder-textures.js';
import { Player } from '../objects/player.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import { HealthHud } from '../ui/health-hud.js';
import {
  getPhaserPointViewportCenter,
  playIrisClose,
  playIrisOpen
} from '../ui/iris-transition.js';
import { PauseOverlay } from '../ui/pause-overlay.js';
import { SpeechBubble } from '../ui/speech-bubble.js';
import {
  preloadYoutubeOverlayAssets,
  YoutubeOverlay
} from '../ui/youtube-overlay.js';
import { preloadWorldMapAssets } from './world-map-scene.js';

const FEEDBACK_DURATION_MS = 2200;

export class RoomZeroScene extends Phaser.Scene {
  constructor() {
    super('RoomZeroScene');
    this.player = null;
    this.inputManager = null;
    this.pauseOverlay = null;
    this.creditsOverlay = null;
    this.activeInteractable = null;
    this.isSleepingOnSofa = false;
    this.pendingWakeupDialogue = this.startSleepingOnSofa;
    this.doorBlockedUntilStudy = this.startSleepingOnSofa;
    this.doorBlockedIndex = 0;
    this.dialogueState = null;
    this.dialogueMode = 'anchored';
    this.dialogueOnComplete = null;
    this.youtubeOpen = false;
    this.computerCutsceneActive = false;
    this.pendingPostZoomLine = null;
    this.computerZoomTween = null;
    this.dialogueGuardUntilMs = 0;
    this.interactionGuardUntilMs = 0;
    this.prevDialogueDirHeld = false;
    this.lampOn = false;
    this.backgroundImage = null;
    this.healthHud = null;
    this.saveState = null;
    this.globalPlayerState = null;
    this.hp = MAX_HP;
    this.lastSavedHp = MAX_HP;
    this.paused = false;
    this.isTransitioning = false;
    this.shouldOpenIris = false;
    this.irisDurationMs = 420;
    this.shouldFadeIn = false;
    this.startSleepingOnSofa = false;
    this.pendingWakeupDialogue = false;
    this.doorBlockedUntilStudy = false;
    this.doorBlockedIndex = 0;
    this.dialogueState = null;
    this.dialogueMode = 'anchored';
    this.dialogueOnComplete = null;
    this.speechBubble = null;
    this.youtubeOverlay = null;
    this.youtubeOpen = false;
    this.computerCutsceneActive = false;
    this.pendingPostZoomLine = null;
    this.computerZoomTween = null;
    this.dialogueGuardUntilMs = 0;
    this.prevDialogueDirHeld = false;
    this.dialogueKeyHandler = null;
    this.explicitSpawnX = null;
    this.spawnX = ROOM_ZERO_BOUNDS.spawnX;
    this.feedbackTimer = null;
    this.hintTimer = null;
    this.hintHideTimer = null;
    this.mapPreloadTimer = null;
    this.hintOverlayEl = null;
    this.idleSinceInteractMs = 0;
    this.hintVisible = false;
  }

  init(data) {
    this.shouldOpenIris = Boolean(data?.irisOpen);
    this.irisDurationMs =
      Number.isFinite(data?.irisDurationMs) && data.irisDurationMs > 0
        ? data.irisDurationMs
        : 420;
    this.shouldFadeIn = Boolean(data?.fadeIn);
    this.startSleepingOnSofa = Boolean(data?.startSleepingOnSofa);
    this.explicitSpawnX = Number.isFinite(data?.spawnX)
      ? clampRoomZeroX(data.spawnX)
      : null;
  }

  create() {
    this.paused = false;
    this.isTransitioning = false;
    this.activeInteractable = null;
    this.isSleepingOnSofa = false;
    this.pendingWakeupDialogue = this.startSleepingOnSofa;
    this.doorBlockedUntilStudy = this.startSleepingOnSofa;
    this.doorBlockedIndex = 0;
    this.dialogueState = null;
    this.dialogueMode = 'anchored';
    this.dialogueOnComplete = null;
    this.youtubeOpen = false;
    this.computerCutsceneActive = false;
    this.pendingPostZoomLine = null;
    this.computerZoomTween = null;
    this.dialogueGuardUntilMs = 0;
    this.interactionGuardUntilMs = 0;
    this.prevDialogueDirHeld = false;
    this.lampOn = false;
    this.idleSinceInteractMs = 0;
    this.hintVisible = false;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    this.audio = getSoundEngine();
    this.audio.setVolumes({
      musicVolume: this.prefs.volumeMusica,
      sfxVolume: this.prefs.volumeEfeitos
    });
    this.audio.playMusic('fase0-casa', { loop: true, fadeInMs: 450 });
    this.saveState = loadSave(storage).save;
    this.globalPlayerState = loadGlobalPlayerState(storage);
    // Toda a introdução (dormir no sofá -> diálogos -> porta bloqueada -> PC travando)
    // acontece apenas uma vez no início do jogo, voltando a ocorrer após "Zerar Tudo" ou "REINICIAR"
    const isIntroPending = !this.globalPlayerState.computerInternetDown;
    this.startSleepingOnSofa = isIntroPending;
    this.pendingWakeupDialogue = isIntroPending;
    this.doorBlockedUntilStudy = isIntroPending;
    this.spawnX =
      this.explicitSpawnX ??
      (isIntroPending ? ROOM_ZERO_BOUNDS.spawnX : ROOM_ZERO_BOUNDS.doorSpawnX);
    this.hp = this.globalPlayerState.hp;
    this.lastSavedHp = Math.round(this.hp);

    this.cameras.main.setBackgroundColor('#000000');
    this.cameras.main.setBounds(0, 0, ROOM_ZERO_BOUNDS.width, ROOM_ZERO_BOUNDS.height);
    this.cameras.main.setScroll(0, 0);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.add('mp-black-stage-active');
      document.body.classList.add('mp-black-stage-active');
    }

    ensureAuxTextures(this);

    this.physics.world.setBounds(0, 0, ROOM_ZERO_BOUNDS.width, ROOM_ZERO_BOUNDS.height);

    // Cenário fixo da Fase 0 (sem rolagem lateral; inicia com luz apagada)
    this.backgroundImage = this.add
      .image(0, 0, 'fase-0-cenario-apagado')
      .setOrigin(0, 0)
      .setDisplaySize(ROOM_ZERO_BOUNDS.width, ROOM_ZERO_BOUNDS.height)
      .setDepth(0);

    // Chão físico invisível alinhado às tábuas de madeira do cenário
    const floor = this.add.rectangle(
      ROOM_ZERO_BOUNDS.width / 2,
      ROOM_ZERO_BOUNDS.floorY + 17,
      ROOM_ZERO_BOUNDS.width,
      34,
      0x000000,
      0
    );
    this.physics.add.existing(floor, true);

    this.player = new Player(this, this.spawnX, ROOM_ZERO_BOUNDS.floorY);
    this.physics.add.collider(this.player.sprite, floor);

    this.createInteractZones();
    this.createPromptAndFeedback();
    this.createControls();
    this.createPauseOverlay();
    this.speechBubble = new SpeechBubble({
      comfortMode: Boolean(this.prefs?.confortoVisual),
      onAdvanceRequest: () => this.handleDialogueAdvance()
    });
    this.youtubeOverlay = new YoutubeOverlay({
      onClose: () => {
        this.zoomOutFromComputer();
      }
    });
    this.bindDialogueExtraKeys();
    this.healthHud = new HealthHud(this, {
      onTogglePause: () => this.togglePause(),
      showTimer: false,
      showStageCounters: false
    });
    this.syncHealthHud();
    if (this.startSleepingOnSofa) {
      this.lieDownOnSofa();
    }
    this.showInteractHint(this.getInitialControlSource());
    // Adia o pré-carregamento do mapa para não disputar CPU/GPU nos primeiros segundos
    preloadYoutubeOverlayAssets();
    this.mapPreloadTimer = setTimeout(() => {
      this.mapPreloadTimer = null;
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(() => preloadWorldMapAssets(), { timeout: 1000 });
      } else {
        preloadWorldMapAssets();
      }
    }, 1500);

    if (this.shouldFadeIn) {
      const fadeMs = this.prefs?.confortoVisual ? 450 : 1100;
      this.cameras.main.fadeIn(fadeMs, 0, 0, 0);
    } else if (this.shouldOpenIris) {
      // Não trava o controle do jogador durante a abertura da íris
      requestAnimationFrame(() => {
        playIrisOpen({
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
          durationMs: this.irisDurationMs
        });
      });
    }

    this.events.once('shutdown', () => this.cleanup());
    this.events.once('destroy', () => this.cleanup());
  }

  createInteractZones() {
    for (const item of ROOM_ZERO_INTERACTABLES) {
      const zone = this.add
        .zone(item.x, ROOM_ZERO_BOUNDS.floorY - 24, item.radius * 2, 56)
        .setInteractive();

      zone.on('pointerdown', () => {
        if (this.paused || this.isTransitioning) {
          return;
        }
        if (this.isSleepingOnSofa && item.id === 'sofa') {
          this.standUpFromSofa();
          return;
        }
        if (this.activeInteractable?.id === item.id) {
          this.triggerInteraction(item);
        }
      });
    }
  }

  getInitialControlSource() {
    const hasTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)')?.matches ||
        (navigator?.maxTouchPoints || 0) > 0);
    return hasTouch ? 'touch' : 'keyboard';
  }

  createPromptAndFeedback() {
    // Dica em camada HTML fixa com animação GPU-acelerada (longe da barra de vida e sem pesar no canvas)
    this.hintText = null;
    if (typeof document !== 'undefined') {
      const staleHint = document.getElementById('room-zero-hint');
      if (staleHint) {
        staleHint.remove();
      }
      const el = document.createElement('div');
      el.id = 'room-zero-hint';
      el.style.position = 'fixed';
      el.style.left = '50%';
      el.style.bottom = 'clamp(10px, 3vh, 26px)';
      el.style.transform = 'translate3d(-50%, 8px, 0)';
      el.style.opacity = '0';
      el.style.transition = 'opacity 260ms ease, transform 260ms ease';
      el.style.fontFamily = '"Varela Round", sans-serif';
      el.style.fontSize = 'clamp(12px, 2.5vh, 18px)';
      el.style.color = '#f6b94e';
      el.style.backgroundColor = 'rgba(13, 17, 23, 0.92)';
      el.style.padding = '6px 14px';
      el.style.borderRadius = '6px';
      el.style.pointerEvents = 'none';
      el.style.userSelect = 'none';
      el.style.zIndex = '19';
      el.style.whiteSpace = 'nowrap';
      const root = document.getElementById('app') || document.body;
      root.appendChild(el);
      this.hintOverlayEl = el;
    }

    this.feedbackText = this.add
      .text(ROOM_ZERO_BOUNDS.width / 2, ROOM_ZERO_BOUNDS.height - 26, '', {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: '9px',
        color: '#ffffff',
        backgroundColor: 'rgba(13, 17, 23, 0.92)',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5, 1)
      .setDepth(50)
      .setVisible(false);
  }

  showInteractHint(activeSource) {
    if (!this.hintOverlayEl) {
      return;
    }
    this.hintVisible = true;
    this.idleSinceInteractMs = 0;
    if (this.hintTimer) {
      this.hintTimer.remove(false);
      this.hintTimer = null;
    }
    if (this.hintHideTimer) {
      clearTimeout(this.hintHideTimer);
      this.hintHideTimer = null;
    }

    this.hintOverlayEl.textContent = getInteractHintMessage(activeSource);
    requestAnimationFrame(() => {
      if (this.hintOverlayEl && this.hintVisible) {
        this.hintOverlayEl.style.opacity = '1';
        this.hintOverlayEl.style.transform = 'translate3d(-50%, 0, 0)';
      }
    });

    this.hintTimer = this.time.delayedCall(HINT_DURATION_MS, () => {
      this.hideInteractHint();
    });
  }

  hideInteractHint({ immediate = false } = {}) {
    this.hintVisible = false;
    if (this.hintTimer) {
      this.hintTimer.remove(false);
      this.hintTimer = null;
    }
    if (this.hintHideTimer) {
      clearTimeout(this.hintHideTimer);
      this.hintHideTimer = null;
    }
    if (!this.hintOverlayEl) {
      return;
    }
    if (immediate) {
      this.hintOverlayEl.style.opacity = '0';
      this.hintOverlayEl.style.transform = 'translate3d(-50%, 8px, 0)';
      return;
    }
    this.hintOverlayEl.style.opacity = '0';
    this.hintOverlayEl.style.transform = 'translate3d(-50%, 6px, 0)';
  }

  createControls() {
    this.inputManager = new InputManager(this, {
      touchLayout: {
        tamanho: this.prefs.toqueTamanho,
        posicao: this.prefs.toquePosicao
      },
      onGamepadDisconnect: () => this.openPause('gamepad'),
      onTouchPause: () => this.togglePause()
    });
  }

  createPauseOverlay() {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.creditsOverlay = new CreditsOverlay({
      onClose: () => {
        if (this.paused) {
          this.syncPauseUi();
        }
      },
      getDevMode: () => Boolean(this.globalPlayerState?.devMode),
      onToggleDevMode: () => {
        const nextEnabled = !this.globalPlayerState?.devMode;
        const saved = setGlobalDevMode(storage, this.globalPlayerState, nextEnabled);
        this.globalPlayerState = saved.state;
        return Boolean(this.globalPlayerState.devMode);
      }
    });
    this.pauseOverlay = new PauseOverlay({
      onResume: () => this.closePause(),
      onRestart: () => {
        this.closePause();
        this.scene.restart({ spawnX: ROOM_ZERO_BOUNDS.spawnX });
      },
      onResetAllProgress: () => {
        clearSaveProgress(storage);
        this.saveState = loadSave(storage).save;
        this.globalPlayerState = resetGlobalPlayerState(storage);
        this.hp = this.globalPlayerState.hp;
        this.lastSavedHp = Math.round(this.hp);
        this.syncHealthHud();
        this.closePause();
        this.scene.start('StartScreenScene');
      },
      onToggleComfort: () => {
        this.prefs = savePrefs(storage, {
          confortoVisual: !this.prefs.confortoVisual
        }).prefs;
        this.syncPauseUi();
      },
      onChangeTouchLayout: (partial) => {
        this.prefs = savePrefs(storage, partial).prefs;
        if (this.inputManager) {
          this.inputManager.applyTouchLayout({
            tamanho: this.prefs.toqueTamanho,
            posicao: this.prefs.toquePosicao
          });
        }
        this.syncPauseUi();
      },
      onChangeVolumes: (partial) => {
        this.prefs = savePrefs(storage, partial).prefs;
        this.audio?.setVolumes({
          musicVolume: this.prefs.volumeMusica,
          sfxVolume: this.prefs.volumeEfeitos
        });
        this.syncPauseUi();
      },
      onOpenMap: () => this.returnToMap(),
      onOpenCredits: () => {
        if (this.pauseOverlay) {
          this.pauseOverlay.update({ visible: false });
        }
        if (this.creditsOverlay) {
          this.creditsOverlay.show();
        }
      }
    });
  }

  syncPauseUi(reason = 'manual') {
    if (!this.pauseOverlay) {
      return;
    }
    this.pauseOverlay.update({
      visible: this.paused,
      reason,
      canResume: true,
      canOpenMap: !this.doorBlockedUntilStudy,
      prefs: this.prefs,
      controlMode: this.inputManager?.state?.activeSource || 'keyboard'
    });
  }

  openPause(reason = 'manual') {
    if (this.isTransitioning || this.paused) {
      return;
    }
    this.paused = true;
    this.physics.pause();
    if (this.tweens) {
      this.tweens.pauseAll();
    }
    if (this.anims) {
      this.anims.pauseAll();
    }
    if (this.time) {
      this.time.paused = true;
    }
    if (this.speechBubble) {
      this.speechBubble.setPaused(true);
    }
    if (this.inputManager) {
      this.inputManager.releaseAll();
    }
    this.syncPauseUi(reason);
  }

  closePause() {
    if (!this.paused) {
      return;
    }
    this.paused = false;
    this.physics.resume();
    if (this.tweens) {
      this.tweens.resumeAll();
    }
    if (this.anims) {
      this.anims.resumeAll();
    }
    if (this.time) {
      this.time.paused = false;
    }
    if (this.speechBubble) {
      this.speechBubble.setPaused(false);
    }
    if (this.creditsOverlay) {
      this.creditsOverlay.hide();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
  }

  togglePause() {
    if (this.paused) {
      this.closePause();
    } else {
      this.openPause('manual');
    }
  }

  returnToMap({ walkToNode = null } = {}) {
    if (this.isTransitioning) {
      return;
    }
    this.isTransitioning = true;
    this.persistHpIfChanged();
    this.closePause();
    playIrisClose({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      durationMs: 360,
      onComplete: () => {
        this.scene.start('WorldMapScene', {
          node: 0,
          irisOpen: true,
          walkToNode,
          fromRoomZero: true
        });
      }
    });
  }

  syncHealthHud() {
    if (!this.healthHud) {
      return;
    }
    this.healthHud.update({
      hp: Math.round(this.hp),
      maxHp: MAX_HP,
      lives: this.globalPlayerState?.lives ?? 4,
      codeLines: this.globalPlayerState?.codeLines ?? 0,
      pendrivesCount: 0,
      points: 0,
      remainingSeconds: 0,
      keyboardAmmo: this.globalPlayerState?.keyboardAmmo ?? 0,
      comboCount: 0,
      coffeeActive: false,
      coffeeTimer: 0
    });
  }

  persistHpIfChanged() {
    const roundedHp = Math.max(1, Math.min(MAX_HP, Math.round(this.hp)));
    if (roundedHp === this.lastSavedHp) {
      return;
    }
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const saved = saveGlobalPlayerState(storage, {
      ...this.globalPlayerState,
      hp: roundedHp
    });
    this.globalPlayerState = saved.state;
    this.lastSavedHp = roundedHp;
  }

  spawnRecoveryHearts() {
    getSoundEngine().playSfx('guanabara-encher-vida');
    if (!this.textures?.exists('shield-heart')) {
      return;
    }
    const originX = this.player?.sprite?.x ?? SOFA_REST_POSITION.x;
    const originY = (this.player?.sprite?.y ?? SOFA_REST_POSITION.y) - 10;
    const comfort = Boolean(this.prefs?.confortoVisual);
    const heartCount = comfort ? 5 : 12;

    for (let i = 0; i < heartCount; i += 1) {
      const wave = i % 2;
      const spread = heartCount > 1 ? (i / (heartCount - 1)) * 2 - 1 : 0;
      const startX = originX + spread * 10;
      const startY = originY - (i % 3) * 2;
      const driftX = spread * (comfort ? 14 : 22);
      const riseY = (comfort ? 28 : 38) + (i % 4) * 7;
      const swayAmp = comfort ? 2 : 5 + (i % 3) * 2;
      const phase = i * 1.1;
      const targetScale = 0.72 + (i % 3) * 0.22;
      const delay = i * 55 + wave * 90;
      const duration = 1150 + (i % 3) * 180;

      const heart = this.add
        .image(startX, startY, 'shield-heart')
        .setDepth(45)
        .setScale(0.2)
        .setAlpha(0);

      // Pop-in elástico logo ao surgir
      this.tweens.add({
        targets: heart,
        scale: targetScale,
        alpha: 1,
        delay,
        duration: 210,
        ease: 'Back.easeOut'
      });

      // Subida flutuante com balanço senoidal, leve inclinação e fade suave no final
      this.tweens.addCounter({
        from: 0,
        to: 1,
        delay,
        duration,
        ease: 'Sine.easeOut',
        onUpdate: (tween) => {
          const t = tween.getValue();
          const sway = Math.sin(t * Math.PI * 2.5 + phase) * swayAmp * t;
          heart.setPosition(startX + driftX * t + sway, startY - riseY * t);
          if (!comfort) {
            heart.setRotation(Math.sin(t * Math.PI * 3 + phase) * 0.24);
          }
          if (t > 0.6) {
            heart.setAlpha(Math.max(0, 1 - (t - 0.6) / 0.4));
          }
        },
        onComplete: () => {
          heart.destroy();
        }
      });
    }
  }

  lieDownOnSofa() {
    this.isSleepingOnSofa = true;
    this.idleSinceInteractMs = 0;
    this.hideInteractHint();
    this.player.body.setAllowGravity(false);
    this.player.body.setVelocity(0, 0);
    this.player.facingRight = true;
    this.player.sprite.setFlipX(false);
    this.player.sprite.setPosition(SOFA_REST_POSITION.x, SOFA_REST_POSITION.y);
    this.player.startIdleAction('sleep');
  }

  standUpFromSofa() {
    if (!this.isSleepingOnSofa) {
      return;
    }
    this.isSleepingOnSofa = false;
    this.idleSinceInteractMs = 0;
    this.persistHpIfChanged();
    this.player.cancelIdleAction();
    this.player.body.setAllowGravity(true);

    // Emite o som de pulo padrão e já coloca o professor em pé no chão (sem animação de pulo)
    getSoundEngine().playSfx('guanabara-pulo');
    this.player.sprite.setPosition(SOFA_REST_POSITION.x, ROOM_ZERO_BOUNDS.floorY);
    this.player.body.setVelocity(0, 0);

    if (this.pendingWakeupDialogue) {
      this.pendingWakeupDialogue = false;
      this.startWakeupDialogue();
    }
  }

  getSpeechBubbleAnchor() {
    const px = this.player?.sprite?.x ?? SOFA_REST_POSITION.x;
    const py = (this.player?.sprite?.y ?? ROOM_ZERO_BOUNDS.floorY) - 32;
    return getPhaserPointViewportCenter(this, px, py);
  }

  startWakeupDialogue() {
    this.startDialogueLines(WAKEUP_DIALOGUE_LINES, { showHintAfter: true });
  }

  startDialogueLines(
    lines,
    { showHintAfter = false, mode = 'anchored', onComplete = null } = {}
  ) {
    this.dialogueState = createDialogueState(lines);
    this.dialogueShowHintAfter = Boolean(showHintAfter);
    this.dialogueMode = mode;
    this.dialogueOnComplete = onComplete;
    this.dialogueInputTracker = createDialogueInputTracker();
    if (!this.dialogueState.active || !this.speechBubble) {
      return;
    }
    this.hideInteractHint();
    this.dialogueGuardUntilMs = (this.time?.now ?? 0) + 220;
    const anchor = mode === 'bottom' ? {} : this.getSpeechBubbleAnchor();
    this.speechBubble.showLine(this.dialogueState.lines[0], {
      ...anchor,
      mode,
      comfortMode: Boolean(this.prefs?.confortoVisual),
      isContinuation: false
    });
  }

  handleDialogueAdvance() {
    if (!this.dialogueState?.active || !this.speechBubble || this.paused) {
      return;
    }
    if ((this.time?.now ?? 0) < this.dialogueGuardUntilMs) {
      return;
    }
    this.dialogueGuardUntilMs = (this.time?.now ?? 0) + 140;

    if (this.speechBubble.isTyping) {
      this.speechBubble.completeTyping();
      return;
    }

    const res = advanceDialogueState(this.dialogueState);
    this.dialogueState = res.state;
    if (res.finished) {
      const doneCallback = this.dialogueOnComplete;
      this.dialogueOnComplete = null;
      this.speechBubble.hide();
      this.idleSinceInteractMs = 0;
      this.interactionGuardUntilMs = Date.now() + 350;
      this.inputManager?.releaseAll();
      if (this.dialogueShowHintAfter) {
        this.dialogueShowHintAfter = false;
        this.showInteractHint(this.getInitialControlSource());
      }
      if (typeof doneCallback === 'function') {
        doneCallback();
      }
      return;
    }

    const anchor = this.dialogueMode === 'bottom' ? {} : this.getSpeechBubbleAnchor();
    this.speechBubble.showLine(this.dialogueState.lines[this.dialogueState.index], {
      ...anchor,
      mode: this.dialogueMode,
      comfortMode: Boolean(this.prefs?.confortoVisual),
      isContinuation: true
    });
  }

  bindDialogueExtraKeys() {
    if (typeof window === 'undefined') {
      return;
    }
    this.dialogueKeyHandler = (event) => {
      if (this.paused || this.isTransitioning || this.dialogueState?.active) {
        return;
      }
      if (
        this.isSleepingOnSofa &&
        (event.code === 'Enter' ||
          event.code === 'KeyX' ||
          event.code === 'KeyZ')
      ) {
        event.preventDefault();
        this.standUpFromSofa();
      }
    };
    window.addEventListener('keydown', this.dialogueKeyHandler);
  }

  toggleLamp() {
    this.lampOn = !this.lampOn;
    if (this.backgroundImage) {
      this.backgroundImage
        .setTexture(this.lampOn ? 'fase-0-cenario' : 'fase-0-cenario-apagado')
        .setDisplaySize(ROOM_ZERO_BOUNDS.width, ROOM_ZERO_BOUNDS.height);
    }
  }

  applyComputerZoomProgress(t) {
    const cam = this.cameras?.main;
    if (!cam) {
      return;
    }
    const startX = ROOM_ZERO_BOUNDS.width / 2;
    const startY = ROOM_ZERO_BOUNDS.height / 2;
    const targetX = 264;
    const targetY = 106;
    const zoom = 1 + (3.5 - 1) * t;
    const cx = startX + (targetX - startX) * t;
    const cy = startY + (targetY - startY) * t;
    cam.setZoom(zoom);
    cam.centerOn(cx, cy);
  }

  openComputerWithZoom() {
    if (this.youtubeOpen || this.isTransitioning) {
      return;
    }
    const alreadyDown = Boolean(this.globalPlayerState?.computerInternetDown);
    const runIntroCutscene = !alreadyDown;
    this.youtubeOpen = true;
    this.computerCutsceneActive = true;
    this.isTransitioning = true;
    this.hideInteractHint();
    this.player.body.setVelocity(0, 0);

    const comfort = Boolean(this.prefs?.confortoVisual);
    const cam = this.cameras?.main;

    const launchYoutubeOverlay = () => {
      if (!this.youtubeOpen) {
        return;
      }
      if (this.youtubeOverlay) {
        this.youtubeOverlay.show({
          comfortMode: comfort,
          lockClose: true,
          initialBuffering: alreadyDown
        });
      }
      this.time.delayedCall(comfort ? 200 : 380, () => {
        if (runIntroCutscene) {
          this.startComputerIntroCutscene();
        } else {
          this.startComputerStillDownDialogue();
        }
      });
    };

    if (!cam || comfort) {
      launchYoutubeOverlay();
      this.isTransitioning = false;
      return;
    }

    if (this.computerZoomTween) {
      this.computerZoomTween.stop();
      this.computerZoomTween = null;
    }

    cam.removeBounds();
    const state = { t: 0 };
    let overlayShown = false;

    this.computerZoomTween = this.tweens.add({
      targets: state,
      t: 1,
      duration: 560,
      ease: 'Cubic.easeInOut',
      onUpdate: () => {
        this.applyComputerZoomProgress(state.t);
        if (!overlayShown && state.t >= 0.68) {
          overlayShown = true;
          launchYoutubeOverlay();
        }
      },
      onComplete: () => {
        this.computerZoomTween = null;
        this.applyComputerZoomProgress(1);
        if (!overlayShown) {
          overlayShown = true;
          launchYoutubeOverlay();
        }
        this.isTransitioning = false;
      }
    });
  }

  startComputerIntroCutscene() {
    if (!this.youtubeOpen || !this.computerCutsceneActive) {
      return;
    }
    this.startDialogueLines(COMPUTER_INTRO_DIALOGUE_PART1, {
      mode: 'bottom',
      onComplete: () => {
        if (!this.youtubeOpen || !this.youtubeOverlay) {
          return;
        }
        // Interrompe a animação do professor e mostra o ícone de CARREGANDO no YouTube
        this.youtubeOverlay.setBuffering(true);
        const freezeWaitMs = this.prefs?.confortoVisual ? 420 : 800;
        this.time.delayedCall(freezeWaitMs, () => {
          if (!this.youtubeOpen) {
            return;
          }
          this.startDialogueLines(COMPUTER_INTRO_DIALOGUE_PART2, {
            mode: 'bottom',
            onComplete: () => {
              this.computerCutsceneActive = false;
              this.doorBlockedUntilStudy = false;
              this.pendingPostZoomLine = COMPUTER_INTRO_POST_ZOOM_LINE;
              const storage =
                typeof window !== 'undefined' ? window.localStorage : null;
              const saved = saveGlobalPlayerState(storage, {
                ...this.globalPlayerState,
                computerInternetDown: true
              });
              this.globalPlayerState = saved.state;
              if (this.youtubeOverlay) {
                this.youtubeOverlay.close({ force: true });
              }
            }
          });
        });
      }
    });
  }

  startComputerStillDownDialogue() {
    if (!this.youtubeOpen || !this.computerCutsceneActive) {
      return;
    }
    const currentIdx = this.globalPlayerState?.computerStillDownIndex ?? 0;
    const { text, nextIndex } = nextComputerStillDownMessage(currentIdx);
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const saved = saveGlobalPlayerState(storage, {
      ...this.globalPlayerState,
      computerInternetDown: true,
      computerStillDownIndex: nextIndex
    });
    this.globalPlayerState = saved.state;

    this.startDialogueLines([text], {
      mode: 'bottom',
      onComplete: () => {
        this.computerCutsceneActive = false;
        if (this.youtubeOverlay) {
          this.youtubeOverlay.close({ force: true });
        }
      }
    });
  }

  finishComputerZoomOut() {
    this.youtubeOpen = false;
    this.isTransitioning = false;
    this.idleSinceInteractMs = 0;
    this.interactionGuardUntilMs = Date.now() + 350;
    this.inputManager?.releaseAll();
    if (this.pendingPostZoomLine) {
      const line = this.pendingPostZoomLine;
      this.pendingPostZoomLine = null;
      this.startDialogueLines([line], { mode: 'anchored' });
    }
  }

  zoomOutFromComputer() {
    this.inputManager?.releaseAll();
    const comfort = Boolean(this.prefs?.confortoVisual);
    const cam = this.cameras?.main;

    if (!cam || comfort || cam.zoom <= 1.02) {
      this.finishComputerZoomOut();
      return;
    }

    if (this.computerZoomTween) {
      this.computerZoomTween.stop();
      this.computerZoomTween = null;
    }

    this.isTransitioning = true;
    const state = { t: 1 };

    this.computerZoomTween = this.tweens.add({
      targets: state,
      t: 0,
      duration: 540,
      ease: 'Cubic.easeInOut',
      onUpdate: () => {
        this.applyComputerZoomProgress(state.t);
      },
      onComplete: () => {
        this.computerZoomTween = null;
        cam.setBounds(0, 0, ROOM_ZERO_BOUNDS.width, ROOM_ZERO_BOUNDS.height);
        cam.setZoom(1);
        cam.setScroll(0, 0);
        this.finishComputerZoomOut();
      }
    });
  }

  triggerInteraction(item) {
    if (!item) {
      return;
    }
    this.idleSinceInteractMs = 0;
    this.hideInteractHint();
    if (item.id === 'sofa') {
      this.lieDownOnSofa();
      return;
    }
    if (item.id === 'abajour') {
      this.toggleLamp();
      return;
    }
    if (item.id === 'porta') {
      if (this.doorBlockedUntilStudy) {
        const { text, nextIndex } = nextDoorBlockedMessage(this.doorBlockedIndex);
        this.doorBlockedIndex = nextIndex;
        this.startDialogueLines([text]);
        return;
      }
      this.returnToMap();
      return;
    }
    if (item.id === 'computador') {
      this.openComputerWithZoom();
      return;
    }
    this.feedbackText.setText(item.feedback).setVisible(true);
    if (this.feedbackTimer) {
      this.feedbackTimer.remove(false);
    }
    this.feedbackTimer = this.time.delayedCall(FEEDBACK_DURATION_MS, () => {
      if (this.feedbackText) {
        this.feedbackText.setVisible(false);
      }
    });
  }

  update(_time, delta) {
    if (this.isTransitioning) {
      return;
    }

    const input = this.inputManager.sample();
    if (this.youtubeOpen) {
      this.player.body.setVelocity(0, 0);
      if (this.computerCutsceneActive && input.pauseJustPressed) {
        this.togglePause();
        return;
      }
      if (this.paused) {
        return;
      }
      if (this.dialogueState?.active) {
        const dirHeld = Boolean(input.left || input.right);
        const dirJustPressed = dirHeld && !this.prevDialogueDirHeld;
        this.prevDialogueDirHeld = dirHeld;
        if (input.jumpJustPressed || input.fireJustPressed || dirJustPressed) {
          this.handleDialogueAdvance();
        }
        return;
      }
      if (
        !this.computerCutsceneActive &&
        (input.pauseJustPressed || input.jumpJustPressed) &&
        this.youtubeOverlay &&
        Date.now() >= this.youtubeOverlay.openGuardUntil
      ) {
        this.youtubeOverlay.close();
      }
      return;
    }

    if (input.pauseJustPressed) {
      this.togglePause();
      return;
    }

    if (this.paused) {
      return;
    }

    if (this.hintVisible && input.switched && this.hintOverlayEl) {
      this.hintOverlayEl.textContent = getInteractHintMessage(input.activeSource);
    }

    const dtMs = Math.min(50, Math.max(0, delta || 16.67));
    const dt = dtMs / 1000;

    if (this.isSleepingOnSofa) {
      if (
        input.left ||
        input.right ||
        input.jumpJustPressed ||
        input.run ||
        input.fireJustPressed
      ) {
        this.standUpFromSofa();
      } else {
        this.player.body.setVelocity(0, 0);
        if (this.hp < MAX_HP) {
          this.hp = Math.min(MAX_HP, this.hp + SOFA_HEAL_RATE_PER_SEC * dt);
          this.syncHealthHud();
          this.persistHpIfChanged();
          if (this.hp >= MAX_HP) {
            this.spawnRecoveryHearts();
          }
        }
      }
      return;
    }

    if (this.dialogueState?.active) {
      this.player.body.setVelocity(0, 0);
      if (this.player.sprite.anims.currentAnim?.key !== 'professor-idle') {
        this.player.sprite.play('professor-idle', true);
      }
      if (this.speechBubble) {
        if (this.dialogueMode === 'bottom') {
          this.speechBubble.syncPosition();
        } else {
          const anchor = this.getSpeechBubbleAnchor();
          this.speechBubble.setPosition(anchor.x, anchor.y);
        }
      }
      if (hasDialogueAdvanceInput(input, this.dialogueInputTracker)) {
        this.handleDialogueAdvance();
      }
      return;
    }

    if (!this.hintVisible) {
      this.idleSinceInteractMs += dtMs;
      if (this.idleSinceInteractMs >= HINT_IDLE_DELAY_MS) {
        this.showInteractHint(input.activeSource);
      }
    }

    // Movimento puramente lateral no cômodo fechado (sem pulo e sem rolagem de tela)
    this.player.step(
      {
        ...input,
        jumpJustPressed: false,
        jumpHeld: false
      },
      dt,
      { hasFloorAhead: true, hasFloorUnder: true, isDangerousDrop: false }
    );

    const clampedX = clampRoomZeroX(this.player.sprite.x);
    if (clampedX !== this.player.sprite.x) {
      this.player.sprite.x = clampedX;
      this.player.body.setVelocityX(0);
    }

    const nearest = findNearestInteractable(this.player.sprite.x);
    this.activeInteractable = nearest;

    if (nearest && input.jumpJustPressed && Date.now() >= this.interactionGuardUntilMs) {
      this.triggerInteraction(nearest);
    }
  }

  cleanup() {
    if (this.audio && this.audio.currentTrackId === 'fase0-casa') {
      this.audio.stopMusic({ fadeOutMs: 250 });
    }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('mp-black-stage-active');
      document.body.classList.remove('mp-black-stage-active');
    }
    this.persistHpIfChanged();
    if (this.healthHud) {
      this.healthHud.destroy();
      this.healthHud = null;
    }
    if (this.mapPreloadTimer) {
      clearTimeout(this.mapPreloadTimer);
      this.mapPreloadTimer = null;
    }
    if (this.hintHideTimer) {
      clearTimeout(this.hintHideTimer);
      this.hintHideTimer = null;
    }
    if (this.hintOverlayEl) {
      this.hintOverlayEl.remove();
      this.hintOverlayEl = null;
    }
    if (this.hintTimer) {
      this.hintTimer.remove(false);
      this.hintTimer = null;
    }
    if (this.feedbackTimer) {
      this.feedbackTimer.remove(false);
      this.feedbackTimer = null;
    }
    if (this.inputManager) {
      this.inputManager.destroy();
      this.inputManager = null;
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.destroy();
      this.pauseOverlay = null;
    }
    if (this.creditsOverlay) {
      this.creditsOverlay.destroy();
      this.creditsOverlay = null;
    }
    if (this.dialogueKeyHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.dialogueKeyHandler);
      this.dialogueKeyHandler = null;
    }
    if (this.speechBubble) {
      this.speechBubble.destroy();
      this.speechBubble = null;
    }
    if (this.youtubeOverlay) {
      this.youtubeOverlay.destroy();
      this.youtubeOverlay = null;
    }
    if (this.player) {
      this.player.destroy();
      this.player = null;
    }
  }
}
