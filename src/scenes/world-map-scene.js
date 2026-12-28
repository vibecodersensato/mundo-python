import Phaser from 'phaser';
import { getSoundEngine } from '../audio/sound-engine.js';
import { MAX_HP } from '../logic/combat.js';
import {
  addRevealedTrail,
  isTrailRevealed,
  loadGlobalPlayerState,
  resetGlobalPlayerState,
  saveGlobalPlayerState,
  setGlobalDevMode
} from '../logic/player-state.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import {
  clearSaveProgress,
  clearStageProgress,
  loadSave
} from '../logic/save-storage.js';
import { LINES_PER_LIFE } from '../logic/stage-flow.js';
import {
  canEnterUnderConstructionStage,
  getUnderConstructionStageForNode
} from '../logic/under-construction.js';
import { getBundleManager } from '../objects/bundle-loader.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import {
  getElementViewportCenter,
  playIrisClose,
  playIrisOpen
} from '../ui/iris-transition.js';
import { PauseOverlay } from '../ui/pause-overlay.js';
import { HealthHud } from '../ui/health-hud.js';
import { SpeechBubble } from '../ui/speech-bubble.js';
import { TouchInput } from '../input/touch-input.js';
import {
  createDialogueInputTracker,
  hasDialogueAdvanceInput
} from '../logic/dialogue-standard.js';
import { advanceDialogueState, createDialogueState } from '../logic/room-zero.js';
import {
  computePolylineLength,
  getNextUnlockedNodeIndex,
  getStageIdForTrailNode,
  getTrailNodePosition,
  getTrailNodeState,
  getTrailSegmentPoints,
  isTrailNodeUnlocked,
  isTrailSegmentInWater,
  NODE_STATES,
  reverseTrailTravel,
  samplePolyline,
  TRAIL_NODE_COUNT
} from '../logic/world-map-trail.js';

const TRAIL_SPEED_NORM_PER_SEC = 0.38;
const MIN_TRAVEL_SEC = 0.22;
const STICK_DEADZONE = 0.5;
const MAP_IMAGE_SRC = 'assets/images/mapa/mapa-mundo.webp';
const PLAYER_SPRITE_SRC = 'assets/images/mapa/professor-pequeno.png';
const MAP_ICONS_SRC = 'assets/images/mapa/mapa-icones.png';
const SPRITE_FRAME_COUNT = 6;
const SPRITE_FPS = 10;
const IDLE_FRAME = 1;
const BREATH_SPEED_RAD_PER_SEC = 3.2;

export const FIRST_HOUSE_EXIT_DIALOGUE_LINES = Object.freeze([
  'Esse não é meu bairro! Onde estou?',
  'Parecem quatro mundos diferentes...',
  'Campo... Cachoeira... Neve... Floresta...',
  'Onde eu já vi essas coisas?'
]);

// Mantém a imagem já decodificada em memória para retorno instantâneo ao mapa
let cachedMapImageEl = null;
let preloadedExtras = false;

function getOrCreateMapImage() {
  if (cachedMapImageEl) {
    return cachedMapImageEl;
  }
  const img = document.createElement('img');
  img.src = MAP_IMAGE_SRC;
  img.alt = 'Mapa dos 4 mundos do Mundo Python';
  img.draggable = false;
  img.decoding = 'async';
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.display = 'block';
  img.style.objectFit = 'contain';
  img.style.imageRendering = 'auto';
  img.style.userSelect = 'none';
  cachedMapImageEl = img;
  return img;
}

export function preloadWorldMapAssets() {
  if (typeof document === 'undefined') {
    return;
  }
  const mapImg = getOrCreateMapImage();
  if (typeof mapImg.decode === 'function') {
    mapImg.decode().catch(() => {});
  }
  if (!preloadedExtras && typeof Image === 'function') {
    preloadedExtras = true;
    for (const src of [PLAYER_SPRITE_SRC, MAP_ICONS_SRC]) {
      const extra = new Image();
      extra.src = src;
      if (typeof extra.decode === 'function') {
        extra.decode().catch(() => {});
      }
    }
  }
}

const PLAYABLE_NODES = Object.freeze({
  0: Object.freeze({ sceneKey: 'RoomZeroScene', label: 'ENTRAR NA CASA' }),
  1: Object.freeze({ sceneKey: 'TestStageScene', stageId: '1-1', label: 'JOGAR 1-1' }),
  2: Object.freeze({ sceneKey: 'TestStageScene', stageId: '1-2', label: 'JOGAR 1-2' }),
  3: Object.freeze({ sceneKey: 'TestStageScene', stageId: '2-1', label: 'JOGAR 2-1' }),
  4: Object.freeze({ sceneKey: 'Stage22IntroScene', stageId: '2-2', label: 'JOGAR 2-2' })
});

export class WorldMapScene extends Phaser.Scene {
  constructor() {
    super('WorldMapScene');
    this.currentNode = 0;
    this.targetNode = 0;
    this.isMoving = false;
    this.moveElapsed = 0;
    this.moveDuration = MIN_TRAVEL_SEC;
    this.activeSegment = [];
    this.touchDir = 0;
    this.touchActionPressed = false;
    this.prevPadAction = false;
    this.prevPadPause = false;
    this.initialNode = 0;
    this.shouldOpenIris = false;
    this.fromRoomZero = false;
    this.autoWalkTarget = null;
    this.isTransitioning = false;
    this.menuOpen = false;
    this.speechBubble = null;
    this.dialogueState = null;
    this.dialogueOnComplete = null;
    this.dialogueGuardUntilMs = 0;
    this.animElapsed = 0;
    this.idleElapsed = 0;
    this.facingRight = true;
    this.lastNormPos = null;
    this.nodeArrowsEl = null;
    this.prevArrowEl = null;
    this.nextArrowEl = null;
  }

