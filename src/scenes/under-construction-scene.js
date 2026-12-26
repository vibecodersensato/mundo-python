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
  saveRunnerBestScore,
  stepRunnerState
} from '../logic/under-construction.js';
import { Player } from '../objects/player.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import {
  getPhaserPointViewportCenter,
  playIrisClose,
  playIrisOpen
} from '../ui/iris-transition.js';
import { PauseOverlay } from '../ui/pause-overlay.js';
import { SpeechBubble } from '../ui/speech-bubble.js';
import { TamagotchiOverlay } from '../ui/tamagotchi-overlay.js';

const SCENE_WIDTH = 320;
const SCENE_HEIGHT = 180;
const ROOM_BACKDROP_SCALE_X = 1.28;
const ROOM_BACKDROP_SCALE_Y = 1.14;
const ROOM_BACKDROP_OFFSET_Y = 8;
const ROOM_FLOOR_Y = 150;
const ROOM_LIGHT_MIN_X = 56;
const ROOM_LIGHT_MAX_X = 264;
const ROOM_DARK_FALLOFF_PX = 36;
const ROOM_EDGE_MARGIN_X = 8;
const ROOM_SPAWN_X = 104;
const FIXED_DT = 1 / 60;
const MINI_BLOCK_X = 160;
const MINI_BLOCK_Y = 110;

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
    this.tamagotchiOverlay = null;
    this.dialogIndex = -1;
    this.dialogActive = false;
    this.dialogueGuardUntilMs = 0;
    this.prevDialogueDirHeld = false;
    this.bannerEl = null;
    this.scoreboardEl = null;
    this.scoreCurrentEl = null;
    this.scoreBestEl = null;
    this.pauseBtnEl = null;
    this.runnerState = null;
    this.runnerAccumulator = 0;
    this.runnerElapsedSec = 0;
    this.runnerCloseTimer = 0;
    this.lastRunnerScore = null;
    this.runnerTouchTap = false;
    this.runnerTouchHeld = false;
    this.roomBackdropImage = null;
    this.miniBlock = null;
    this.miniBlockGlow = null;
    this.miniBlockGlowElapsed = 0;
    this.miniBlockHitCooldown = 0;
    this.roomGraphics = null;
    this.player = null;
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
    this.dialogueGuardUntilMs = 0;
    this.runnerState = null;
    this.runnerAccumulator = 0;
    this.runnerElapsedSec = 0;
    this.runnerTouchTap = false;
    this.miniBlockHitCooldown = 0;
    this.miniBlockGlowElapsed = 0;
    this.prevRoomJumpHeld = false;
    this.roomJumpCutApplied = false;

    this.cameras.main.setBackgroundColor('#000000');
    this.cameras.main.setBounds(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    this.createRoomVisuals();
    this.createRoomPlayer();
    this.createInputAndOverlays();
    this.createBannerHud();

    const startDialogue = () => {
      this.startStageDialogue();
    };

    if (this.shouldOpenIris) {
      this.isTransitioning = true;
      requestAnimationFrame(() => {
        const center = getPhaserPointViewportCenter(
          this,
          this.player.sprite.x,
          this.player.sprite.y - 16
        );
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

  createRoomVisuals() {
    this.roomGraphics = this.add.graphics().setDepth(0);
    this.roomGraphics.fillStyle(0x000000, 1);
    this.roomGraphics.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    if (this.textures.exists('canteiro-obras')) {
      this.roomBackdropImage = this.add
        .image(SCENE_WIDTH / 2, SCENE_HEIGHT / 2 + ROOM_BACKDROP_OFFSET_Y, 'canteiro-obras')
        .setDisplaySize(
          SCENE_WIDTH * ROOM_BACKDROP_SCALE_X,
          SCENE_HEIGHT * ROOM_BACKDROP_SCALE_Y
        )
        .setDepth(1);
    }

    // Chão sólido invisível alinhado exatamente ao piso iluminado da imagem
    const floorBody = this.add.rectangle(
      SCENE_WIDTH / 2,
      ROOM_FLOOR_Y + 16,
      SCENE_WIDTH,
      32,
      0x000000,
      0
    );
    this.physics.add.existing(floorBody, true);
    this.floorColliderBody = floorBody;

    // Único bloco >>> central sob o foco de luz com brilho suave surgindo por trás
    this.miniBlockGlow = this.add.graphics().setDepth(3);
    this.drawMiniBlockGlow(0);

    this.miniBlockGroup = this.physics.add.staticGroup();
    this.miniBlock = this.textures.exists('bloco-entrada')
      ? this.miniBlockGroup.create(MINI_BLOCK_X, MINI_BLOCK_Y, 'bloco-entrada')
      : this.miniBlockGroup.create(MINI_BLOCK_X, MINI_BLOCK_Y, '__DEFAULT');
    this.miniBlock.setDepth(4).refreshBody();
  }

  drawMiniBlockGlow(elapsedSec = 0) {
    if (!this.miniBlockGlow) return;
    const pulse = this.prefs?.confortoVisual ? 0.5 : (Math.sin(elapsedSec * 3.2) + 1) * 0.5;
    const outerR = 17 + pulse * 4;
    const midR = 12 + pulse * 2.5;
    const innerR = 9 + pulse * 1;

    this.miniBlockGlow.clear();
    this.miniBlockGlow.fillStyle(0xf6b94e, 0.14 + pulse * 0.08);
    this.miniBlockGlow.fillCircle(MINI_BLOCK_X, MINI_BLOCK_Y, outerR);
    this.miniBlockGlow.fillStyle(0xf6b94e, 0.24 + pulse * 0.12);
    this.miniBlockGlow.fillCircle(MINI_BLOCK_X, MINI_BLOCK_Y, midR);
    this.miniBlockGlow.fillStyle(0xffdead, 0.34 + pulse * 0.14);
    this.miniBlockGlow.fillCircle(MINI_BLOCK_X, MINI_BLOCK_Y, innerR);
  }

  createRoomPlayer() {
    this.player = new Player(this, ROOM_SPAWN_X, ROOM_FLOOR_Y);
    this.player.sprite.setDepth(6);
    this.player.sprite.setCollideWorldBounds(false);

    this.physics.add.collider(this.player.sprite, this.floorColliderBody);
    this.updatePlayerSpotlightTint();
    this.physics.add.collider(this.player.sprite, this.miniBlockGroup, () => {
      if (this.mode !== 'construction' || this.paused || this.dialogActive) return;
      if (
        this.miniBlockHitCooldown <= 0 &&
        (this.player.body.blocked.up || this.player.body.touching.up)
      ) {
        this.miniBlockHitCooldown = 0.45;
        this.startRunnerMinigame();
      }
    });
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

    this.tamagotchiOverlay = new TamagotchiOverlay({
      onJumpTap: () => {
        if (this.paused || this.isTransitioning || this.mode !== 'runner') return;
        if (this.runnerState?.active) {
          this.runnerTouchTap = true;
          this.runnerTouchHeld = true;
        }
      },
      onJumpRelease: () => {
        this.runnerTouchHeld = false;
      }
    });

    this.creditsOverlay = new CreditsOverlay({
      onClose: () => {
        if (this.paused) {
          this.syncPauseUi('manual');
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
      onToggleComfort: () => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        this.prefs = savePrefs(storage, {
          ...this.prefs,
          confortoVisual: !this.prefs?.confortoVisual
        });
        if (this.paused && this.mode === 'construction') {
          this.syncPauseUi();
        }
      },
      onChangeTouchLayout: (touchPatch) => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        this.prefs = savePrefs(storage, { ...this.prefs, ...touchPatch });
        this.inputManager?.applyTouchLayout?.(this.prefs);
        if (this.paused && this.mode === 'construction') {
          this.syncPauseUi();
        }
      },
      onChangeVolumes: (volumes) => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        this.prefs = savePrefs(storage, { ...this.prefs, ...volumes });
      },
      onOpenCredits: () => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        const devMode = Boolean(loadGlobalPlayerState(storage).devMode);
        this.pauseOverlay?.update({ visible: false });
        this.creditsOverlay?.show({ devMode });
      },
      onOpenMap: () => {
        this.closePause();
        this.exitToWorldMap();
      }
    });

    this.keyDownHandler = (event) => {
      if (this.isTransitioning || this.paused) return;

      if (this.dialogActive) {
        if (
          event.code === 'Space' ||
          event.code === 'Enter' ||
          event.code === 'KeyX' ||
          event.code === 'KeyZ' ||
          event.code === 'ArrowLeft' ||
          event.code === 'ArrowRight' ||
          event.code === 'ArrowUp' ||
          event.code === 'ArrowDown'
        ) {
          event.preventDefault();
          this.advanceStageDialogue();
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
      }
    };
    this.input.on('pointerdown', this.canvasTapHandler);
  }

  createBannerHud() {
    if (typeof document === 'undefined') return;
    document.getElementById('under-construction-banner')?.remove();
    document.getElementById('under-construction-scoreboard')?.remove();
    document.getElementById('under-construction-back-btn')?.remove();
    document.getElementById('under-construction-pause-btn')?.remove();

    const banner = document.createElement('div');
    banner.id = 'under-construction-banner';
    banner.style.position = 'fixed';
    banner.style.top = '8px';
    banner.style.left = '50%';
    banner.style.transform = 'translateX(-50%)';
    banner.style.zIndex = '20';
    banner.style.width = 'min(640px, calc(100vw - 120px))';
    banner.style.padding = '8px 16px';
    banner.style.background = 'rgba(18, 24, 38, 0.92)';
    banner.style.border = '2px solid #f6b94e';
    banner.style.borderRadius = '8px';
    banner.style.color = '#f4f6ff';
    banner.style.textAlign = 'center';
    banner.style.boxShadow = '0 4px 0 rgba(0, 0, 0, 0.72)';
    banner.style.pointerEvents = 'auto';

    const title = document.createElement('div');
    title.style.fontFamily = '"Press Start 2P", monospace';
    title.style.fontSize = 'clamp(10px, 1.35vw, 12px)';
    title.style.color = '#f6b94e';
    title.style.marginBottom = '5px';
    title.style.letterSpacing = '0.03em';
    title.textContent = `${this.content.stageLabel.toUpperCase()} · EM CONSTRUÇÃO`;

    const msg = document.createElement('p');
    msg.style.margin = '0 0 8px';
    msg.style.fontFamily = '"Varela Round", sans-serif';
    msg.style.fontSize = 'clamp(13px, 1.75vw, 16px)';
    msg.style.lineHeight = '1.35';
    msg.style.color = '#eff2ff';
    msg.textContent = this.content.bannerText;

    const link = document.createElement('a');
    link.href = this.content.repoUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'ABRIR REPOSITÓRIO';
    link.style.display = 'inline-block';
    link.style.padding = '7px 16px';
    link.style.borderRadius = '6px';
    link.style.border = '2px solid #ffe08a';
    link.style.background = '#f6b94e';
    link.style.color = '#141824';
    link.style.fontFamily = '"Press Start 2P", monospace';
    link.style.fontSize = 'clamp(9px, 1.1vw, 11px)';
    link.style.letterSpacing = '0.04em';
    link.style.textDecoration = 'none';
    link.style.boxShadow = '0 3px 0 #9b6a16';

    banner.append(title, msg, link);

    // Painel de placar com identidade de obra + visor LCD do Tamagotchi, centralizado abaixo da luz da luminária
    const scoreboard = document.createElement('div');
    scoreboard.id = 'under-construction-scoreboard';
    scoreboard.style.position = 'fixed';
    scoreboard.style.bottom = 'clamp(8px, 1.8vh, 16px)';
    scoreboard.style.left = '50%';
    scoreboard.style.transform = 'translateX(-50%)';
    scoreboard.style.zIndex = '20';
    scoreboard.style.display = 'flex';
    scoreboard.style.flexDirection = 'column';
    scoreboard.style.alignItems = 'center';
    scoreboard.style.background = 'rgba(18, 22, 34, 0.94)';
    scoreboard.style.border = '2px solid #f6b94e';
    scoreboard.style.borderRadius = '8px';
    scoreboard.style.overflow = 'hidden';
    scoreboard.style.boxShadow = '0 4px 0 rgba(0, 0, 0, 0.78), 0 0 24px rgba(246, 185, 78, 0.16)';
    scoreboard.style.pointerEvents = 'none';

    const hazardBar = document.createElement('div');
    hazardBar.style.width = '100%';
    hazardBar.style.height = '4px';
    hazardBar.style.background =
      'repeating-linear-gradient(-45deg, #f6b94e 0px, #f6b94e 6px, #181b27 6px, #181b27 12px)';

    const boardBody = document.createElement('div');
    boardBody.style.display = 'flex';
    boardBody.style.alignItems = 'center';
    boardBody.style.justifyContent = 'center';
    boardBody.style.gap = '14px';
    boardBody.style.padding = '6px 14px 7px';
    boardBody.style.width = '100%';
    boardBody.style.boxSizing = 'border-box';

    const makeLcdBox = (captionText, isRecord = false) => {
      const wrap = document.createElement('div');
      wrap.style.display = 'flex';
      wrap.style.flexDirection = 'column';
      wrap.style.alignItems = 'center';
      wrap.style.gap = '3px';

      const cap = document.createElement('span');
      cap.style.fontFamily = '"Press Start 2P", monospace';
      cap.style.fontSize = '7px';
      cap.style.color = isRecord ? '#f6b94e' : '#b8c4e0';
      cap.textContent = captionText;

      const lcd = document.createElement('div');
      lcd.style.padding = '4px 10px';
      lcd.style.borderRadius = '4px';
      lcd.style.background = '#8e9d7a';
      lcd.style.border = '2px solid #2b3448';
      lcd.style.boxShadow = 'inset 0 2px 3px rgba(0, 0, 0, 0.35)';
      lcd.style.fontFamily = '"Press Start 2P", monospace';
      lcd.style.fontSize = 'clamp(10px, 1.35vw, 13px)';
      lcd.style.color = '#162015';
      lcd.style.letterSpacing = '0.08em';
      lcd.textContent = '0000';

      wrap.append(cap, lcd);
      return { wrap, lcd };
    };

    const currentBox = makeLcdBox('ÚLTIMA', false);
    const bestBox = makeLcdBox('★ RECORDE', true);

    boardBody.append(currentBox.wrap, bestBox.wrap);
    scoreboard.append(hazardBar, boardBody);

    this.scoreboardEl = scoreboard;
    this.scoreCurrentEl = currentBox.lcd;
    this.scoreBestEl = bestBox.lcd;
    this.updateConstructionScoreboard();

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.id = 'under-construction-pause-btn';
    pauseBtn.textContent = '⏸';
    pauseBtn.setAttribute('aria-label', 'Pausar');
    pauseBtn.style.position = 'fixed';
    pauseBtn.style.top = '10px';
    pauseBtn.style.right = '12px';
    pauseBtn.style.zIndex = '28';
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
      event.stopPropagation();
      if (this.mode === 'runner') {
        this.closeTamagotchi();
        return;
      }
      if (this.paused) {
        this.closePause();
      } else {
        this.openPause('manual');
      }
    });

    const root = document.getElementById('app') || document.body;
    root.append(banner, scoreboard, pauseBtn);
    this.bannerEl = banner;
    this.pauseBtnEl = pauseBtn;
  }

  getSpeechBubbleAnchor() {
    const px = this.player?.sprite?.x ?? ROOM_SPAWN_X;
    const py = (this.player?.sprite?.y ?? ROOM_FLOOR_Y) - 32;
    return getPhaserPointViewportCenter(this, px, py);
  }

  startStageDialogue() {
    if (!this.content?.dialogLines?.length) return;
    this.dialogIndex = 0;
    this.dialogActive = true;
    this.prevDialogueDirHeld = false;
    this.showCurrentDialogueLine(false);
  }

  showCurrentDialogueLine(isContinuation) {
    const line = this.content.dialogLines[this.dialogIndex];
    if (!line || !this.speechBubble) {
      this.dialogActive = false;
      this.speechBubble?.hide();
      return;
    }
    const anchor = this.getSpeechBubbleAnchor();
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

  updateConstructionScoreboard() {
    if (!this.scoreCurrentEl || !this.scoreBestEl) return;
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const best = loadRunnerBestScore(storage);
    const current = Number.isFinite(this.lastRunnerScore)
      ? Math.max(0, Math.floor(this.lastRunnerScore))
      : 0;
    this.scoreCurrentEl.textContent = String(current).padStart(4, '0');
    this.scoreBestEl.textContent = String(best).padStart(4, '0');
  }

  startRunnerMinigame() {
    this.dialogActive = false;
    this.speechBubble?.hide();
    this.mode = 'runner';
    if (this.player?.body) {
      this.player.body.setVelocity(0, 0);
      this.player.body.enable = false;
    }

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const bestScore = loadRunnerBestScore(storage);
    this.runnerState = createRunnerState(bestScore);
    this.runnerAccumulator = 0;
    this.runnerElapsedSec = 0;
    this.runnerCloseTimer = 0;
    this.runnerTouchTap = false;
    this.runnerTouchHeld = false;

    if (this.pauseBtnEl) {
      this.pauseBtnEl.textContent = '✕';
      this.pauseBtnEl.setAttribute('aria-label', 'Fechar Tamagotchi');
    }

    if (!this.tamagotchiOverlay?.visible) {
      this.tamagotchiOverlay?.show({ comfortMode: Boolean(this.prefs?.confortoVisual) });
    }
    this.tamagotchiOverlay?.renderState(this.runnerState, 0);
  }

  closeTamagotchi() {
    if (this.mode !== 'runner') return;
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    if (this.runnerState) {
      const score = Math.max(0, Math.floor(this.runnerState.score || 0));
      saveRunnerBestScore(storage, score);
      this.lastRunnerScore = score;
    }

    this.mode = 'construction';
    this.runnerState = null;
    this.runnerCloseTimer = 0;
    this.runnerTouchTap = false;
    this.runnerTouchHeld = false;
    this.tamagotchiOverlay?.hide({ comfortMode: Boolean(this.prefs?.confortoVisual) });
    if (this.pauseBtnEl) {
      this.pauseBtnEl.textContent = '⏸';
      this.pauseBtnEl.setAttribute('aria-label', 'Pausar');
    }
    this.updateConstructionScoreboard();

    if (this.player) {
      this.player.body.enable = true;
      this.player.sprite.setPosition(ROOM_SPAWN_X, ROOM_FLOOR_Y);
      this.player.body.setVelocity(0, 0);
      this.updatePlayerSpotlightTint();
    }
  }

  showRunnerGameOver() {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const saved = saveRunnerBestScore(storage, this.runnerState.score);
    this.lastRunnerScore = this.runnerState.score;
    this.runnerState = {
      ...this.runnerState,
      bestScore: saved.bestScore,
      isNewRecord: saved.isNewRecord
    };

    this.tamagotchiOverlay?.renderState(this.runnerState, this.runnerElapsedSec);
    this.tamagotchiOverlay?.showCrashNotice({
      score: this.runnerState.score,
      bestScore: saved.bestScore,
      isNewRecord: saved.isNewRecord
    });
    this.updateConstructionScoreboard();
    this.runnerCloseTimer = this.prefs?.confortoVisual ? 0.25 : 0.7;
  }

  syncPauseUi(reason = 'manual') {
    this.pauseOverlay?.update({
      visible: this.paused,
      reason,
      canResume: true,
      canOpenMap: true,
      prefs: this.prefs,
      controlMode: this.inputManager?.state?.activeSource || 'keyboard'
    });
  }

  openPause(reason = 'manual') {
    if (this.paused || this.isTransitioning) return;
    if (this.mode === 'runner') {
      this.closeTamagotchi();
      return;
    }
    this.paused = true;
    this.runnerTouchTap = false;
    this.runnerTouchHeld = false;
    this.physics.world.pause();
    this.speechBubble?.setPaused?.(true);
    this.inputManager?.releaseAll();
    this.syncPauseUi(reason);
  }

  closePause() {
    if (!this.paused) return;
    this.paused = false;
    this.pauseOverlay?.update({ visible: false });
    this.speechBubble?.setPaused?.(false);
    this.physics.world.resume();
  }

  exitToWorldMap() {
    if (this.isTransitioning) return;
    this.isTransitioning = true;
    this.dialogActive = false;
    this.speechBubble?.hide();
    this.tamagotchiOverlay?.hide({ comfortMode: true });
    this.physics.world.pause();

    const px = this.player?.sprite?.x ?? ROOM_SPAWN_X;
    const py = (this.player?.sprite?.y ?? ROOM_FLOOR_Y) - 16;
    const center = getPhaserPointViewportCenter(this, px, py);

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
      if (this.mode === 'runner') {
        this.closeTamagotchi();
      } else if (this.paused) {
        this.closePause();
      } else {
        this.openPause('manual');
      }
      return;
    }

    if (this.paused) return;

    this.miniBlockGlowElapsed += dtSec;
    this.drawMiniBlockGlow(this.miniBlockGlowElapsed);

    if (this.dialogActive) {
      const anchor = this.getSpeechBubbleAnchor();
      this.speechBubble?.setPosition(anchor.x, anchor.y);

      const dirHeld = Boolean(sample?.left || sample?.right || sample?.up || sample?.down);
      const dirJustPressed = dirHeld && !this.prevDialogueDirHeld;
      this.prevDialogueDirHeld = dirHeld;

      if (sample?.jumpJustPressed || sample?.fireJustPressed || dirJustPressed) {
        this.advanceStageDialogue();
      }
      return;
    }
    this.prevDialogueDirHeld = false;

    if (this.mode === 'construction') {
      this.updateConstructionRoom(dtSec, sample);
    } else {
      this.updateRunnerMinigame(dtSec, sample);
    }
  }

  updatePlayerSpotlightTint() {
    if (!this.player?.sprite) return;
    const x = this.player.sprite.x;
    let distOutside = 0;
    if (x < ROOM_LIGHT_MIN_X) {
      distOutside = ROOM_LIGHT_MIN_X - x;
    } else if (x > ROOM_LIGHT_MAX_X) {
      distOutside = x - ROOM_LIGHT_MAX_X;
    }

    if (distOutside <= 0) {
      this.player.sprite.clearTint();
      return;
    }

    const linear = Math.max(0, 1 - distOutside / ROOM_DARK_FALLOFF_PX);
    const brightness = linear * linear;
    const channel = Math.round(brightness * 255);
    const tint = (channel << 16) | (channel << 8) | channel;
    this.player.sprite.setTint(tint);
    return distOutside >= ROOM_DARK_FALLOFF_PX;
  }

  updateConstructionRoom(dtSec, sample) {
    if (this.miniBlockHitCooldown > 0) {
      this.miniBlockHitCooldown = Math.max(0, this.miniBlockHitCooldown - dtSec);
    }

    if (this.player && sample) {
      this.player.step(sample, dtSec, {
        hasFloorAhead: true,
        hasFloorUnder: true,
        isDangerousDrop: false
      });

      // Sem parede invisível na área iluminada; apenas evita sair para fora da tela
      if (this.player.sprite.x < ROOM_EDGE_MARGIN_X) {
        this.player.sprite.x = ROOM_EDGE_MARGIN_X;
        if (this.player.body.velocity.x < 0) {
          this.player.body.setVelocityX(0);
        }
      } else if (this.player.sprite.x > SCENE_WIDTH - ROOM_EDGE_MARGIN_X) {
        this.player.sprite.x = SCENE_WIDTH - ROOM_EDGE_MARGIN_X;
        if (this.player.body.velocity.x > 0) {
          this.player.body.setVelocityX(0);
        }
      }

      const completelyDark = this.updatePlayerSpotlightTint();
      if (completelyDark) {
        this.exitToWorldMap();
      }
    }
  }

  updateRunnerMinigame(dtSec, sample) {
    if (!this.runnerState) return;

    if (this.runnerState.gameOver) {
      this.runnerCloseTimer -= dtSec;
      if (this.runnerCloseTimer <= 0) {
        this.closeTamagotchi();
      }
      return;
    }

    const jumpJustPressed = Boolean(sample?.jumpJustPressed || this.runnerTouchTap);
    const jumpPressed = Boolean(sample?.jumpHeld || this.runnerTouchTap || this.runnerTouchHeld);
    this.runnerTouchTap = false;

    this.runnerAccumulator += dtSec;
    let firstStep = true;
    while (this.runnerAccumulator >= FIXED_DT && this.runnerState.active) {
      this.runnerState = stepRunnerState(this.runnerState, {
        dtSec: FIXED_DT,
        jumpPressed,
        jumpJustPressed: firstStep ? jumpJustPressed : false
      });
      this.runnerElapsedSec += FIXED_DT;
      firstStep = false;
      this.runnerAccumulator -= FIXED_DT;
    }

    this.tamagotchiOverlay?.renderState(this.runnerState, this.runnerElapsedSec);

    if (this.runnerState.gameOver) {
      this.showRunnerGameOver();
    }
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
    this.bannerEl?.remove();
    this.bannerEl = null;
    this.scoreboardEl?.remove();
    this.scoreboardEl = null;
    this.scoreCurrentEl = null;
    this.scoreBestEl = null;
    this.pauseBtnEl?.remove();
    this.pauseBtnEl = null;
    this.tamagotchiOverlay?.destroy?.();
    this.tamagotchiOverlay = null;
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
