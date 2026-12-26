import Phaser from 'phaser';
import { InputManager } from '../input/input-manager.js';
import {
  loadGlobalPlayerState,
  resetGlobalPlayerState,
  setGlobalDevMode
} from '../logic/player-state.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import { clearSaveProgress } from '../logic/save-storage.js';
import {
  createRunnerState,
  getConstructionContentForStage,
  loadRunnerBestScore,
  RUNNER_GROUND_Y,
  RUNNER_PLAYER_X,
  saveRunnerBestScore,
  stepRunnerState
} from '../logic/under-construction.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import {
  getPhaserPointViewportCenter,
  playIrisClose,
  playIrisOpen
} from '../ui/iris-transition.js';
import { PauseOverlay } from '../ui/pause-overlay.js';
import { SpeechBubble } from '../ui/speech-bubble.js';

const SCENE_WIDTH = 320;
const SCENE_HEIGHT = 180;
const FLOOR_Y = RUNNER_GROUND_Y;
const FIXED_DT = 1 / 60;
const ROOM_WALK_SPEED = 95;
const ROOM_RUN_SPEED = 145;
const ROOM_JUMP_VELOCITY = -340;
const MINI_BLOCK_X = 112;
const MINI_BLOCK_Y = 108;
const WORD_CENTER_X = 213;
const WORD_Y = 96;

export class UnderConstructionScene extends Phaser.Scene {
  constructor() {
    super('UnderConstructionScene');
    this.stageId = '3-1';
    this.returnNode = 5;
    this.shouldOpenIris = false;
    this.mode = 'construction';
    this.paused = false;
    this.isTransitioning = false;
    this.content = null;
    this.prefs = null;
    this.inputManager = null;
    this.pauseOverlay = null;
    this.creditsOverlay = null;
    this.speechBubble = null;
    this.dialogIndex = -1;
    this.dialogActive = false;
    this.dialogueGuardUntilMs = 0;
    this.bannerEl = null;
    this.runnerHudEl = null;
    this.runnerOverlayEl = null;
    this.runnerOverlayButtons = [];
    this.runnerOverlayIndex = 0;
    this.runnerState = null;
    this.runnerAccumulator = 0;
    this.runnerTouchTap = false;
    this.prevOverlayDir = 0;
    this.prevOverlayConfirm = false;
    this.prevRoomJumpHeld = false;
    this.roomJumpCutApplied = false;
    this.gridOffsetX = 0;
    this.obstacleSprites = new Map();
    this.collectibleSprites = new Map();
    this.roomBlocks = [];
    this.miniBlock = null;
    this.miniBlockLabel = null;
    this.miniBlockHitCooldown = 0;
    this.roomDecor = [];
    this.roomGraphics = null;
    this.runnerGraphics = null;
    this.player = null;
    this.runnerPlayerSprite = null;
    this.runnerAnimElapsed = 0;
    this.dustTimer = 0;
    this.particles = [];
    this.keyDownHandler = null;
    this.canvasTapHandler = null;
  }

  init(data) {
    this.stageId = String(data?.stageId || '3-1');
    this.returnNode = Number.isInteger(data?.node) ? data.node : this.nodeFromStageId(this.stageId);
    this.shouldOpenIris = Boolean(data?.irisOpen);
  }

  nodeFromStageId(stageId) {
    const map = { '3-1': 5, '3-2': 6, '4-1': 7, '4-2': 8 };
    return map[stageId] ?? 5;
  }