  init(data) {
    this.initialNode = Number.isInteger(data?.node) ? data.node : 0;
    this.shouldOpenIris = Boolean(data?.irisOpen);
    this.fromRoomZero = Boolean(data?.fromRoomZero);
    this.autoWalkTarget = Number.isInteger(data?.walkToNode) ? data.walkToNode : null;
  }

  create() {
    this.currentNode = this.initialNode ?? 0;
    this.targetNode = this.currentNode;
    this.isMoving = false;
    this.touchDir = 0;
    this.touchActionPressed = false;
    this.prevPadAction = false;
    this.prevPadPause = false;
    this.isTransitioning = false;
    this.menuOpen = false;
    this.animElapsed = 0;
    this.idleElapsed = 0;
    this.facingRight = true;
    this.lastNormPos = getTrailNodePosition(this.currentNode);

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    this.audio = getSoundEngine();
    this.audio.setVolumes({
      musicVolume: this.prefs.volumeMusica,
      sfxVolume: this.prefs.volumeEfeitos
    });
    this.audio.playMusic('mapa', { loop: true, fadeInMs: 400 });
    this.saveState = loadSave(storage).save;
    this.globalPlayerState = loadGlobalPlayerState(storage);

    this.cameras.main.setBackgroundColor('#000000');

    this.setupKeyboard();
    this.createOverlayHud();
    this.createMenuOverlays();
    this.speechBubble = new SpeechBubble({
      onAdvanceRequest: () => this.handleDialogueAdvance()
    });
    this.dialogueState = null;
    this.dialogueOnComplete = null;
    this.dialogueGuardUntilMs = 0;
    this.dialogueInputTracker = createDialogueInputTracker();
    this.placeMarker(getTrailNodePosition(this.currentNode));
    this.updateMarkerSprite({ frame: IDLE_FRAME, inWater: false, facingRight: this.facingRight });
    this.updateNodeLabel();
    this.updateVitalsHud();
    this.trailDotTimers = [];
    this.pendingTrailReveal = this.findPendingTrailReveal();

    // Desenha imediatamente todos os caminhos entre fases já liberados anteriormente
    for (let fromNode = 0; fromNode < TRAIL_NODE_COUNT - 1; fromNode += 1) {
      const toNode = fromNode + 1;
      if (isTrailRevealed(this.globalPlayerState, fromNode, toNode)) {
        this.renderTrailDots(fromNode, toNode, { animate: false, clear: false });
      }
    }

    // Se houver caminho novo a revelar, prepara o ícone do destino (oculto em 0→1 ou cadeado vermelho em k→k+1)
    if (this.pendingTrailReveal) {
      const { fromNode, toNode } = this.pendingTrailReveal;
      const targetIcon = this.getStageIconElement(toNode);
      if (targetIcon) {
        if (fromNode === 0) {
          targetIcon.style.opacity = '0';
          targetIcon.style.transform = 'translate(-50%, -70%) scale(0)';
        } else {
          // Cadeado vermelho até a trilha terminar de aparecer
          targetIcon.style.backgroundPosition = '100% 0%';
        }
      }
    }

    const shouldPlayFirstExitDialogue =
      this.fromRoomZero &&
      this.currentNode === 0 &&
      !this.globalPlayerState?.mapFirstExitDialogueSeen;

    const runPendingTrailReveal = () => {
      if (this.pendingTrailReveal) {
        const { fromNode, toNode } = this.pendingTrailReveal;
        this.pendingTrailReveal = null;
        this.isTransitioning = true;
        this.revealTrailSegment(fromNode, toNode, () => {
          this.isTransitioning = false;
          this.updateNodeLabel();
        });
        return;
      }
      this.isTransitioning = false;
      this.updateNodeLabel();
    };

    const startAfterOpen = () => {
      if (shouldPlayFirstExitDialogue) {
        const saved = saveGlobalPlayerState(storage, {
          ...this.globalPlayerState,
          mapFirstExitDialogueSeen: true
        });
        this.globalPlayerState = saved.state;
        this.isTransitioning = false;
        this.startFirstExitDialogue(runPendingTrailReveal);
        return;
      }
      runPendingTrailReveal();
    };

    if (this.shouldOpenIris) {
      this.isTransitioning = true;
      requestAnimationFrame(() => {
        const center = getElementViewportCenter(this.markerEl);
        playIrisOpen({
          x: center.x,
          y: center.y,
          durationMs: 420,
          onComplete: startAfterOpen
        });
      });
    } else if (shouldPlayFirstExitDialogue || this.pendingTrailReveal) {
      startAfterOpen();
    }

    const stopMapAndCleanup = () => {
      if (this.audio && this.audio.currentTrackId === 'mapa') {
        this.audio.stopMusic({ fadeOutMs: 250 });
      }
      this.destroyOverlayHud();
    };
    this.events.once('shutdown', stopMapAndCleanup);
    this.events.once('destroy', stopMapAndCleanup);
  }

  setupKeyboard() {
    if (!this.input?.keyboard) {
      this.cursors = null;
      this.keyA = null;
      this.keyD = null;
      this.actionKeys = [];
      return;
    }
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyEsc = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.actionKeys = [
      this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
      this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
      this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.X)
    ];
  }

  createMenuOverlays() {
    this.destroyMenuOverlays();

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.creditsOverlay = new CreditsOverlay({
      onClose: () => {
        if (this.menuOpen) {
          this.syncPauseMenuUi();
        }
      },
      getDevMode: () => Boolean(this.globalPlayerState?.devMode),
      onToggleDevMode: () => {
        const nextEnabled = !this.globalPlayerState?.devMode;
        const saved = setGlobalDevMode(storage, this.globalPlayerState, nextEnabled);
        this.globalPlayerState = saved.state;
        const completed = this.saveState?.completedStages || {};
        if (!nextEnabled && !isTrailNodeUnlocked(this.currentNode, completed)) {
          let fallback = this.currentNode;
          while (fallback > 0 && !isTrailNodeUnlocked(fallback, completed)) {
            fallback -= 1;
          }
          this.currentNode = fallback;
          this.targetNode = fallback;
          this.lastNormPos = getTrailNodePosition(fallback);
          this.placeMarker(this.lastNormPos);
        }
        this.refreshCompletedChecks();
        this.updateNodeLabel();
        return Boolean(this.globalPlayerState.devMode);
      }
    });

    this.pauseOverlay = new PauseOverlay({
      onResume: () => this.closePauseMenu(),
      onRestart: () => this.closePauseMenu(),
      onResetStageProgress: () => {
        const stageId = getStageIdForTrailNode(this.currentNode);
        if (!stageId) {
          this.closePauseMenu();
          return;
        }
        const cleared = clearStageProgress(storage, this.saveState, stageId);
        this.saveState = cleared.save;
        this.refreshCompletedChecks();
        this.updateNodeLabel();
        this.closePauseMenu();
      },
      onResetAllProgress: () => {
        clearSaveProgress(storage);
        this.saveState = loadSave(storage).save;
        this.globalPlayerState = resetGlobalPlayerState(storage);
        this.currentNode = 0;
        this.targetNode = 0;
        this.lastNormPos = getTrailNodePosition(0);
        this.refreshCompletedChecks();
        this.clearTrailDots();
        this.closePauseMenu();
        this.destroyOverlayHud();
        this.scene.start('StartScreenScene');
      },
      onToggleComfort: () => {
        this.prefs = savePrefs(storage, {
          confortoVisual: !this.prefs.confortoVisual
        }).prefs;
        this.syncPauseMenuUi();
      },
      onChangeTouchLayout: (partial) => {
        this.prefs = savePrefs(storage, partial).prefs;
        this.touchInput?.applyLayout({
          tamanho: this.prefs.toqueTamanho,
          posicao: this.prefs.toquePosicao
        });
        this.syncPauseMenuUi();
      },
      onChangeVolumes: (partial) => {
        this.prefs = savePrefs(storage, partial).prefs;
        this.audio?.setVolumes({
          musicVolume: this.prefs.volumeMusica,
          sfxVolume: this.prefs.volumeEfeitos
        });
        this.syncPauseMenuUi();
      },
      onOpenMap: () => this.closePauseMenu(),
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

  destroyMenuOverlays() {
    if (this.pauseOverlay) {
      this.pauseOverlay.destroy();
      this.pauseOverlay = null;
    }
    if (this.creditsOverlay) {
      this.creditsOverlay.destroy();
      this.creditsOverlay = null;
    }
  }

  syncPauseMenuUi() {
    if (!this.pauseOverlay) {
      return;
    }
    const hasTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)')?.matches ||
        (navigator?.maxTouchPoints || 0) > 0);
    this.pauseOverlay.update({
      visible: this.menuOpen,
      reason: 'manual',
      canResume: true,
      canOpenMap: false,
      prefs: this.prefs,
      controlMode: hasTouch ? 'touch' : 'keyboard'
    });
  }

  openPauseMenu() {
    if (this.isTransitioning) {
      return;
    }
    this.menuOpen = true;
    this.touchDir = 0;
    this.speechBubble?.setPaused(true);
    this.syncPauseMenuUi();
  }

  closePauseMenu() {
    this.menuOpen = false;
    this.speechBubble?.setPaused(false);
    if (this.creditsOverlay) {
      this.creditsOverlay.hide();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
  }

  getSpeechBubbleAnchor() {
    if (this.markerEl && typeof this.markerEl.getBoundingClientRect === 'function') {
      const rect = this.markerEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height * 0.12
        };
      }
    }
    return getElementViewportCenter(this.markerEl);
  }

  startFirstExitDialogue(onComplete = null) {
    this.dialogueState = createDialogueState(FIRST_HOUSE_EXIT_DIALOGUE_LINES);
    this.dialogueOnComplete = onComplete;
    this.dialogueInputTracker = createDialogueInputTracker();
    this.updateNodeLabel();
    if (!this.dialogueState.active || !this.speechBubble) {
      this.dialogueState = null;
      if (typeof onComplete === 'function') {
        onComplete();
      }
      return;
    }
    this.dialogueGuardUntilMs = (this.time?.now ?? 0) + 220;
    const anchor = this.getSpeechBubbleAnchor();
    this.speechBubble.showLine(this.dialogueState.lines[0], {
      ...anchor,
      comfortMode: Boolean(this.prefs?.confortoVisual),
      isContinuation: false
    });
  }

  handleDialogueAdvance() {
    if (!this.dialogueState?.active || !this.speechBubble || this.menuOpen) {
      return;
    }
    if ((this.time?.now ?? 0) < this.dialogueGuardUntilMs) {
      return;
    }
    if (this.speechBubble.isTyping) {
      this.speechBubble.completeTyping();
      this.dialogueGuardUntilMs = (this.time?.now ?? 0) + 120;
      return;
    }
    const next = advanceDialogueState(this.dialogueState);
    this.dialogueState = next.state;
    if (next.finished) {
      this.speechBubble.hide();
      const cb = this.dialogueOnComplete;
      this.dialogueOnComplete = null;
      this.updateNodeLabel();
      if (typeof cb === 'function') {
        cb();
      }
      return;
    }
    this.dialogueGuardUntilMs = (this.time?.now ?? 0) + 140;
    const anchor = this.getSpeechBubbleAnchor();
    this.speechBubble.showLine(this.dialogueState.lines[this.dialogueState.index], {
      ...anchor,
      comfortMode: Boolean(this.prefs?.confortoVisual),
      isContinuation: true
    });
  }

  togglePauseMenu() {
    if (this.menuOpen) {
      this.closePauseMenu();
    } else {
      this.openPauseMenu();
    }
  }

  createOverlayHud() {
    this.destroyOverlayHud();

    const root = document.getElementById('app') || document.body;

    // Camada de mapa em resolução nativa (2688×1512) sem perda de pixelArt 320×180
    const hud = document.createElement('div');
    hud.id = 'world-map-hud';
    hud.style.position = 'fixed';
    hud.style.inset = '0';
    hud.style.backgroundColor = '#000000';
    hud.style.display = 'flex';
    hud.style.alignItems = 'center';
    hud.style.justifyContent = 'center';
    hud.style.zIndex = '12';
    hud.style.overflow = 'hidden';

    // Palco travado em 16:9 exato (mesma proporção de mapa-mundo.jpeg)
    const stage = document.createElement('div');
    stage.id = 'world-map-stage';
    stage.style.position = 'relative';
    stage.style.width = 'min(100vw, 177.7778vh)';
    stage.style.height = 'min(100vh, 56.25vw)';
    stage.style.aspectRatio = '16 / 9';
    stage.style.flexShrink = '0';

    const mapImg = getOrCreateMapImage();

    // Sprite animado do professor-pequeno (6×2 quadros: linha 0 chão, linha 1 água)
    const marker = document.createElement('div');
    marker.id = 'world-map-marker';
    marker.setAttribute('aria-label', 'Professor Guanabara no mapa');
    marker.style.position = 'absolute';
    marker.style.width = 'clamp(28px, 4.2%, 52px)';
    marker.style.aspectRatio = '1 / 1';
    marker.style.backgroundImage = `url("${PLAYER_SPRITE_SRC}")`;
    marker.style.backgroundSize = '600% 200%';
    marker.style.backgroundPosition = '0% 0%';
    marker.style.backgroundRepeat = 'no-repeat';
    marker.style.imageRendering = 'pixelated';
    marker.style.filter = 'drop-shadow(0 3px 3px rgba(0, 0, 0, 0.55))';
    marker.style.transform = 'translate(-50%, -88%) scaleX(1)';
    marker.style.transformOrigin = '50% 88%';
    marker.style.pointerEvents = 'none';
    marker.style.zIndex = '5';

    stage.append(mapImg);
    this.stageEl = stage;
    this.refreshCompletedChecks();
    stage.appendChild(marker);

    // Setas triangulares ancoradas exatamente sobre a caixa proporcional do personagem
    const nodeArrows = document.createElement('div');
    nodeArrows.id = 'world-map-node-arrows';
    nodeArrows.style.position = 'absolute';
    nodeArrows.style.width = 'clamp(28px, 4.2%, 52px)';
    nodeArrows.style.aspectRatio = '1 / 1';
    nodeArrows.style.transform = 'translate(-50%, -88%)';
    nodeArrows.style.pointerEvents = 'none';
    nodeArrows.style.zIndex = '6';

    const prevArrow = document.createElement('button');
    prevArrow.type = 'button';
    prevArrow.className = 'world-map-node-arrow world-map-node-arrow--left';
    prevArrow.setAttribute('aria-label', 'Voltar para a fase anterior');
    prevArrow.innerHTML = `
      <svg viewBox="0 0 16 16" width="100%" height="100%" shape-rendering="crispEdges" aria-hidden="true">
        <polygon points="15,1 1,8 15,15" fill="#f6b94e" stroke="#090a10" stroke-width="1" stroke-linejoin="miter"/>
      </svg>
    `;
    prevArrow.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!this.isMoving && !this.menuOpen && !this.isTransitioning) {
        this.startStep(-1);
      }
    });

    const nextArrow = document.createElement('button');
    nextArrow.type = 'button';
    nextArrow.className = 'world-map-node-arrow world-map-node-arrow--right';
    nextArrow.setAttribute('aria-label', 'Avançar para a próxima fase');
    nextArrow.innerHTML = `
      <svg viewBox="0 0 16 16" width="100%" height="100%" shape-rendering="crispEdges" aria-hidden="true">
        <polygon points="1,1 15,8 1,15" fill="#f6b94e" stroke="#090a10" stroke-width="1" stroke-linejoin="miter"/>
      </svg>
    `;
    nextArrow.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!this.isMoving && !this.menuOpen && !this.isTransitioning) {
        this.startStep(1);
      }
    });

    nodeArrows.append(prevArrow, nextArrow);
    stage.appendChild(nodeArrows);
    this.nodeArrowsEl = nodeArrows;
    this.prevArrowEl = prevArrow;
    this.nextArrowEl = nextArrow;

    // Controles e rótulo presos dentro dos limites exatos do mapa (16:9)
    const controls = document.createElement('div');
    controls.id = 'world-map-controls';
    controls.style.position = 'absolute';
    controls.style.inset = '0';
    controls.style.pointerEvents = 'none';
    controls.style.display = 'flex';
    controls.style.flexDirection = 'column';
    controls.style.justifyContent = 'space-between';
    controls.style.padding = 'clamp(6px, 2.2%, 16px) clamp(8px, 2.4%, 20px)';
    controls.style.zIndex = '10';
    controls.style.boxSizing = 'border-box';

    const topRow = document.createElement('div');
    topRow.style.height = '1px';

    this.healthHud = new HealthHud(this, {
      onTogglePause: () => this.togglePauseMenu(),
      showTimer: false,
      showStageCounters: false
    });

    const bottomRow = document.createElement('div');
    bottomRow.style.display = 'flex';
    bottomRow.style.justifyContent = 'space-between';
    bottomRow.style.alignItems = 'center';
    bottomRow.style.gap = '12px';

    const makeArrowButton = (label, ariaLabel, dir) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.setAttribute('aria-label', ariaLabel);
      btn.style.pointerEvents = 'auto';
      btn.style.minWidth = '56px';
      btn.style.minHeight = '56px';
      btn.style.fontFamily = '"Press Start 2P", monospace';
      btn.style.fontSize = '18px';
      btn.style.color = '#ffffff';
      btn.style.backgroundColor = 'rgba(24, 27, 39, 0.82)';
      btn.style.border = '2px solid #f6b94e';
      btn.style.borderRadius = '10px';
      btn.style.cursor = 'pointer';
      btn.style.touchAction = 'none';
      btn.style.userSelect = 'none';

      const press = (event) => {
        event.preventDefault();
        this.touchDir = dir;
        if (!this.isMoving) {
          this.tryStartMove(dir);
        } else if (dir === -Math.sign(this.targetNode - this.currentNode)) {
          this.reverseCurrentMove();
        }
      };
      const release = () => {
        if (this.touchDir === dir) {
          this.touchDir = 0;
        }
      };

      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('pointercancel', release);
      return btn;
    };

    const leftBtn = makeArrowButton('←', 'Ir para o ponto anterior', -1);
    leftBtn.className = 'world-map-legacy-arrow';
    const rightBtn = makeArrowButton('→', 'Ir para o próximo ponto', 1);
    rightBtn.className = 'world-map-legacy-arrow';

    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.id = 'world-map-action-btn';
    actionBtn.textContent = 'JOGAR 1-1';
    actionBtn.style.pointerEvents = 'auto';
    actionBtn.style.minHeight = '50px';
    actionBtn.style.padding = '0 18px';
    actionBtn.style.fontFamily = '"Press Start 2P", monospace';
    actionBtn.style.fontSize = '11px';
    actionBtn.style.color = '#0d1117';
    actionBtn.style.backgroundColor = '#f6b94e';
    actionBtn.style.border = '2px solid #0d1117';
    actionBtn.style.borderRadius = '10px';
    actionBtn.style.cursor = 'pointer';
    actionBtn.style.touchAction = 'manipulation';
    actionBtn.style.userSelect = 'none';
    actionBtn.style.boxShadow = '0 3px 0 #0d1117';
    actionBtn.hidden = true;
    actionBtn.addEventListener('click', (event) => {
      event.preventDefault();
      this.touchActionPressed = true;
    });

    bottomRow.append(leftBtn, actionBtn, rightBtn);
    controls.append(topRow, bottomRow);
    stage.appendChild(controls);
    hud.appendChild(stage);
    root.appendChild(hud);

    this.hudEl = hud;
    this.markerEl = marker;
    this.actionBtnEl = actionBtn;
    this.touchSample = null;
    this.touchInput = new TouchInput({
      tamanho: this.prefs?.toqueTamanho || 'grande',
      posicao: this.prefs?.toquePosicao || 'media'
    });
    if (this.touchInput.visible) {
      leftBtn.style.visibility = 'hidden';
      leftBtn.style.pointerEvents = 'none';
      rightBtn.style.visibility = 'hidden';
      rightBtn.style.pointerEvents = 'none';
    }
  }

  refreshCompletedChecks() {
    if (!this.stageEl) {
      return;
    }
    for (const old of this.stageEl.querySelectorAll('.world-map-node-icon')) {
      old.remove();
    }
    const completed = this.saveState?.completedStages || {};
    const devMode = Boolean(this.globalPlayerState?.devMode);
    for (let nodeIdx = 1; nodeIdx < TRAIL_NODE_COUNT; nodeIdx += 1) {
      const stageId = getStageIdForTrailNode(nodeIdx);
      const state = getTrailNodeState(nodeIdx, completed, { devMode });
      const pt = getTrailNodePosition(nodeIdx);

      // spritesheet mapa-icones.png (3×1): 0 = check verde, 1 = ! amarelo, 2 = cadeado vermelho
      const iconIndex =
        state === NODE_STATES.COMPLETED ? 0 : state === NODE_STATES.AVAILABLE ? 1 : 2;
      const stateLabel =
        state === NODE_STATES.COMPLETED
          ? 'concluída'
          : state === NODE_STATES.AVAILABLE
            ? 'disponível'
            : 'bloqueada';

      const icon = document.createElement('div');
      icon.className = 'world-map-node-icon';
      icon.dataset.stageId = stageId || '';
      icon.dataset.state = state;
      icon.setAttribute('aria-label', `Fase ${stageId} ${stateLabel}`);
      icon.style.position = 'absolute';
      icon.style.left = `${pt.x * 100}%`;
      icon.style.top = `${pt.y * 100}%`;
      icon.style.transform = 'translate(-50%, -70%)';
      icon.style.width = 'clamp(18px, 2.7%, 34px)';
      icon.style.aspectRatio = '1 / 1';
      icon.style.backgroundImage = `url("${MAP_ICONS_SRC}")`;
      icon.style.backgroundSize = '300% 100%';
      icon.style.backgroundPosition = `${iconIndex * 50}% 0%`;
      icon.style.backgroundRepeat = 'no-repeat';
      icon.style.imageRendering = 'pixelated';
      icon.style.filter = 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6))';
      icon.style.pointerEvents = 'none';
      icon.style.zIndex = '3';
      this.stageEl.appendChild(icon);
    }
  }

  clearTrailDots() {
    if (Array.isArray(this.trailDotTimers)) {
      for (const id of this.trailDotTimers) {
        clearTimeout(id);
      }
      this.trailDotTimers = [];
    }
    if (this.stageEl) {
      for (const old of this.stageEl.querySelectorAll('.world-map-trail-dot')) {
        old.remove();
      }
    }
  }

  sampleTrailDots(fromNode, toNode, spacing = 0.022) {
    const segment = getTrailSegmentPoints(fromNode, toNode);
    const totalLen = computePolylineLength(segment);
    if (totalLen <= 0) {
      return [];
    }
    const count = Math.max(3, Math.round(totalLen / spacing));
    const dots = [];
    // Margem ampla nas pontas (0.18 a 0.82) para nenhum ponto encostar nas bolinhas das fases
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : 0.18 + (0.64 * i) / (count - 1);
      dots.push(samplePolyline(segment, t));
    }
    return dots;
  }

  createTrailDotElement(pt, { hidden = false } = {}) {
    const dot = document.createElement('div');
    dot.className = 'world-map-trail-dot';
    dot.style.position = 'absolute';
    dot.style.left = `${pt.x * 100}%`;
    dot.style.top = `${pt.y * 100}%`;
    dot.style.width = 'clamp(6px, 0.95%, 12px)';
    dot.style.aspectRatio = '1.55 / 1';
    dot.style.borderRadius = '50%';
    dot.style.backgroundColor = '#f6b94e';
    dot.style.border = '2px solid #c98a1c';
    dot.style.boxShadow = '0 1px 0 #b57a14, inset 0 1px 0 #fff2b2';
    dot.style.boxSizing = 'border-box';
    dot.style.imageRendering = 'pixelated';
    dot.style.pointerEvents = 'none';
    dot.style.zIndex = '2';
    dot.style.transform = hidden
      ? 'translate(-50%, -50%) scale(0)'
      : 'translate(-50%, -50%) scale(1)';
    dot.style.opacity = hidden ? '0' : '1';
    dot.style.transition =
      'transform 180ms cubic-bezier(0.2, 1.45, 0.4, 1), opacity 140ms ease-out';
    return dot;
  }

  getStageIconElement(nodeIndex) {
    const stageId = getStageIdForTrailNode(nodeIndex);
    if (!stageId || !this.stageEl) {
      return null;
    }
    return this.stageEl.querySelector(`.world-map-node-icon[data-stage-id="${stageId}"]`);
  }

  findPendingTrailReveal() {
    if (this.currentNode === 0 && !isTrailRevealed(this.globalPlayerState, 0, 1)) {
      return { fromNode: 0, toNode: 1 };
    }
    const completed = this.saveState?.completedStages || {};
    for (let fromNode = 1; fromNode < TRAIL_NODE_COUNT - 1; fromNode += 1) {
      const stageId = getStageIdForTrailNode(fromNode);
      if (
        stageId &&
        completed[stageId] &&
        !isTrailRevealed(this.globalPlayerState, fromNode, fromNode + 1)
      ) {
        return { fromNode, toNode: fromNode + 1 };
      }
    }
    return null;
  }

  renderTrailDots(fromNode, toNode, { animate = false, clear = true, onComplete } = {}) {
    if (!this.stageEl) {
      if (typeof onComplete === 'function') {
        onComplete();
      }
      return;
    }
    if (clear) {
      this.clearTrailDots();
    }
    const dots = this.sampleTrailDots(fromNode, toNode);
    const elements = dots.map((pt) => {
      const el = this.createTrailDotElement(pt, { hidden: animate });
      this.stageEl.appendChild(el);
      return el;
    });

    if (!animate) {
      if (typeof onComplete === 'function') {
        onComplete();
      }
      return;
    }

    const stepMs = 95;
    elements.forEach((el, idx) => {
      const timer = setTimeout(() => {
        el.style.opacity = '1';
        el.style.transform = 'translate(-50%, -50%) scale(1)';
      }, 60 + idx * stepMs);
      this.trailDotTimers.push(timer);
    });

    const totalMs = 60 + elements.length * stepMs + 220;
    const finishTimer = setTimeout(() => {
      if (typeof onComplete === 'function') {
        onComplete();
      }
    }, totalMs);
    this.trailDotTimers.push(finishTimer);
  }

  revealTrailSegment(fromNode, toNode, onComplete) {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.renderTrailDots(fromNode, toNode, {
      animate: true,
      clear: false,
      onComplete: () => {
        const persistAndFinish = () => {
          const nextState = addRevealedTrail(this.globalPlayerState, fromNode, toNode);
          const saved = saveGlobalPlayerState(storage, nextState);
          this.globalPlayerState = saved.state;
          if (typeof onComplete === 'function') {
            onComplete();
          }
        };

        const targetIcon = this.getStageIconElement(toNode);
        if (targetIcon) {
          // Troca cadeado vermelho -> exclamação amarela (50% 0%) com pop-in elástico
          targetIcon.style.transition =
            'transform 120ms ease-in, opacity 120ms ease-in';
          targetIcon.style.transform = 'translate(-50%, -70%) scale(0)';
          targetIcon.style.opacity = '0';

          const swapTimer = setTimeout(() => {
            targetIcon.style.backgroundPosition = '50% 0%';
            targetIcon.style.transition =
              'transform 280ms cubic-bezier(0.2, 1.55, 0.4, 1), opacity 180ms ease-out';
            targetIcon.style.transform = 'translate(-50%, -70%) scale(1)';
            targetIcon.style.opacity = '1';
            const doneTimer = setTimeout(persistAndFinish, 300);
            this.trailDotTimers.push(doneTimer);
          }, fromNode === 0 ? 0 : 130);
          this.trailDotTimers.push(swapTimer);
        } else {
          persistAndFinish();
        }
      }
    });
  }

  destroyOverlayHud() {
    this.clearTrailDots();
    this.destroyMenuOverlays();
    if (this.speechBubble) {
      this.speechBubble.destroy();
      this.speechBubble = null;
    }
    this.dialogueState = null;
    this.dialogueOnComplete = null;
    if (this.touchInput) {
      this.touchInput.destroy();
      this.touchInput = null;
    }
    this.touchSample = null;
    if (this.healthHud) {
      this.healthHud.destroy();
      this.healthHud = null;
    }
    if (this.hudEl) {
      this.hudEl.remove();
      this.hudEl = null;
      this.stageEl = null;
      this.markerEl = null;
      this.actionBtnEl = null;
    }
    const stale = document.getElementById('world-map-hud');
    if (stale) {
      stale.remove();
    }
  }

  updateVitalsHud() {
    if (!this.healthHud) {
      return;
    }
    const hp = Math.max(
      0,
      Math.min(MAX_HP, Math.round(this.globalPlayerState?.hp ?? MAX_HP))
    );
    const codeLines = Math.max(
      0,
      Math.min(LINES_PER_LIFE, Math.round(this.globalPlayerState?.codeLines ?? 0))
    );
    const lives = this.globalPlayerState?.lives ?? 4;
    this.healthHud.update({
      hp,
      maxHp: MAX_HP,
      lives,
      codeLines,
      keyboardAmmo: this.globalPlayerState?.keyboardAmmo ?? 0
    });
  }

  getPlayableConfigForNode(nodeIndex) {
    const direct = PLAYABLE_NODES[nodeIndex];
    if (direct) {
      return direct;
    }
    const stageId = getUnderConstructionStageForNode(nodeIndex);
    const devMode = Boolean(this.globalPlayerState?.devMode);
    const unlocked = isTrailNodeUnlocked(
      nodeIndex,
      this.saveState?.completedStages || {},
      { devMode }
    );
    if (stageId && canEnterUnderConstructionStage(stageId, { devMode, unlocked })) {
      return {
        sceneKey: 'UnderConstructionScene',
        stageId,
        node: nodeIndex,
        label: `JOGAR ${stageId}`
      };
    }
    return null;
  }

  updateNodeLabel() {
    if (this.actionBtnEl) {
      const playable =
        !this.isMoving && !this.dialogueState?.active
          ? this.getPlayableConfigForNode(this.currentNode)
          : null;
      this.actionBtnEl.hidden = !playable;
      if (playable) {
        this.actionBtnEl.textContent = playable.label;
      }
    }
    this.updateNodeArrows();
  }

  updateNodeArrows() {
    if (!this.nodeArrowsEl || !this.prevArrowEl || !this.nextArrowEl) {
      return;
    }
    if (this.isMoving || this.isTransitioning || this.menuOpen || this.dialogueState?.active) {
      this.nodeArrowsEl.hidden = true;
      return;
    }
    const completed = this.saveState?.completedStages || {};
    const devMode = Boolean(this.globalPlayerState?.devMode);
    const canGoPrev =
      getNextUnlockedNodeIndex(this.currentNode, -1, completed, { devMode }) !==
      this.currentNode;
    const canGoNext =
      getNextUnlockedNodeIndex(this.currentNode, 1, completed, { devMode }) !==
      this.currentNode;

    if (!canGoPrev && !canGoNext) {
      this.nodeArrowsEl.hidden = true;
      return;
    }

    const pt = getTrailNodePosition(this.currentNode);
    this.nodeArrowsEl.style.left = `${pt.x * 100}%`;
    this.nodeArrowsEl.style.top = `${pt.y * 100}%`;
    this.nodeArrowsEl.classList.toggle(
      'world-map-node-arrows--comfort',
      Boolean(this.prefs?.confortoVisual)
    );
    this.nodeArrowsEl.hidden = false;

    this.prevArrowEl.style.visibility = canGoPrev ? 'visible' : 'hidden';
    this.prevArrowEl.style.pointerEvents = canGoPrev ? 'auto' : 'none';
    this.nextArrowEl.style.visibility = canGoNext ? 'visible' : 'hidden';
    this.nextArrowEl.style.pointerEvents = canGoNext ? 'auto' : 'none';
  }

  placeMarker(normPos) {
    if (!this.markerEl) {
      return;
    }
    this.markerEl.style.left = `${normPos.x * 100}%`;
    this.markerEl.style.top = `${normPos.y * 100}%`;
  }

  updateMarkerSprite({
    frame = IDLE_FRAME,
    inWater = false,
    facingRight = true,
    scaleX = 1,
    scaleY = 1
  } = {}) {
    if (!this.markerEl) {
      return;
    }
    const safeFrame = Math.max(0, Math.min(SPRITE_FRAME_COUNT - 1, frame));
    const posX = (safeFrame / (SPRITE_FRAME_COUNT - 1)) * 100;
    const posY = inWater ? 100 : 0;
    const flipX = facingRight ? 1 : -1;
    this.markerEl.style.backgroundPosition = `${posX}% ${posY}%`;
    this.markerEl.style.transform = `translate(-50%, -88%) scale(${flipX * scaleX}, ${scaleY})`;
  }

  readDirectionInput() {
    // 1. Controles globais de toque na tela
    if (this.touchSample) {
      if (this.touchSample.right && !this.touchSample.left) return 1;
      if (this.touchSample.left && !this.touchSample.right) return -1;
    }
    if (this.touchDir !== 0) {
      return this.touchDir;
    }

    // 2. Teclado (setas ou A/D)
    const leftKey = Boolean(this.cursors?.left?.isDown || this.keyA?.isDown);
    const rightKey = Boolean(this.cursors?.right?.isDown || this.keyD?.isDown);
    if (rightKey && !leftKey) return 1;
    if (leftKey && !rightKey) return -1;

    // 3. Joystick padrão (D-pad ou analógico esquerdo)
    const pads = this.input?.gamepad?.gamepads || [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const axisX = pad.leftStick?.x ?? 0;
      if (pad.right || axisX > STICK_DEADZONE) return 1;
      if (pad.left || axisX < -STICK_DEADZONE) return -1;
    }

    return 0;
  }

  readPauseJustPressed() {
    if (this.keyEsc && Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      return true;
    }
    let padPauseNow = false;
    const pads = this.input?.gamepad?.gamepads || [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      if (pad.buttons?.[9]?.pressed) {
        padPauseNow = true;
        break;
      }
    }
    const padJustPressed = padPauseNow && !this.prevPadPause;
    this.prevPadPause = padPauseNow;
    return padJustPressed;
  }

  readActionJustPressed() {
    if (this.touchActionPressed) {
      this.touchActionPressed = false;
      return true;
    }
    if (this.touchSample?.jumpJustPressed || this.touchSample?.fireJustPressed) {
      return true;
    }

    if (this.actionKeys?.some((key) => Phaser.Input.Keyboard.JustDown(key))) {
      return true;
    }

    let padActionNow = false;
    const pads = this.input?.gamepad?.gamepads || [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      if (pad.buttons?.[0]?.pressed || pad.buttons?.[1]?.pressed) {
        padActionNow = true;
        break;
      }
    }
    const padJustPressed = padActionNow && !this.prevPadAction;
    this.prevPadAction = padActionNow;
    return padJustPressed;
  }

  reverseCurrentMove() {
    if (!this.isMoving || this.currentNode === this.targetNode) {
      return;
    }
    const reversed = reverseTrailTravel({
      currentNode: this.currentNode,
      targetNode: this.targetNode,
      activeSegment: this.activeSegment,
      moveElapsed: this.moveElapsed,
      moveDuration: this.moveDuration
    });
    this.currentNode = reversed.currentNode;
    this.targetNode = reversed.targetNode;
    this.activeSegment = reversed.activeSegment;
    this.moveElapsed = reversed.moveElapsed;
    this.facingRight = !this.facingRight;
    this.updateNodeLabel();
  }

  tryStartMove(direction) {
    const next = getNextUnlockedNodeIndex(
      this.currentNode,
      direction,
      this.saveState?.completedStages,
      { devMode: Boolean(this.globalPlayerState?.devMode) }
    );
    if (next === this.currentNode) {
      return;
    }
    const segment = getTrailSegmentPoints(this.currentNode, next);
    const length = computePolylineLength(segment);
    this.targetNode = next;
    this.activeSegment = segment;
    this.moveElapsed = 0;
    this.moveDuration = Math.max(MIN_TRAVEL_SEC, length / TRAIL_SPEED_NORM_PER_SEC);
    this.isMoving = true;
    this.updateNodeLabel();
  }

  tryEnterCurrentNodeStage() {
    if (this.isTransitioning) {
      return;
    }
    const playable = this.getPlayableConfigForNode(this.currentNode);
    if (!playable) {
      return;
    }
    this.isTransitioning = true;
    const center = getElementViewportCenter(this.markerEl);
    playIrisClose({
      x: center.x,
      y: center.y,
      durationMs: 420,
      onComplete: async () => {
        const mgr = getBundleManager(this.game);
        const ready = mgr
          ? await mgr.ensureStageReady(playable.stageId || playable.sceneKey)
          : true;
        if (!ready) {
          this.isTransitioning = false;
          return;
        }
        this.destroyOverlayHud();
        this.scene.start(playable.sceneKey, {
          stageId: playable.stageId,
          node: playable.node ?? this.currentNode,
          irisOpen: true
        });
      }
    });
  }

  update(_time, delta) {
    this.touchSample = this.touchInput ? this.touchInput.sample() : null;
    if (this.isTransitioning) {
      this.readActionJustPressed();
      this.readPauseJustPressed();
      return;
    }
    if (this.readPauseJustPressed()) {
      this.togglePauseMenu();
      return;
    }
    if (this.menuOpen) {
      this.readActionJustPressed();
      return;
    }
    if (this.dialogueState?.active) {
      if (this.speechBubble) {
        const anchor = this.getSpeechBubbleAnchor();
        this.speechBubble.setPosition(anchor.x, anchor.y);
      }
      const dir = this.readDirectionInput();
      const actionJust = this.readActionJustPressed();
      const dialogueSample = {
        left: dir < 0 || Boolean(this.touchSample?.left),
        right: dir > 0 || Boolean(this.touchSample?.right),
        run: Boolean(this.touchSample?.run),
        jumpHeld: Boolean(this.touchSample?.jumpHeld),
        jumpJustPressed: actionJust || Boolean(this.touchSample?.jumpJustPressed),
        fireJustPressed: Boolean(this.touchSample?.fireJustPressed)
      };
      if (hasDialogueAdvanceInput(dialogueSample, this.dialogueInputTracker)) {
        this.handleDialogueAdvance();
      }
      return;
    }
    if (!this.isMoving) {
      this.idleElapsed += Math.max(0, delta || 0) / 1000;
      const breath = Math.sin(this.idleElapsed * BREATH_SPEED_RAD_PER_SEC);
      this.updateMarkerSprite({
        frame: IDLE_FRAME,
        inWater: false,
        facingRight: this.facingRight,
        scaleX: 1 - breath * 0.02,
        scaleY: 1 + breath * 0.045
      });

      if (this.readActionJustPressed()) {
        this.tryEnterCurrentNodeStage();
        return;
      }
      const dir = this.readDirectionInput();
      if (dir !== 0) {
        this.tryStartMove(dir);
      }
      return;
    }

    // Consome borda de ação durante deslocamento para não disparar ao chegar
    this.readActionJustPressed();

    // Se o jogador pressionar a direção oposta durante o trajeto, inverte imediatamente
    const travelDir = Math.sign(this.targetNode - this.currentNode);
    const inputDir = this.readDirectionInput();
    if (inputDir !== 0 && inputDir === -travelDir) {
      this.reverseCurrentMove();
    }

    this.moveElapsed += Math.max(0, delta || 0) / 1000;
    this.animElapsed += Math.max(0, delta || 0) / 1000;
    const t = Math.min(1, this.moveElapsed / this.moveDuration);
    const pos = samplePolyline(this.activeSegment, t);

    if (this.lastNormPos) {
      const dx = pos.x - this.lastNormPos.x;
      if (Math.abs(dx) > 0.0002) {
        this.facingRight = dx >= 0;
      }
    }
    this.lastNormPos = pos;

    const frame = Math.floor(this.animElapsed * SPRITE_FPS) % SPRITE_FRAME_COUNT;
    const inWater = isTrailSegmentInWater(this.currentNode, this.targetNode, t);
    this.placeMarker(pos);
    this.updateMarkerSprite({
      frame,
      inWater,
      facingRight: this.facingRight
    });

    if (t >= 1) {
      this.currentNode = this.targetNode;
      this.isMoving = false;
      this.activeSegment = [];
      this.animElapsed = 0;
      this.idleElapsed = 0;
      const finalPos = getTrailNodePosition(this.currentNode);
      this.lastNormPos = finalPos;
      this.placeMarker(finalPos);
      this.updateMarkerSprite({
        frame: IDLE_FRAME,
        inWater: false,
        facingRight: this.facingRight
      });
      this.updateNodeLabel();
    }
  }
}