  create() {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    this.content = getConstructionContentForStage(this.stageId);
    this.mode = 'construction';
    this.paused = false;
    this.isTransitioning = false;
    this.dialogActive = false;
    this.dialogIndex = -1;
    this.runnerState = null;
    this.runnerAccumulator = 0;
    this.runnerTouchTap = false;
    this.miniBlockHitCooldown = 0;
    this.particles = [];
    this.obstacleSprites = new Map();
    this.collectibleSprites = new Map();
    this.roomBlocks = [];
    this.roomDecor = [];

    this.cameras.main.setBackgroundColor('#121826');
    this.cameras.main.setBounds(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    this.ensureAnimations();
    this.createRoomVisuals();
    this.createRoomPlayer();
    this.createRunnerVisuals();
    this.createInputAndOverlays();
    this.createBannerHud();
    this.createRunnerHud();
    this.createRunnerGameOverOverlay();
    this.setSceneMode('construction');

    const startDialogue = () => {
      this.startStageDialogue();
    };

    if (this.shouldOpenIris) {
      this.isTransitioning = true;
      requestAnimationFrame(() => {
        const center = getPhaserPointViewportCenter(this.game, this.player.x, this.player.y - 12);
        playIrisOpen({
          x: center.x,
          y: center.y,
          durationMs: 420,
          onComplete: () => {
            this.isTransitioning = false;
            startDialogue();
          }
        });
      });
    } else {
      this.time.delayedCall(180, startDialogue);
    }

    this.events.once('shutdown', () => this.cleanupAll());
    this.events.once('destroy', () => this.cleanupAll());
  }

  ensureAnimations() {
    if (!this.anims.exists('uc-prof-idle') && this.textures.exists('professor')) {
      this.anims.create({
        key: 'uc-prof-idle',
        frames: [{ key: 'professor', frame: 0 }],
        frameRate: 1
      });
    }
    if (!this.anims.exists('uc-prof-run') && this.textures.exists('professor')) {
      this.anims.create({
        key: 'uc-prof-run',
        frames: this.anims.generateFrameNumbers('professor', { start: 6, end: 11 }),
        frameRate: 12,
        repeat: -1
      });
    }
    if (!this.anims.exists('uc-bug-walk') && this.textures.exists('personagem-bug-software')) {
      this.anims.create({
        key: 'uc-bug-walk',
        frames: this.anims.generateFrameNumbers('personagem-bug-software', { start: 0, end: 5 }),
        frameRate: 10,
        repeat: -1
      });
    }
    if (!this.anims.exists('uc-code-spin') && this.textures.exists('item-codigo')) {
      this.anims.create({
        key: 'uc-code-spin',
        frames: this.anims.generateFrameNumbers('item-codigo', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: -1
      });
    }
  }

  createRoomVisuals() {
    this.roomGraphics = this.add.graphics().setDepth(0);
    this.drawBlueprintBackdrop(this.roomGraphics, 0);

    // Chão sólido visual + corpo estático
    const floorBody = this.add.rectangle(SCENE_WIDTH / 2, FLOOR_Y + 16, SCENE_WIDTH, 32, 0x1e2538, 0);
    this.physics.add.existing(floorBody, true);
    this.floorColliderBody = floorBody;

    for (let x = 8; x < SCENE_WIDTH; x += 16) {
      if (this.textures.exists('bloco-fixo')) {
        const tile = this.add.image(x, FLOOR_Y + 8, 'bloco-fixo').setDepth(2);
        const tile2 = this.add.image(x, FLOOR_Y + 24, 'bloco-fixo').setDepth(2);
        this.roomDecor.push(tile, tile2);
      }
    }

    // Placas de bloqueio decorativas nas laterais
    if (this.textures.exists('item-bloqueio')) {
      const leftSign = this.add.image(28, FLOOR_Y, 'item-bloqueio').setOrigin(0.5, 1).setDepth(3);
      const rightSign = this.add.image(292, FLOOR_Y, 'item-bloqueio').setOrigin(0.5, 1).setDepth(3);
      this.roomDecor.push(leftSign, rightSign);
    }

    // Indicação discreta de saída pela esquerda
    const exitText = this.add
      .text(8, FLOOR_Y - 26, '<- MAPA', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6px',
        color: '#f6b94e',
        stroke: '#090a10',
        strokeThickness: 2
      })
      .setDepth(4);
    this.roomDecor.push(exitText);

    // Blocos quebráveis no ar formando "TODO" ou "404" (separados do bloco >>> e em altura confortável)
    const word = this.content.blockWord || 'TODO';
    const spacing = 18;
    const totalWidth = (word.length - 1) * spacing;
    const startX = Math.round(WORD_CENTER_X - totalWidth / 2);
    const wordY = WORD_Y;

    this.breakableGroup = this.physics.add.staticGroup();
    for (let i = 0; i < word.length; i += 1) {
      const bx = startX + i * spacing;
      const sprite = this.textures.exists('bloco-comum')
        ? this.breakableGroup.create(bx, wordY, 'bloco-comum')
        : this.breakableGroup.create(bx, wordY, '__DEFAULT');
      sprite.setDepth(4).refreshBody();
      const letter = this.add
        .text(bx, wordY, word[i], {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '7px',
          color: '#ffffff',
          stroke: '#090a10',
          strokeThickness: 2
        })
        .setOrigin(0.5)
        .setDepth(5);
      this.roomBlocks.push({ sprite, letter, broken: false, x: bx, y: wordY });
    }

    // Bloco >>> central que inicia o minigame Corrida Infinita
    this.miniBlockGroup = this.physics.add.staticGroup();
    this.miniBlock = this.textures.exists('bloco-entrada')
      ? this.miniBlockGroup.create(MINI_BLOCK_X, MINI_BLOCK_Y, 'bloco-entrada')
      : this.miniBlockGroup.create(MINI_BLOCK_X, MINI_BLOCK_Y, '__DEFAULT');
    this.miniBlock.setDepth(4).refreshBody();

    this.miniBlockLabel = this.add
      .text(MINI_BLOCK_X, MINI_BLOCK_Y - 15, 'MINIGAME', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6px',
        color: '#f6b94e',
        stroke: '#090a10',
        strokeThickness: 2
      })
      .setOrigin(0.5)
      .setDepth(5);
  }

  drawBlueprintBackdrop(graphics, scrollX = 0) {
    graphics.clear();
    graphics.fillStyle(0x121826, 1);
    graphics.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    // Grade estilo rascunho/blueprint 8-bits
    graphics.lineStyle(1, 0x1d2942, 0.9);
    const offset = ((scrollX % 16) + 16) % 16;
    for (let x = -offset; x <= SCENE_WIDTH; x += 16) {
      graphics.beginPath();
      graphics.moveTo(Math.round(x), 0);
      graphics.lineTo(Math.round(x), FLOOR_Y);
      graphics.strokePath();
    }
    for (let y = 0; y <= FLOOR_Y; y += 16) {
      graphics.beginPath();
      graphics.moveTo(0, y);
      graphics.lineTo(SCENE_WIDTH, y);
      graphics.strokePath();
    }

    // Faixa de obra amarela e preta no topo do piso
    graphics.fillStyle(0x0b0f19, 1);
    graphics.fillRect(0, FLOOR_Y, SCENE_WIDTH, SCENE_HEIGHT - FLOOR_Y);
    const stripeOffset = ((scrollX % 16) + 16) % 16;
    for (let x = -stripeOffset - 16; x < SCENE_WIDTH + 16; x += 16) {
      graphics.fillStyle(0xf6b94e, 0.9);
      graphics.fillRect(Math.round(x), FLOOR_Y, 8, 3);
      graphics.fillStyle(0x181b27, 1);
      graphics.fillRect(Math.round(x) + 8, FLOOR_Y, 8, 3);
    }
  }

  createRoomPlayer() {
    this.player = this.physics.add.sprite(56, FLOOR_Y - 16, 'professor', 0);
    this.player.setDepth(6);
    this.player.setCollideWorldBounds(false);
    this.player.body.setSize(12, 22);
    this.player.body.setOffset(6, 10);

    this.physics.add.collider(this.player, this.floorColliderBody);
    this.physics.add.collider(this.player, this.breakableGroup, (_player, blockSprite) => {
      if (this.mode !== 'construction' || this.paused) return;
      if (this.player.body.blocked.up || this.player.body.touching.up) {
        this.breakRoomBlock(blockSprite);
      }
    });
    this.physics.add.collider(this.player, this.miniBlockGroup, () => {
      if (this.mode !== 'construction' || this.paused || this.dialogActive) return;
      if (
        this.miniBlockHitCooldown <= 0 &&
        (this.player.body.blocked.up || this.player.body.touching.up)
      ) {
        this.miniBlockHitCooldown = 0.4;
        this.startRunnerMinigame();
      }
    });
  }

  breakRoomBlock(blockSprite) {
    const entry = this.roomBlocks.find((item) => item.sprite === blockSprite && !item.broken);
    if (!entry) return;
    entry.broken = true;
    entry.sprite.disableBody(true, true);
    entry.letter.setVisible(false);

    if (!this.prefs?.confortoVisual) {
      this.spawnBlockShards(entry.x, entry.y);
      this.cameras.main.shake(90, 0.004);
    }
  }

  spawnBlockShards(x, y) {
    const velocities = [
      { vx: -55, vy: -155 },
      { vx: 55, vy: -155 },
      { vx: -30, vy: -120 },
      { vx: 30, vy: -120 }
    ];
    for (const vel of velocities) {
      const rect = this.add.rectangle(x, y, 4, 4, 0xf6b94e).setDepth(7);
      this.particles.push({
        sprite: rect,
        vx: vel.vx,
        vy: vel.vy,
        life: 0.48
      });
    }
  }

  createRunnerVisuals() {
    this.runnerGraphics = this.add.graphics().setDepth(1);
    this.runnerPlayerSprite = this.add
      .sprite(RUNNER_PLAYER_X, FLOOR_Y, 'professor', 6)
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);
  }

  createInputAndOverlays() {
    this.inputManager = new InputManager(this, {
      touchLayout: this.prefs?.touchLayout,
      onGamepadDisconnect: () => this.openPause('gamepad-disconnect'),
      onTouchPause: () => this.openPause('manual')
    });

    this.speechBubble = new SpeechBubble({
      comfortMode: Boolean(this.prefs?.confortoVisual),
      onAdvanceRequest: () => this.advanceStageDialogue()
    });

    this.creditsOverlay = new CreditsOverlay({
      onClose: () => {
        if (this.pauseOverlay && this.paused) {
          this.openPause('manual');
        }
      },
      onToggleDevMode: (enabled) => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        setGlobalDevMode(storage, enabled);
      }
    });

    this.pauseOverlay = new PauseOverlay({
      onResume: () => this.closePause(),
      onRestart: () => {
        this.closePause();
        if (this.mode === 'runner') {
          this.startRunnerMinigame();
        } else {
          this.scene.restart({ stageId: this.stageId, node: this.returnNode, irisOpen: false });
        }
      },
      onResetAllProgress: () => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        clearSaveProgress(storage);
        resetGlobalPlayerState(storage);
        this.closePause();
        this.cleanupAll();
        this.scene.start('StartScreenScene');
      },
      onToggleComfort: (enabled) => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        this.prefs = savePrefs(storage, { ...this.prefs, confortoVisual: Boolean(enabled) });
      },
      onChangeTouchLayout: (touchLayout) => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        this.prefs = savePrefs(storage, { ...this.prefs, touchLayout });
        this.inputManager?.applyTouchLayout(touchLayout);
      },
      onChangeVolumes: (volumes) => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        this.prefs = savePrefs(storage, { ...this.prefs, ...volumes });
      },
      onOpenCredits: () => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        const devMode = Boolean(loadGlobalPlayerState(storage).devMode);
        this.pauseOverlay.hide();
        this.creditsOverlay.show({ devMode });
      },
      onOpenMap: () => {
        this.closePause();
        this.exitToWorldMap();
      }
    });

    this.keyDownHandler = (event) => {
      if (this.paused || this.isTransitioning) return;
      if (this.dialogActive) {
        if (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyX') {
          event.preventDefault();
          this.advanceStageDialogue();
        }
        return;
      }
      if (this.mode === 'runner' && this.runnerState?.gameOver) {
        if (event.code === 'ArrowUp' || event.code === 'KeyW' || event.code === 'ArrowLeft') {
          event.preventDefault();
          this.moveRunnerOverlayFocus(-1);
        } else if (event.code === 'ArrowDown' || event.code === 'KeyS' || event.code === 'ArrowRight') {
          event.preventDefault();
          this.moveRunnerOverlayFocus(1);
        } else if (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyX') {
          event.preventDefault();
          this.activateRunnerOverlayButton();
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.keyDownHandler);
    }

    this.canvasTapHandler = () => {
      if (this.paused || this.isTransitioning) return;
      if (this.dialogActive) {
        this.advanceStageDialogue();
        return;
      }
      if (this.mode === 'runner' && this.runnerState?.active) {
        this.runnerTouchTap = true;
      }
    };
    this.input.on('pointerdown', this.canvasTapHandler);
  }

  createBannerHud() {
    if (typeof document === 'undefined') return;
    document.getElementById('under-construction-banner')?.remove();

    const banner = document.createElement('div');
    banner.id = 'under-construction-banner';
    banner.style.position = 'fixed';
    banner.style.top = '10px';
    banner.style.left = '50%';
    banner.style.transform = 'translateX(-50%)';
    banner.style.zIndex = '40';
    banner.style.width = 'min(540px, calc(100vw - 96px))';
    banner.style.padding = '8px 12px';
    banner.style.background = 'rgba(18, 24, 38, 0.92)';
    banner.style.border = '2px solid #f6b94e';
    banner.style.borderRadius = '6px';
    banner.style.color = '#eff0ff';
    banner.style.textAlign = 'center';
    banner.style.boxShadow = '0 4px 0 rgba(0, 0, 0, 0.65)';
    banner.style.pointerEvents = 'auto';

    const title = document.createElement('div');
    title.style.fontFamily = '"Press Start 2P", monospace';
    title.style.fontSize = 'clamp(8px, 1.35vw, 11px)';
    title.style.color = '#f6b94e';
    title.style.marginBottom = '4px';
    title.textContent = `${this.content.stageLabel.toUpperCase()} · EM CONSTRUÇÃO`;

    const msg = document.createElement('p');
    msg.style.margin = '0 0 6px';
    msg.style.fontFamily = '"Varela Round", sans-serif';
    msg.style.fontSize = 'clamp(11px, 1.5vw, 13px)';
    msg.style.lineHeight = '1.35';
    msg.textContent = this.content.bannerText;

    const link = document.createElement('a');
    link.href = this.content.repoUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `Abrir repositório: ${this.content.repoLabel}`;
    link.style.display = 'inline-block';
    link.style.padding = '4px 10px';
    link.style.borderRadius = '4px';
    link.style.border = '1px solid #f6b94e';
    link.style.background = '#202840';
    link.style.color = '#f6b94e';
    link.style.fontFamily = '"Varela Round", sans-serif';
    link.style.fontSize = 'clamp(11px, 1.4vw, 13px)';
    link.style.fontWeight = '700';
    link.style.textDecoration = 'none';

    banner.append(title, msg, link);

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.id = 'under-construction-pause-btn';
    pauseBtn.textContent = '⏸';
    pauseBtn.setAttribute('aria-label', 'Pausar');
    pauseBtn.style.position = 'fixed';
    pauseBtn.style.top = '10px';
    pauseBtn.style.right = '12px';
    pauseBtn.style.zIndex = '45';
    pauseBtn.style.minWidth = '40px';
    pauseBtn.style.minHeight = '40px';
    pauseBtn.style.border = '2px solid #f6b94e';
    pauseBtn.style.borderRadius = '8px';
    pauseBtn.style.background = 'rgba(24, 27, 39, 0.88)';
    pauseBtn.style.color = '#ffffff';
    pauseBtn.style.fontSize = '15px';
    pauseBtn.style.cursor = 'pointer';
    pauseBtn.addEventListener('click', (event) => {
      event.preventDefault();
      this.openPause('manual');
    });

    const root = document.getElementById('app') || document.body;
    root.append(banner, pauseBtn);
    this.bannerEl = banner;
    this.pauseBtnEl = pauseBtn;
  }

  createRunnerHud() {
    if (typeof document === 'undefined') return;
    document.getElementById('runner-minigame-hud')?.remove();

    const hud = document.createElement('div');
    hud.id = 'runner-minigame-hud';
    hud.hidden = true;
    hud.style.position = 'fixed';
    hud.style.top = '10px';
    hud.style.left = '50%';
    hud.style.transform = 'translateX(-50%)';
    hud.style.zIndex = '40';
    hud.style.display = 'flex';
    hud.style.alignItems = 'center';
    hud.style.gap = '16px';
    hud.style.padding = '6px 14px';
    hud.style.background = 'rgba(18, 24, 38, 0.88)';
    hud.style.border = '2px solid #f6b94e';
    hud.style.borderRadius = '6px';
    hud.style.fontFamily = '"Press Start 2P", monospace';
    hud.style.fontSize = 'clamp(8px, 1.4vw, 11px)';
    hud.style.color = '#eff0ff';
    hud.style.pointerEvents = 'none';

    const scoreEl = document.createElement('span');
    scoreEl.textContent = 'PTS 0000';
    const bestEl = document.createElement('span');
    bestEl.style.color = '#f6b94e';
    bestEl.textContent = 'RECORDE 0000';
    const hintEl = document.createElement('span');
    hintEl.style.fontFamily = '"Varela Round", sans-serif';
    hintEl.style.fontSize = '12px';
    hintEl.style.color = '#b8c4e0';
    hintEl.textContent = 'Pulo: Espaço / Toque / A';

    hud.append(scoreEl, bestEl, hintEl);
    const root = document.getElementById('app') || document.body;
    root.appendChild(hud);

    this.runnerHudEl = hud;
    this.runnerScoreEl = scoreEl;
    this.runnerBestEl = bestEl;
  }

  createRunnerGameOverOverlay() {
    if (typeof document === 'undefined') return;
    document.getElementById('runner-gameover-overlay')?.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'runner-gameover-overlay';
    backdrop.className = 'modal-backdrop';
    backdrop.hidden = true;

    const dialog = document.createElement('section');
    dialog.className = 'modal-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.style.maxWidth = '380px';
    dialog.style.textAlign = 'center';

    const title = document.createElement('h2');
    title.className = 'modal-dialog__title';
    title.textContent = 'FIM DA CORRIDA';

    const badge = document.createElement('p');
    badge.style.margin = '0 0 8px';
    badge.style.fontFamily = '"Press Start 2P", monospace';
    badge.style.fontSize = '10px';
    badge.style.color = '#f6b94e';
    badge.hidden = true;
    badge.textContent = 'NOVO RECORDE!';

    const stats = document.createElement('p');
    stats.className = 'modal-dialog__message';
    stats.style.marginBottom = '14px';

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.flexDirection = 'column';
    actions.style.gap = '8px';

    const makeBtn = (label, primary, handler) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = primary ? 'button-primary' : 'button-secondary';
      btn.style.width = '100%';
      btn.textContent = label;
      btn.addEventListener('click', handler);
      return btn;
    };

    const retryBtn = makeBtn('Jogar de novo', true, () => this.startRunnerMinigame());
    const roomBtn = makeBtn('Voltar ao Canteiro', false, () => this.returnToConstructionRoom());
    const mapBtn = makeBtn('Voltar ao Mapa', false, () => this.exitToWorldMap());

    actions.append(retryBtn, roomBtn, mapBtn);
    dialog.append(title, badge, stats, actions);
    backdrop.appendChild(dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(backdrop);

    this.runnerOverlayEl = backdrop;
    this.runnerBadgeEl = badge;
    this.runnerStatsEl = stats;
    this.runnerOverlayButtons = [retryBtn, roomBtn, mapBtn];
  }

  startStageDialogue() {
    if (!this.content?.dialogLines?.length) return;
    this.dialogIndex = 0;
    this.dialogActive = true;
    this.showCurrentDialogueLine(false);
  }

  showCurrentDialogueLine(isContinuation) {
    const line = this.content.dialogLines[this.dialogIndex];
    if (!line || !this.speechBubble) {
      this.dialogActive = false;
      this.speechBubble?.hide();
      return;
    }
    const anchor = getPhaserPointViewportCenter(this.game, this.player.x, this.player.y - 16);
    this.speechBubble.showLine(line, {
      x: anchor.x,
      y: anchor.y,
      mode: 'anchored',
      comfortMode: Boolean(this.prefs?.confortoVisual),
      isContinuation
    });
  }

  advanceStageDialogue() {
    if (!this.dialogActive) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now < this.dialogueGuardUntilMs) {
      return;
    }
    this.dialogueGuardUntilMs = now + 150;

    if (this.speechBubble?.isTyping) {
      this.speechBubble.completeTyping();
      return;
    }
    this.dialogIndex += 1;
    if (this.dialogIndex >= this.content.dialogLines.length) {
      this.dialogActive = false;
      this.speechBubble?.hide();
      return;
    }
    this.showCurrentDialogueLine(true);
  }

  setSceneMode(nextMode) {
    this.mode = nextMode;
    const isRoom = nextMode === 'construction';

    this.roomGraphics?.setVisible(isRoom);
    this.runnerGraphics?.setVisible(!isRoom);
    this.player?.setVisible(isRoom);
    if (this.player?.body) {
      this.player.body.enable = isRoom;
    }
    this.runnerPlayerSprite?.setVisible(!isRoom);

    for (const item of this.roomDecor) {
      item.setVisible(isRoom);
    }
    for (const block of this.roomBlocks) {
      if (!block.broken) {
        block.sprite.setVisible(isRoom);
        block.letter.setVisible(isRoom);
      }
    }
    this.miniBlock?.setVisible(isRoom);
    this.miniBlockLabel?.setVisible(isRoom);

    if (this.bannerEl) {
      this.bannerEl.hidden = !isRoom;
    }
    if (this.runnerHudEl) {
      this.runnerHudEl.hidden = isRoom;
    }
    if (isRoom) {
      this.clearRunnerEntitySprites();
      if (this.runnerOverlayEl) {
        this.runnerOverlayEl.hidden = true;
      }
    }
  }

  startRunnerMinigame() {
    this.dialogActive = false;
    this.speechBubble?.hide();
    if (this.runnerOverlayEl) {
      this.runnerOverlayEl.hidden = true;
    }
    this.clearRunnerEntitySprites();

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const bestScore = loadRunnerBestScore(storage);
    this.runnerState = createRunnerState(bestScore);
    this.runnerAccumulator = 0;
    this.runnerAnimElapsed = 0;
    this.gridOffsetX = 0;
    this.runnerTouchTap = false;

    this.setSceneMode('runner');
    this.updateRunnerHud();
    this.renderRunnerEntities();
  }

  returnToConstructionRoom() {
    if (this.runnerOverlayEl) {
      this.runnerOverlayEl.hidden = true;
    }
    this.runnerState = null;
    this.setSceneMode('construction');
    if (this.player) {
      this.player.setPosition(MINI_BLOCK_X - 36, FLOOR_Y - 16);
      this.player.body.setVelocity(0, 0);
    }
  }

  clearRunnerEntitySprites() {
    for (const sprite of this.obstacleSprites.values()) {
      sprite.destroy();
    }
    this.obstacleSprites.clear();
    for (const sprite of this.collectibleSprites.values()) {
      sprite.destroy();
    }
    this.collectibleSprites.clear();
  }

  updateRunnerHud() {
    if (!this.runnerState || !this.runnerScoreEl || !this.runnerBestEl) return;
    const pts = String(this.runnerState.score).padStart(4, '0');
    const best = String(this.runnerState.bestScore).padStart(4, '0');
    this.runnerScoreEl.textContent = `PTS ${pts}`;
    this.runnerBestEl.textContent = `RECORDE ${best}`;
  }

  showRunnerGameOver() {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const saved = saveRunnerBestScore(storage, this.runnerState.score);
    this.runnerState = {
      ...this.runnerState,
      bestScore: saved.bestScore,
      isNewRecord: saved.isNewRecord
    };
    this.updateRunnerHud();

    if (this.runnerPlayerSprite && this.textures.exists('professor-acoes')) {
      this.runnerPlayerSprite.setTexture('professor-acoes', 3);
    }
    if (!this.prefs?.confortoVisual) {
      this.cameras.main.shake(120, 0.006);
    }

    if (this.runnerOverlayEl) {
      this.runnerBadgeEl.hidden = !saved.isNewRecord;
      this.runnerStatsEl.textContent = `Pontuação: ${this.runnerState.score} · Recorde local: ${saved.bestScore}`;
      this.runnerOverlayIndex = 0;
      this.runnerOverlayEl.hidden = false;
      this.focusRunnerOverlayButton();
    }
  }

  moveRunnerOverlayFocus(delta) {
    const len = this.runnerOverlayButtons.length;
    if (len === 0) return;
    this.runnerOverlayIndex = (this.runnerOverlayIndex + delta + len) % len;
    this.focusRunnerOverlayButton();
  }

  focusRunnerOverlayButton() {
    const btn = this.runnerOverlayButtons[this.runnerOverlayIndex];
    if (btn && typeof btn.focus === 'function') {
      btn.focus();
    }
  }

  activateRunnerOverlayButton() {
    const btn = this.runnerOverlayButtons[this.runnerOverlayIndex];
    if (btn) {
      btn.click();
    }
  }

  openPause(reason = 'manual') {
    if (this.paused || this.isTransitioning) return;
    this.paused = true;
    this.physics.world.pause();
    this.inputManager?.releaseAll();

    this.pauseOverlay?.show({
      reason,
      prefs: this.prefs,
      canRestart: true,
      canReturnToMap: true,
      canResetStage: false,
      canOpenCredits: true
    });
  }

  closePause() {
    if (!this.paused) return;
    this.paused = false;
    this.pauseOverlay?.hide();
    this.physics.world.resume();
  }

  exitToWorldMap() {
    if (this.isTransitioning) return;
    this.isTransitioning = true;
    this.dialogActive = false;
    this.speechBubble?.hide();
    this.physics.world.pause();

    const px = this.mode === 'runner' ? RUNNER_PLAYER_X : this.player?.x ?? 48;
    const py = this.mode === 'runner' ? FLOOR_Y - 12 : (this.player?.y ?? FLOOR_Y) - 12;
    const center = getPhaserPointViewportCenter(this.game, px, py);

    playIrisClose({
      x: center.x,
      y: center.y,
      durationMs: 420,
      onComplete: () => {
        this.cleanupAll();
        this.scene.start('WorldMapScene', {
          node: this.returnNode,
          irisOpen: true
        });
      }
    });
  }

  update(_time, delta) {
    const dtSec = Math.min(0.05, Math.max(0, (delta || 0) / 1000));
    const sample = this.inputManager ? this.inputManager.sample() : null;

    if (this.isTransitioning) return;

    if (sample?.pauseJustPressed) {
      if (this.paused) {
        this.closePause();
      } else {
        this.openPause('manual');
      }
      return;
    }

    if (this.paused) return;

    this.updateParticles(dtSec);

    if (this.dialogActive) {
      if (sample?.jumpJustPressed || sample?.fireJustPressed) {
        this.advanceStageDialogue();
      }
      return;
    }

    if (this.mode === 'construction') {
      this.updateConstructionRoom(dtSec, sample);
    } else {
      this.updateRunnerMinigame(dtSec, sample);
    }
  }

  updateConstructionRoom(dtSec, sample) {
    if (this.miniBlockHitCooldown > 0) {
      this.miniBlockHitCooldown = Math.max(0, this.miniBlockHitCooldown - dtSec);
    }

    const moveDir = (sample?.right ? 1 : 0) - (sample?.left ? 1 : 0);
    const speed = sample?.run ? ROOM_RUN_SPEED : ROOM_WALK_SPEED;
    this.player.body.setVelocityX(moveDir * speed);

    if (moveDir !== 0) {
      this.player.setFlipX(moveDir < 0);
      if (this.player.body.blocked.down && this.anims.exists('uc-prof-run')) {
        this.player.play('uc-prof-run', true);
      }
    } else if (this.player.body.blocked.down) {
      this.player.anims.stop();
      this.player.setFrame(0);
    }

    if (sample?.jumpJustPressed && this.player.body.blocked.down) {
      this.player.body.setVelocityY(ROOM_JUMP_VELOCITY);
      this.player.setFrame(12);
      this.roomJumpCutApplied = false;
    }

    const jumpHeldNow = Boolean(sample?.jumpHeld);
    if (
      !jumpHeldNow &&
      this.prevRoomJumpHeld &&
      !this.roomJumpCutApplied &&
      this.player.body.velocity.y < 0
    ) {
      this.player.body.setVelocityY(this.player.body.velocity.y * 0.45);
      this.roomJumpCutApplied = true;
    }
    if (this.player.body.blocked.down) {
      this.roomJumpCutApplied = false;
    }
    this.prevRoomJumpHeld = jumpHeldNow;

    // Impede sair pela borda direita; sair pela esquerda volta ao mapa
    if (this.player.x > SCENE_WIDTH - 12) {
      this.player.x = SCENE_WIDTH - 12;
      this.player.body.setVelocityX(0);
    }
    if (this.player.x < 8) {
      this.exitToWorldMap();
    }
  }

  updateRunnerMinigame(dtSec, sample) {
    if (!this.runnerState) return;

    if (this.runnerState.gameOver) {
      const dir = (sample?.right ? 1 : 0) - (sample?.left ? 1 : 0);
      if (dir !== 0 && dir !== this.prevOverlayDir) {
        this.moveRunnerOverlayFocus(dir);
      }
      this.prevOverlayDir = dir;

      const confirm = Boolean(sample?.jumpJustPressed);
      if (confirm && !this.prevOverlayConfirm) {
        this.activateRunnerOverlayButton();
      }
      this.prevOverlayConfirm = confirm;
      return;
    }

    const jumpJustPressed = Boolean(sample?.jumpJustPressed || this.runnerTouchTap);
    const jumpPressed = Boolean(sample?.jumpHeld || this.runnerTouchTap);
    this.runnerTouchTap = false;

    this.runnerAccumulator += dtSec;
    let firstStep = true;
    while (this.runnerAccumulator >= FIXED_DT && this.runnerState.active) {
      this.runnerState = stepRunnerState(this.runnerState, {
        dtSec: FIXED_DT,
        jumpPressed,
        jumpJustPressed: firstStep ? jumpJustPressed : false
      });
      this.gridOffsetX += this.runnerState.speedPxPerSec * FIXED_DT;
      firstStep = false;
      this.runnerAccumulator -= FIXED_DT;
    }

    this.drawBlueprintBackdrop(this.runnerGraphics, this.gridOffsetX);
    this.renderRunnerEntities();
    this.updateRunnerHud();

    if (this.runnerState.grounded && !this.prefs?.confortoVisual) {
      this.dustTimer += dtSec;
      if (this.dustTimer >= 0.14) {
        this.dustTimer = 0;
        const dust = this.add.rectangle(RUNNER_PLAYER_X - 8, FLOOR_Y - 2, 2, 2, 0xd4dcff).setDepth(5);
        this.particles.push({ sprite: dust, vx: -45, vy: -18, life: 0.25 });
      }
    }

    if (this.runnerState.gameOver) {
      this.showRunnerGameOver();
    }
  }

  renderRunnerEntities() {
    if (!this.runnerState) return;

    // Professor correndo/pulando
    this.runnerPlayerSprite.setPosition(RUNNER_PLAYER_X, Math.round(this.runnerState.playerY));
    if (!this.runnerState.gameOver) {
      if (this.runnerPlayerSprite.texture.key !== 'professor') {
        this.runnerPlayerSprite.setTexture('professor', 6);
      }
      if (!this.runnerState.grounded) {
        this.runnerPlayerSprite.anims.stop();
        this.runnerPlayerSprite.setFrame(12);
      } else if (this.anims.exists('uc-prof-run')) {
        this.runnerPlayerSprite.play('uc-prof-run', true);
      }
    }

    // Obstáculos
    const activeObstacleIds = new Set();
    for (const obs of this.runnerState.obstacles) {
      activeObstacleIds.add(obs.id);
      let sprite = this.obstacleSprites.get(obs.id);
      if (!sprite) {
        sprite = this.createObstacleVisual(obs);
        this.obstacleSprites.set(obs.id, sprite);
      }
      sprite.setPosition(Math.round(obs.x), Math.round(obs.y));
    }
    for (const [id, sprite] of this.obstacleSprites.entries()) {
      if (!activeObstacleIds.has(id)) {
        sprite.destroy();
        this.obstacleSprites.delete(id);
      }
    }

    // Coletáveis (linhas de código)
    const activeCollectibleIds = new Set();
    for (const item of this.runnerState.collectibles) {
      activeCollectibleIds.add(item.id);
      let sprite = this.collectibleSprites.get(item.id);
      if (!sprite) {
        sprite = this.textures.exists('item-codigo')
          ? this.add.sprite(item.x, item.y, 'item-codigo', 0).setOrigin(0.5, 1).setScale(0.65).setDepth(5)
          : this.add.rectangle(item.x, item.y - 6, 8, 8, 0x5e8bff).setDepth(5);
        if (sprite.play && this.anims.exists('uc-code-spin')) {
          sprite.play('uc-code-spin');
        }
        this.collectibleSprites.set(item.id, sprite);
      }
      sprite.setPosition(Math.round(item.x), Math.round(item.y));
    }
    for (const [id, sprite] of this.collectibleSprites.entries()) {
      if (!activeCollectibleIds.has(id)) {
        sprite.destroy();
        this.collectibleSprites.delete(id);
      }
    }
  }

  createObstacleVisual(obs) {
    if (obs.kind === 'bug' && this.textures.exists('personagem-bug-software')) {
      const bug = this.add
        .sprite(obs.x, obs.y, 'personagem-bug-software', 0)
        .setOrigin(0.5, 1)
        .setScale(0.75)
        .setFlipX(true)
        .setDepth(5);
      if (this.anims.exists('uc-bug-walk')) {
        bug.play('uc-bug-walk');
      }
      return bug;
    }
    if (obs.kind === 'bloqueio' && this.textures.exists('item-bloqueio')) {
      return this.add.image(obs.x, obs.y, 'item-bloqueio').setOrigin(0.5, 1).setScale(0.85).setDepth(5);
    }
    // Janela pop-up retrô 8-bits em container leve
    const container = this.add.container(obs.x, obs.y).setDepth(5);
    const body = this.add.rectangle(0, -7, 20, 14, 0xeef2ff).setStrokeStyle(1, 0x090a10);
    const bar = this.add.rectangle(0, -12, 20, 4, 0x2a5be0);
    const closeDot = this.add.rectangle(7, -12, 3, 3, 0xff5449);
    container.add([body, bar, closeDot]);
    return container;
  }

  updateParticles(dtSec) {
    const alive = [];
    for (const p of this.particles) {
      p.life -= dtSec;
      if (p.life <= 0) {
        p.sprite.destroy();
        continue;
      }
      p.vy += 420 * dtSec;
      p.sprite.x += p.vx * dtSec;
      p.sprite.y += p.vy * dtSec;
      p.sprite.alpha = Math.max(0, p.life * 2);
      alive.push(p);
    }
    this.particles = alive;
  }

  cleanupAll() {
    if (typeof window !== 'undefined' && this.keyDownHandler) {
      window.removeEventListener('keydown', this.keyDownHandler);
      this.keyDownHandler = null;
    }
    if (this.canvasTapHandler && this.input) {
      this.input.off('pointerdown', this.canvasTapHandler);
      this.canvasTapHandler = null;
    }
    this.clearRunnerEntitySprites();
    for (const p of this.particles) {
      p.sprite?.destroy();
    }
    this.particles = [];
    this.bannerEl?.remove();
    this.bannerEl = null;
    this.pauseBtnEl?.remove();
    this.pauseBtnEl = null;
    this.runnerHudEl?.remove();
    this.runnerHudEl = null;
    this.runnerOverlayEl?.remove();
    this.runnerOverlayEl = null;
    this.speechBubble?.destroy?.();
    this.speechBubble = null;
    this.pauseOverlay?.destroy?.();
    this.pauseOverlay = null;
    this.creditsOverlay?.destroy?.();
    this.creditsOverlay = null;
    this.inputManager?.destroy?.();
    this.inputManager = null;
  }
}
