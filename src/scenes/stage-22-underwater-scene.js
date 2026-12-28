import Phaser from 'phaser';
import { RetroAudio } from '../audio/retro-audio.js';
import { getSoundEngine } from '../audio/sound-engine.js';
import { InputManager } from '../input/input-manager.js';
import {
  activateBossLacoArena,
  BOSS_LACO_CONFIG,
  BOSS_LACO_LEVER_SPOTS,
  BOSS_LACO_PHASES,
  createBossLacoState,
  resolveBossLacoStomp,
  stepBossLaco,
  triggerBreakLever
} from '../logic/boss-laco-infinito.js';
import {
  createCombatState,
  isStompCollision,
  resetCombo,
  resolvePitFall,
  resolvePlayerHit,
  resolveStompOnEnemy,
  stepInvincibility
} from '../logic/combat.js';
import {
  collectItem,
  createItemState,
  KEY_PROJECTILE_SPEED,
  resolveKeyProjectileHit,
  stepItemTimers,
  tryFireKey
} from '../logic/items.js';
import {
  loadGlobalPlayerState,
  resetGlobalPlayerState,
  saveGlobalPlayerState,
  setGlobalDevMode
} from '../logic/player-state.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import {
  clearSaveProgress,
  commitStageCompletion,
  loadSave
} from '../logic/save-storage.js';
import { getPythonTipForStage } from '../logic/world-catalog.js';
import {
  ABYSS_PHYSICS,
  buildFloorSegments,
  computeAbyssCurrentPull
} from '../logic/underwater-abyss.js';
import {
  createUnderwaterEnemy,
  stepUnderwaterEnemy
} from '../logic/underwater-enemies.js';
import {
  createOceanAnimState,
  stepOceanAnimState
} from '../logic/underwater-ocean-anim.js';
import {
  clampUnderwaterFallSpeed,
  createUnderwaterState,
  stepUnderwaterHorizontal,
  stepUnderwaterJump,
  UNDERWATER_PHYSICS
} from '../logic/underwater-physics.js';
import { ensureAuxTextures } from '../objects/placeholder-textures.js';
import { playCheckpointLightBurst } from '../objects/checkpoint-light.js';
import { Player } from '../objects/player.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import { HealthHud } from '../ui/health-hud.js';
import {
  getPhaserPointViewportCenter,
  playIrisClose
} from '../ui/iris-transition.js';
import { PauseOverlay } from '../ui/pause-overlay.js';

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 180;
const WORLD_WIDTH = 2880;
const FLOOR_TOP_Y = 150;
const CHECKPOINT_X = 1360;
const UNDERWATER_ENEMY_DAMAGE = 15;
const UNDERWATER_BOSS_DAMAGE = 18;

export class Stage22UnderwaterScene extends Phaser.Scene {
  constructor() {
    super('Stage22UnderwaterScene');
    this.bgOcean = null;
    this.oceanRaysGraphics = null;
    this.oceanWaveBack = null;
    this.oceanWaveFront = null;
    this.oceanAnimState = null;
    this.bgRuins = null;
    this.bgCorals = null;
    this.groundTiles = [];
    this.floorCollidersGroup = null;
    this.abysses = [];
    this.abyssCurrentStreams = [];
    this.player = null;
    this.waterState = null;
    this.inputManager = null;
    this.pauseOverlay = null;
    this.creditsOverlay = null;
    this.healthHud = null;
    this.audio = null;
    this.prefs = null;
    this.globalPlayerState = null;
    this.paused = false;
    this.isDying = false;
    this.isTransitioning = false;
    this.floorCollidersGroup = null;
    this.floorColliderRef = null;
    this.entryX = 88;
    this.isInitialEntryFall = true;
    this.ambientBubbles = [];
    this.playerBubbles = [];
    this.groundTiles = [];
    this.abysses = [
      { x: 344, width: 56 },
      { x: 856, width: 64 }
    ];
    this.abyssCurrentStreams = [];
    this.enemyActors = [];
    this.enemyBubbles = [];
    this.platformsGroup = null;
    this.blocksGroup = null;
    this.blockActors = [];
    this.droppedItems = [];
    this.blockDebris = [];
    this.keyProjectiles = [];
    this.pendrives = [];
    this.collectedPendriveSlots = new Set();
    this.checkpointReached = false;
    this.checkpointFlag = null;
    this.endStar = null;
    this.victoryStarSpawning = false;
    this.victoryRays = [];
    this.bossState = null;
    this.bossSprite = null;
    this.bossAlertText = null;
    this.bossHpText = null;
    this.breakLeverSprite = null;
    this.breakLeverLabel = null;
    this.arenaBarricades = [];
    this.arenaLocked = false;
    this.arenaIntroActive = false;
    this.isNearLever = false;
    this.stageCompleted = false;
    this.waitingForVictoryLanding = false;
    this.victoryCelebrationStarted = false;
    this.remainingSeconds = 300;
    this.saveState = null;
    this.combatState = null;
    this.itemState = null;
    this.points = 0;
    this.bubbleSpawnTimer = 0;
    this.fadeOverlay = null;
  }

  init(data) {
    const rawX = Number.isFinite(data?.entryX) ? data.entryX : 88;
    this.entryX = Math.max(40, Math.min(WORLD_WIDTH - 64, rawX));
    this.checkpointReached = Boolean(data?.checkpointReached);
    this.collectedPendriveSlots = new Set(
      Array.isArray(data?.collectedPendriveSlots) ? data.collectedPendriveSlots : []
    );
  }

  create() {
    this.paused = false;
    this.isDying = false;
    this.stageCompleted = false;
    this.waitingForVictoryLanding = false;
    this.victoryCelebrationStarted = false;
    this.arenaLocked = false;
    this.arenaIntroActive = false;
    this.arenaBarricades = [];
    this.isNearLever = false;
    this.victoryRays = [];
    this.isTransitioning = false;
    this.isInitialEntryFall = !this.checkpointReached;
    this.remainingSeconds = 300;
    this.ambientBubbles = [];
    this.playerBubbles = [];
    this.groundTiles = [];
    this.abysses = [
      { x: 344, width: 56 },
      { x: 856, width: 64 },
      { x: 1470, width: 60 },
      { x: 1875, width: 68 }
    ];
    this.abyssCurrentStreams = [];
    this.enemyActors = [];
    this.enemyBubbles = [];
    this.blockActors = [];
    this.droppedItems = [];
    this.blockDebris = [];
    this.keyProjectiles = [];
    this.pendrives = [];
    this.bubbleSpawnTimer = 0;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    this.saveState = loadSave(storage).save;
    this.globalPlayerState = loadGlobalPlayerState(storage);
    this.combatState = createCombatState({
      lives: this.globalPlayerState.lives,
      hp: this.globalPlayerState.hp
    });
    this.itemState = {
      ...createItemState(),
      hasBadge: Boolean(this.globalPlayerState.hasBadge),
      keyboardAmmo: this.globalPlayerState.keyboardAmmo || 0
    };
    this.points = this.globalPlayerState.points || 0;

    this.audio = new RetroAudio({
      musicVolume: this.prefs.musicVolume,
      sfxVolume: this.prefs.sfxVolume
    });

    this.cameras.main.setBackgroundColor('#0b2847');
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, VIEW_HEIGHT);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, VIEW_HEIGHT + 32);
    this.physics.world.gravity.y = UNDERWATER_PHYSICS.gravity;

    ensureAuxTextures(this);

    this.createUnderwaterLayers();
    this.createUnderwaterPlatforms();
    this.createUnderwaterBlocks();
    this.createStageMarkersAndPendrives();
    this.createBossLacoArena();
    this.createPlayer();
    this.createUnderwaterEnemies();
    this.createAmbientBubbles();

    this.cameras.main.startFollow(this.player.sprite, true, 0.14, 0.14);
    this.cameras.main.setDeadzone(48, 32);

    this.inputManager = new InputManager(this, {
      touchLayout: {
        tamanho: this.prefs.toqueTamanho,
        posicao: this.prefs.toquePosicao
      },
      onGamepadDisconnect: () => this.openPause('gamepad-disconnect'),
      onTouchPause: () => this.togglePause()
    });

    this.createPauseAndCreditsOverlays(storage);

    this.healthHud = new HealthHud(this, {
      onTogglePause: () => this.togglePause()
    });
    this.syncHealthHud();

    // Transição suave vinda do mergulho na cachoeira
    this.fadeOverlay = this.add
      .rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x0b2847, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(60);

    this.tweens.add({
      targets: this.fadeOverlay,
      alpha: 0,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (this.fadeOverlay) {
          this.fadeOverlay.destroy();
          this.fadeOverlay = null;
        }
      }
    });

    this.events.once('shutdown', () => this.cleanup());
    this.events.once('destroy', () => this.cleanup());
  }

  createUnderwaterLayers() {
    // Camada 0: Oceano (background com raios de luz)
    this.bgOcean = this.add
      .tileSprite(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 'sub-oceano')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-6);

    this.oceanAnimState = createOceanAnimState();
    this.oceanRaysGraphics = this.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(-5.6)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.ensureOceanWaveTextures();
    this.ensureAttackBubbleTextures();
    this.oceanWaveBack = this.add
      .tileSprite(0, 0, VIEW_WIDTH, 22, 'sub-onda-fundo')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-5.4)
      .setAlpha(0.32)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.oceanWaveFront = this.add
      .tileSprite(0, 2, VIEW_WIDTH, 20, 'sub-onda-frente')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-5.2)
      .setAlpha(0.42)
      .setBlendMode(Phaser.BlendModes.ADD);

    // Camada 1: Ruínas (terceiro plano)
    this.bgRuins = this.add
      .tileSprite(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 'sub-ruinas')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-4);

    // Camada 2: Corais e algas (segundo plano)
    this.bgCorals = this.add
      .tileSprite(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 'sub-corais')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-2);

    // Camada 4: Chão pisável segmentado com abismos escuros de correnteza
    this.floorCollidersGroup = this.physics.add.staticGroup();
    const floorSegments = buildFloorSegments(WORLD_WIDTH, this.abysses);

    for (const seg of floorSegments) {
      const tile = this.add
        .tileSprite(seg.x, 0, seg.width, VIEW_HEIGHT, 'sub-chao')
        .setOrigin(0, 0)
        .setDepth(6);
      tile.tilePositionX = seg.x;
      this.groundTiles.push(tile);

      const collider = this.add.rectangle(
        seg.x + seg.width / 2,
        FLOOR_TOP_Y + 18,
        seg.width,
        36,
        0x000000,
        0
      );
      this.physics.add.existing(collider, true);
      this.floorCollidersGroup.add(collider);
    }

    this.createAbyssVisuals();
  }

  createAbyssVisuals() {
    for (const ab of this.abysses) {
      // Poço escuro profundo do abismo
      this.add
        .rectangle(ab.x, FLOOR_TOP_Y - 2, ab.width, VIEW_HEIGHT - FLOOR_TOP_Y + 10, 0x051122, 0.92)
        .setOrigin(0, 0)
        .setDepth(5.8);
      this.add
        .rectangle(ab.x + 4, FLOOR_TOP_Y + 6, Math.max(8, ab.width - 8), VIEW_HEIGHT - FLOOR_TOP_Y, 0x020710, 0.98)
        .setOrigin(0, 0)
        .setDepth(5.9);

      // Bordas rochosas escuras demarcando a boca do abismo
      this.add
        .rectangle(ab.x - 2, FLOOR_TOP_Y, 4, VIEW_HEIGHT - FLOOR_TOP_Y, 0x162432, 0.95)
        .setOrigin(0, 0)
        .setDepth(6.2);
      this.add
        .rectangle(ab.x + ab.width - 2, FLOOR_TOP_Y, 4, VIEW_HEIGHT - FLOOR_TOP_Y, 0x162432, 0.95)
        .setOrigin(0, 0)
        .setDepth(6.2);

      // Fios verticais de correnteza descendo para dentro do abismo (aviso visual do fluxo)
      const streamCount = Math.max(4, Math.floor(ab.width / 10));
      for (let i = 0; i < streamCount; i += 1) {
        const sx = ab.x + 6 + ((ab.width - 12) * i) / Math.max(1, streamCount - 1);
        const startY = FLOOR_TOP_Y - ABYSS_PHYSICS.suctionHeightPx + Math.random() * 48;
        const len = 8 + Math.floor(Math.random() * 10);
        const line = this.add
          .rectangle(sx, startY, 1.5, len, 0x8ef5ff, 0.48)
          .setOrigin(0.5, 0)
          .setDepth(7.2);
        this.abyssCurrentStreams.push({
          sprite: line,
          baseX: sx,
          abyssTopY: FLOOR_TOP_Y - ABYSS_PHYSICS.suctionHeightPx,
          abyssBottomY: VIEW_HEIGHT + 6,
          speedY: 46 + Math.random() * 34,
          phase: Math.random() * Math.PI * 2
        });
      }
    }
  }

  createPlayer() {
    this.waterState = createUnderwaterState();
    const spawnX = this.checkpointReached ? CHECKPOINT_X : this.entryX;
    const spawnY = this.checkpointReached ? FLOOR_TOP_Y : -14;
    // Começa caindo do alto da tela vindo do mergulho na cachoeira (ou no checkpoint se já alcançado)
    this.player = new Player(this, spawnX, spawnY);
    this.player.facingRight = true;
    this.player.sprite.setFlipX(false);
    this.player.sprite.setDepth(20);
    this.player.body.setAllowGravity(true);
    this.player.body.setMaxVelocityY(UNDERWATER_PHYSICS.maxFallSpeed);
    if (!this.checkpointReached) {
      this.player.body.setVelocity(0, UNDERWATER_PHYSICS.maxFallSpeed * 0.85);
      this.player.playSwimAnim();
      this.spawnPlayerBubbles(10, 12);
      this.audio?.playSfx('splash');
    } else {
      this.player.body.setVelocity(0, 0);
      this.player.playBaseAnim('professor-idle');
    }

    if (this.floorCollidersGroup) {
      this.floorColliderRef = this.physics.add.collider(
        this.player.sprite,
        this.floorCollidersGroup
      );
    }
    if (this.platformsGroup) {
      this.physics.add.collider(this.player.sprite, this.platformsGroup);
    }
    if (this.blocksGroup) {
      this.physics.add.collider(
        this.player.sprite,
        this.blocksGroup,
        (_playerSprite, blockSprite) => this.handleBlockCollision(blockSprite)
      );
    }
  }

  createAmbientBubbles() {
    const count = this.prefs?.confortoVisual ? 6 : 18;
    for (let i = 0; i < count; i += 1) {
      const r = 1 + Math.random() * 2;
      const sprite = this.add
        .circle(
          Math.random() * WORLD_WIDTH,
          Math.random() * (FLOOR_TOP_Y - 12),
          r,
          0xb4f0ff,
          0.28 + Math.random() * 0.3
        )
        .setDepth(4);
      this.ambientBubbles.push({
        sprite,
        baseX: sprite.x,
        speedY: 10 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  spawnPlayerBubbles(count = 3, spread = 8) {
    if (this.prefs?.confortoVisual || !this.player?.sprite) {
      return;
    }
    for (let i = 0; i < count; i += 1) {
      const r = 1 + Math.random() * 1.8;
      const bx = this.player.sprite.x + (Math.random() - 0.5) * spread;
      const by = this.player.sprite.y - 10 - Math.random() * 14;
      const sprite = this.add
        .circle(bx, by, r, 0xdcfcff, 0.72)
        .setDepth(21);
      this.playerBubbles.push({
        sprite,
        vx: (Math.random() - 0.5) * 14,
        vy: -22 - Math.random() * 24,
        life: 0.75 + Math.random() * 0.45,
        age: 0
      });
    }
  }

  createPauseAndCreditsOverlays(storage) {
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
        this.scene.start('Stage22IntroScene', { irisOpen: false });
      },
      onResetAllProgress: () => {
        clearSaveProgress(storage);
        this.globalPlayerState = resetGlobalPlayerState(storage);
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

  syncHealthHud() {
    if (!this.healthHud || !this.combatState) {
      return;
    }
    this.healthHud.update({
      hp: this.combatState.hp,
      maxHp: this.combatState.maxHp,
      lives: this.combatState.lives,
      codeLines: this.globalPlayerState?.codeLines ?? 0,
      pendrivesCount: this.collectedPendriveSlots.size,
      points: this.points,
      remainingSeconds: Math.ceil(this.remainingSeconds),
      comboCount: this.combatState.comboCount,
      coffeeActive: this.player?.coffeeActive || false,
      coffeeTimer: this.player?.coffeeTimer || 0,
      keyboardAmmo: this.itemState?.keyboardAmmo ?? 0
    });
  }

  persistPlayerVitals() {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    if (!storage || !this.combatState) {
      return;
    }
    const saved = saveGlobalPlayerState(storage, {
      ...this.globalPlayerState,
      hp: this.combatState.hp,
      lives: this.combatState.lives,
      points: this.points,
      hasBadge: Boolean(this.itemState?.hasBadge),
      keyboardAmmo: this.itemState?.keyboardAmmo ?? 0
    });
    this.globalPlayerState = saved.state;
  }

  syncPauseUi(reason = 'manual') {
    if (!this.pauseOverlay) {
      return;
    }
    this.pauseOverlay.update({
      visible: this.paused,
      reason,
      canResume: true,
      prefs: this.prefs,
      controlMode: this.inputManager?.state?.activeSource || 'keyboard'
    });
  }

  openPause(reason = 'manual') {
    if (this.isTransitioning || this.paused) {
      return;
    }
    this.paused = true;
    if (this.physics?.world) {
      this.physics.pause();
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
    if (this.physics?.world) {
      this.physics.resume();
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

  returnToMap({ targetNode = 4 } = {}) {
    if (this.isTransitioning) {
      return;
    }
    this.isTransitioning = true;
    this.closePause();
    if (this.player?.body) {
      this.player.body.setAllowGravity(false);
      this.player.body.setVelocity(0, 0);
    }
    if (this.physics?.world) {
      this.physics.world.pause();
    }
    playIrisClose({
      getCenter: () =>
        getPhaserPointViewportCenter(
          this,
          this.player?.sprite?.x ?? 160,
          (this.player?.sprite?.y ?? 100) - 12
        ),
      durationMs: 420,
      onComplete: () => {
        this.scene.start('WorldMapScene', {
          node: targetNode,
          irisOpen: true
        });
      }
    });
  }

  createUnderwaterPlatforms() {
    this.platformsGroup = this.physics.add.staticGroup();
    const specs = [
      // Trecho 1 (pré-checkpoint)
      { key: 'sub-plataforma-1', x: 180, width: 64, height: 68, ledgeY: 10 },
      { key: 'sub-plataforma-2', x: 465, width: 64, height: 68, ledgeY: 10 },
      { key: 'sub-plataforma-3', x: 710, width: 61, height: 68, ledgeY: 12 },
      { key: 'sub-plataforma-4', x: 965, width: 63, height: 68, ledgeY: 10 },
      { key: 'sub-plataforma-1', x: 1210, width: 64, height: 68, ledgeY: 10 },
      // Trecho 2 (pós-checkpoint até a arena do chefão)
      { key: 'sub-plataforma-2', x: 1585, width: 64, height: 68, ledgeY: 10 },
      { key: 'sub-plataforma-3', x: 1795, width: 61, height: 68, ledgeY: 12 },
      { key: 'sub-plataforma-4', x: 2010, width: 63, height: 68, ledgeY: 10 },
      { key: 'sub-plataforma-2', x: 2245, width: 64, height: 68, ledgeY: 10 },
      // Arena do chefão: 4 plataformas (duas à esquerda e duas à direita)
      ...BOSS_LACO_LEVER_SPOTS.map((spot) => ({
        key: spot.platformKey,
        x: spot.x,
        width: spot.width,
        height: spot.height,
        ledgeY: spot.ledgeY
      }))
    ];

    const baseY = FLOOR_TOP_Y + 4;
    for (const spec of specs) {
      this.add
        .image(spec.x, baseY, spec.key)
        .setOrigin(0.5, 1)
        .setDisplaySize(spec.width, spec.height)
        .setDepth(8);

      const ledgeWorldY = baseY - (spec.height - spec.ledgeY) + 3;
      const topWidth = Math.round(spec.width * 0.78);
      const colliderRect = this.add.rectangle(spec.x, ledgeWorldY + 4, topWidth, 8, 0x000000, 0);
      this.physics.add.existing(colliderRect, true);
      colliderRect.body.checkCollision.down = false;
      colliderRect.body.checkCollision.left = false;
      colliderRect.body.checkCollision.right = false;
      colliderRect.body.checkCollision.up = true;
      this.platformsGroup.add(colliderRect);
    }
  }

  createUnderwaterBlocks() {
    this.blocksGroup = this.physics.add.staticGroup();
    const blockSpecs = [
      // Conjunto 1: logo após a primeira plataforma (1º bloco esconde um teclado!)
      { x: 280, y: 88, type: 'common', hiddenContent: 'teclado' },
      { x: 296, y: 88, type: 'prompt', content: 'codigo' },
      { x: 312, y: 88, type: 'common' },
      // Conjunto 2: acima da plataforma 2
      { x: 448, y: 52, type: 'common' },
      { x: 464, y: 52, type: 'prompt', content: 'cracha' },
      { x: 480, y: 52, type: 'common' },
      // Conjunto 3: trecho do meio
      { x: 608, y: 92, type: 'prompt', content: 'cafe' },
      { x: 624, y: 92, type: 'common' },
      // Conjunto 4: após o 2º abismo
      { x: 1090, y: 78, type: 'common' },
      { x: 1106, y: 78, type: 'prompt', content: 'teclado' },
      { x: 1122, y: 78, type: 'common' },
      // Conjunto 5: pós-checkpoint
      { x: 1680, y: 84, type: 'common' },
      { x: 1696, y: 84, type: 'prompt', content: 'cracha' },
      { x: 1712, y: 84, type: 'prompt', content: 'codigo' },
      // Conjunto 6: antes da arena final
      { x: 2120, y: 76, type: 'common' },
      { x: 2136, y: 76, type: 'prompt', content: 'teclado' },
      { x: 2152, y: 76, type: 'common' }
    ];

    for (const spec of blockSpecs) {
      const texture = spec.type === 'prompt' ? 'bloco-entrada' : 'bloco-comum';
      const sprite = this.blocksGroup.create(spec.x + 8, spec.y + 8, texture);
      sprite.setDepth(10);
      sprite.refreshBody();
      const actor = {
        type: spec.type,
        content: spec.content || 'codigo',
        hiddenContent: spec.hiddenContent || null,
        used: false,
        broken: false,
        sprite
      };
      sprite.setData('blockActor', actor);
      this.blockActors.push(actor);
    }
  }

  handleBlockCollision(blockSprite) {
    if (this.isDying || !blockSprite?.active) {
      return;
    }
    const actor = blockSprite.getData('blockActor');
    if (!actor || actor.broken) {
      return;
    }

    const pBody = this.player.body;
    const bBody = blockSprite.body;
    const hitFromBelow =
      pBody.blocked.up ||
      pBody.touching.up ||
      (pBody.velocity.y <= 0 && pBody.top >= bBody.bottom - 6);

    if (!hitFromBelow) {
      return;
    }

    if (actor.type === 'common') {
      if (actor.hiddenContent && !actor.used) {
        actor.used = true;
        blockSprite.setTexture('bloco-fixo');
        this.audio?.playSfx('item-impacto-bloco1');
        const baseY = blockSprite.y;
        this.tweens.add({
          targets: blockSprite,
          y: baseY - 4,
          duration: 85,
          yoyo: true,
          ease: 'Quad.easeOut'
        });
        this.spawnBlockItem(blockSprite.x, blockSprite.y - 16, actor.hiddenContent);
        return;
      }
      if (actor.used) {
        return;
      }
      actor.broken = true;
      this.points += 10;
      this.audio?.playSfx('item-impacto-bloco2');
      this.spawnBlockDebris(blockSprite.x, blockSprite.y);
      this.spawnPlayerBubbles(4, 10);
      blockSprite.destroy();
      this.persistPlayerVitals();
      this.syncHealthHud();
      return;
    }

    if (actor.type === 'prompt' && !actor.used) {
      actor.used = true;
      blockSprite.setTexture('bloco-fixo');
      this.audio?.playSfx('item-impacto-bloco1');

      const baseY = blockSprite.y;
      this.tweens.add({
        targets: blockSprite,
        y: baseY - 4,
        duration: 85,
        yoyo: true,
        ease: 'Quad.easeOut'
      });

      this.spawnBlockItem(blockSprite.x, blockSprite.y - 16, actor.content);
    }
  }

  spawnBlockDebris(x, y) {
    if (this.prefs?.confortoVisual) {
      return;
    }
    const colors = [0x9f8b76, 0x7d6a56, 0xc7b299, 0x5d4c3c];
    for (let i = 0; i < 6; i += 1) {
      const piece = this.add
        .rectangle(
          x + (Math.random() - 0.5) * 10,
          y + (Math.random() - 0.5) * 8,
          3,
          3,
          colors[i % colors.length],
          1
        )
        .setDepth(15);
      this.blockDebris.push({
        sprite: piece,
        vx: (Math.random() - 0.5) * 85,
        vy: -55 - Math.random() * 55,
        gravity: 200,
        life: 0.65,
        age: 0
      });
    }
  }

  spawnBlockItem(x, y, content) {
    const keyMap = {
      codigo: 'item-codigo',
      cafe: 'item-caneca',
      cracha: 'item-cracha',
      teclado: 'item-teclado'
    };
    const texKey = keyMap[content] || 'item-codigo';
    const sprite = this.add.sprite(x, y + 6, texKey, 0).setDepth(14);
    if (this.anims.exists(`${texKey}-spin`)) {
      sprite.play(`${texKey}-spin`);
    }
    this.tweens.add({
      targets: sprite,
      y,
      duration: 220,
      ease: 'Back.easeOut'
    });
    this.droppedItems.push({
      content,
      sprite,
      baseY: y,
      elapsed: 0
    });
  }

  updateDroppedItemsAndDebris(dt) {
    const pBody = this.player?.body;
    for (let i = this.droppedItems.length - 1; i >= 0; i -= 1) {
      const item = this.droppedItems[i];
      item.elapsed += dt;
      item.sprite.y = item.baseY + Math.sin(item.elapsed * 4.5) * 2;

      if (pBody) {
        const ix = item.sprite.x;
        const iy = item.sprite.y;
        const hit =
          pBody.right > ix - 10 &&
          pBody.left < ix + 10 &&
          pBody.bottom > iy - 10 &&
          pBody.top < iy + 10;
        if (hit) {
          this.collectDroppedItem(item.content);
          item.sprite.destroy();
          this.droppedItems.splice(i, 1);
        }
      }
    }

    for (let i = this.blockDebris.length - 1; i >= 0; i -= 1) {
      const d = this.blockDebris[i];
      d.age += dt;
      if (d.age >= d.life) {
        d.sprite.destroy();
        this.blockDebris.splice(i, 1);
        continue;
      }
      d.vy += d.gravity * dt;
      d.sprite.x += d.vx * dt;
      d.sprite.y += d.vy * dt;
      d.sprite.setAlpha(Math.max(0, 1 - d.age / d.life));
    }
  }

  collectDroppedItem(content) {
    const isSpecialPowerup =
      content === 'cafe' || content === 'cracha' || content === 'teclado';
    this.audio?.playSfx(isSpecialPowerup ? `item-${content}` : 'item-codigo');
    this.spawnPlayerBubbles(5, 10);

    if (isSpecialPowerup) {
      const res = collectItem(
        { itemState: this.itemState, movementState: this.player.movementState },
        content
      );
      this.itemState = res.itemState;
      this.player.setMovementState(res.movementState);
      this.points += (res.bonusPoints || 0) + 50;
      if (res.healAmount > 0) {
        this.combatState.hp = Math.min(
          this.combatState.maxHp,
          this.combatState.hp + res.healAmount
        );
      }
    } else {
      this.points += 10;
      if (this.globalPlayerState) {
        this.globalPlayerState = {
          ...this.globalPlayerState,
          codeLines: (this.globalPlayerState.codeLines || 0) + 1
        };
      }
    }

    this.persistPlayerVitals();
    this.syncHealthHud();
  }

  createStageMarkersAndPendrives() {
    // Bandeira de checkpoint no meio da fase
    this.checkpointFlag = this.add
      .sprite(CHECKPOINT_X, FLOOR_TOP_Y + 2, 'item-bandeira-checkpoint', 0)
      .setOrigin(0.5, 1)
      .setDepth(12);
    if (this.checkpointReached && this.anims.exists('bandeira-checkpoint-balancar')) {
      this.checkpointFlag.play('bandeira-checkpoint-balancar');
    }

    // 3 pendrives colecionáveis escondidos em pontos altos/protegidos da fase 2-2
    const pendriveSpecs = [
      { slot: 1, x: 464, y: 28 },
      { slot: 2, x: 1210, y: 44 },
      { slot: 3, x: 2245, y: 30 }
    ];
    for (const pd of pendriveSpecs) {
      if (this.collectedPendriveSlots.has(pd.slot)) {
        continue;
      }
      const sprite = this.add
        .sprite(pd.x, pd.y, 'item-pendrive', 0)
        .setDepth(14);
      if (this.anims.exists('item-pendrive-spin')) {
        sprite.play('item-pendrive-spin');
      }
      this.pendrives.push({
        slot: pd.slot,
        sprite,
        baseY: pd.y,
        elapsed: pd.slot * 0.8
      });
    }

    // A estrela final só aparece após derrotar o chefão Laço Infinito!
    this.endStar = null;
    this.victoryStarSpawning = false;
  }

  createBossLacoArena() {
    this.bossState = createBossLacoState();

    // Alavanca submarina "break;" com âncora exata na base de pedra (y=27/32) encostada na plataforma
    this.breakLeverSprite = this.add
      .sprite(this.bossState.leverX, this.bossState.leverY + 1, 'alavanca-break', 0)
      .setOrigin(0.5, 27 / 32)
      .setDepth(13)
      .setVisible(false);

    this.breakLeverLabel = this.add
      .text(this.bossState.leverX, this.bossState.leverY - 26, 'break;', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '5px',
        color: '#ffe04b',
        stroke: '#061529',
        strokeThickness: 2
      })
      .setOrigin(0.5)
      .setDepth(14)
      .setVisible(false);

    // Chefão Laço Infinito (spritesheet 6x4 de 48x48)
    this.bossSprite = this.add
      .sprite(this.bossState.x, this.bossState.y, 'mundo-2-chefe-laco-infinito', 0)
      .setOrigin(0.5, 0.5)
      .setDepth(17)
      .setVisible(false);
    if (this.anims.exists('chefe-laco-girando')) {
      this.bossSprite.play('chefe-laco-girando');
    }

    this.bossAlertText = this.add
      .text(this.bossState.x, this.bossState.y - 30, '!', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '10px',
        color: '#ffe04b',
        stroke: '#061529',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(19)
      .setVisible(false);

    this.bossHpText = this.add
      .text(VIEW_WIDTH - 10, 12, '', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6px',
        color: '#c8a6ff',
        stroke: '#061529',
        strokeThickness: 2
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(40)
      .setVisible(false);
  }

  lockBossArena() {
    if (this.arenaLocked || !this.bossState) {
      return;
    }
    this.arenaLocked = true;
    this.arenaIntroActive = true;
    this.bossState = {
      ...this.bossState,
      phase: BOSS_LACO_PHASES.INTRO,
      x: BOSS_LACO_CONFIG.centerX,
      y: -36
    };

    // Desacelera suavemente o jogador dentro da borda esquerda da arena durante a entrada
    this.waterState.velocityX = 0;
    this.player.body.setVelocity(0, 0);
    this.player.facingRight = true;
    this.player.sprite.setFlipX(false);

    // 1. Câmera desliza de forma pausada e cinematográfica para enquadrar toda a arena (1.15 s)
    this.cameras.main.stopFollow();
    this.cameras.main.pan(
      BOSS_LACO_CONFIG.arenaLeftX + VIEW_WIDTH / 2,
      VIEW_HEIGHT / 2,
      1150,
      'Cubic.easeInOut'
    );

    // 2. Uma placa de bloqueio em cada lado da arena, surgindo de baixo do chão (padrão da fase 1-2: depth 5 < 6)
    const placements = [
      BOSS_LACO_CONFIG.arenaLeftX + 14,
      BOSS_LACO_CONFIG.arenaRightX - 12
    ];
    for (let i = 0; i < placements.length; i += 1) {
      const signX = placements[i];
      const targetY = FLOOR_TOP_Y + 3;
      const sign = this.add
        .image(signX, targetY + 34, 'item-bloqueio')
        .setOrigin(0.5, 1)
        .setScale(0.5)
        .setDepth(5);
      this.arenaBarricades.push(sign);
      this.tweens.add({
        targets: sign,
        y: targetY,
        delay: 260 + i * 220,
        duration: 520,
        ease: 'Back.easeOut',
        onStart: () => {
          this.audio?.playSfx('block');
          this.spawnBubblePop(signX, FLOOR_TOP_Y - 2, 5);
        }
      });
    }

    // 3. Chefão emerge lentamente do topo da água após o enquadramento da câmera
    this.bossSprite
      ?.setPosition(BOSS_LACO_CONFIG.centerX, -36)
      .setAlpha(0)
      .setVisible(true);
    if (this.anims.exists('chefe-laco-girando')) {
      this.bossSprite?.play('chefe-laco-girando', true);
    }

    this.time.delayedCall(920, () => {
      if (!this.bossState || this.bossState.defeated) {
        return;
      }
      this.audio?.playSfx('splash');
      this.spawnBubblePop(BOSS_LACO_CONFIG.centerX, 34, 12);

      this.tweens.add({
        targets: this.bossSprite,
        y: BOSS_LACO_CONFIG.centerY,
        alpha: 1,
        duration: 1050,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (!this.bossState || this.bossState.defeated) {
            return;
          }
          this.bossState = activateBossLacoArena(this.bossState, {
            startX: BOSS_LACO_CONFIG.centerX,
            startY: BOSS_LACO_CONFIG.centerY
          });
          this.arenaIntroActive = false;
          this.breakLeverSprite
            ?.setPosition(this.bossState.leverX, this.bossState.leverY + 1)
            .setFrame(0)
            .setAlpha(0)
            .setVisible(true);
          this.tweens.add({
            targets: this.breakLeverSprite,
            alpha: 1,
            duration: 280,
            ease: 'Quad.easeOut'
          });
          this.spawnBubblePop(this.bossState.leverX, this.bossState.leverY - 8, 6);
          this.breakLeverLabel
            ?.setPosition(this.bossState.leverX, this.bossState.leverY - 26)
            .setVisible(true);
          this.bossHpText?.setVisible(true);
          this.updateBossHpLabel();
        }
      });
    });
  }

  updateBossHpLabel() {
    if (!this.bossHpText || !this.bossState) {
      return;
    }
    const hearts = '●'.repeat(this.bossState.hp) + '○'.repeat(this.bossState.maxHp - this.bossState.hp);
    this.bossHpText.setText(`LAÇO INFINITO ${hearts}`);
  }

  clearVictoryRays({ immediate = false } = {}) {
    if (!this.victoryRays || this.victoryRays.length === 0) {
      return;
    }
    const items = this.victoryRays;
    this.victoryRays = [];
    for (const obj of items) {
      if (!obj || !obj.active) {
        continue;
      }
      if (!immediate && this.tweens) {
        this.tweens.killTweensOf(obj);
        this.tweens.add({
          targets: obj,
          alpha: 0,
          scaleY: 0.05,
          scaleX: 0.3,
          duration: 420,
          ease: 'Cubic.easeIn',
          onComplete: () => obj.destroy()
        });
      } else {
        obj.destroy();
      }
    }
  }

  spawnVictoryStar(x) {
    if (this.endStar || this.victoryStarSpawning) {
      return;
    }
    this.victoryStarSpawning = true;
    this.clearVictoryRays({ immediate: true });
    getSoundEngine().stopMusic({ fadeOutMs: 400 });
    this.audio?.playSfx('item-estrela-surge');

    const revealStar = () => {
      if (!this.scene?.isActive?.() || this.endStar) {
        return;
      }
      const starX = Math.max(
        BOSS_LACO_CONFIG.arenaLeftX + 24,
        Math.min(BOSS_LACO_CONFIG.arenaRightX - 24, Number.isFinite(x) ? x : BOSS_LACO_CONFIG.centerX)
      );
      const groundY = FLOOR_TOP_Y + 1;
      const targetStarY = FLOOR_TOP_Y - 38;
      const comfort = Boolean(this.prefs?.confortoVisual);
      const rays = [];

      // Base luminosa surgindo suavemente no chão no ponto exato onde o chefão morreu
      const baseGlow = this.add
        .ellipse(starX, groundY, 38, 9, 0xf6d06b, 1)
        .setAlpha(comfort ? 0.42 : 0)
        .setScale(comfort ? 1 : 0.2, 1)
        .setDepth(15);
      rays.push(baseGlow);
      if (!comfort) {
        this.tweens.add({
          targets: baseGlow,
          scaleX: 1,
          alpha: 0.42,
          duration: 420,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            if (!baseGlow.active) {
              return;
            }
            this.tweens.add({
              targets: baseGlow,
              scaleX: 1.35,
              alpha: 0.68,
              duration: 750,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut'
            });
          }
        });
      }

      // 5 raios dourados subindo do chão atrás da estrela (igual às fases de chefão)
      const rayConfigs = [
        { dx: -10, w: 6, h: 86, angle: -0.26, color: 0xfff4c2, baseAlpha: 0.3, dur: 920, delay: 90 },
        { dx: -5, w: 8, h: 102, angle: -0.13, color: 0xf6d06b, baseAlpha: 0.38, dur: 760, delay: 45 },
        { dx: 0, w: 12, h: 118, angle: 0, color: 0xfff4c2, baseAlpha: 0.46, dur: 680, delay: 0 },
        { dx: 5, w: 8, h: 102, angle: 0.13, color: 0xf6d06b, baseAlpha: 0.38, dur: 820, delay: 45 },
        { dx: 10, w: 6, h: 86, angle: 0.26, color: 0xfff4c2, baseAlpha: 0.3, dur: 980, delay: 90 }
      ];
      for (const cfg of rayConfigs) {
        const ray = this.add
          .rectangle(starX + cfg.dx, groundY + 1, cfg.w, cfg.h, cfg.color, 1)
          .setOrigin(0.5, 1)
          .setRotation(cfg.angle)
          .setAlpha(comfort ? cfg.baseAlpha : 0)
          .setScale(1, comfort ? 1 : 0.05)
          .setDepth(15);
        rays.push(ray);
        if (!comfort) {
          this.tweens.add({
            targets: ray,
            alpha: cfg.baseAlpha,
            scaleY: 1,
            delay: cfg.delay,
            duration: 480,
            ease: 'Cubic.easeOut',
            onComplete: () => {
              if (!ray.active) {
                return;
              }
              this.tweens.add({
                targets: ray,
                alpha: cfg.baseAlpha * 1.45,
                scaleY: 1.08,
                duration: cfg.dur,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
              });
            }
          });
        }
      }
      this.victoryRays = rays;

      // Estrela sobe a partir do chão até a altura de coleta
      this.endStar = this.add
        .sprite(starX, groundY - 4, 'item-estrela', 0)
        .setDepth(16)
        .setScale(0.25)
        .setAlpha(0.2);
      this.endStar.setData('baseY', targetStarY);
      this.endStar.setData('emerging', true);
      if (this.anims.exists('item-estrela-spin')) {
        this.endStar.play('item-estrela-spin');
      }
      this.tweens.add({
        targets: this.endStar,
        y: targetStarY,
        scale: 1,
        alpha: 1,
        duration: 680,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (this.endStar?.active) {
            this.endStar.setData('emerging', false);
          }
        }
      });
      this.spawnBubblePop(starX, groundY - 8, 12);
    };

    if (this.time?.delayedCall) {
      this.time.delayedCall(180, revealStar);
    } else {
      revealStar();
    }
  }

  updateBossLaco(dt, input) {
    this.isNearLever = false;
    if (!this.bossState || this.bossState.defeated) {
      return false;
    }

    if (
      this.bossState.phase === BOSS_LACO_PHASES.WAITING &&
      this.player.sprite.x >= BOSS_LACO_CONFIG.triggerX
    ) {
      this.lockBossArena();
      return false;
    }

    if (
      this.bossState.phase === BOSS_LACO_PHASES.WAITING ||
      this.bossState.phase === BOSS_LACO_PHASES.INTRO
    ) {
      return false;
    }

    const pBody = this.player.body;
    const step = stepBossLaco(this.bossState, dt, {
      playerX: this.player.sprite.x,
      playerY: this.player.sprite.y - 12
    });
    this.bossState = step.state;

    for (const b of step.spawnedBubbles) {
      this.spawnAttackBubble(b);
    }

    // Correnteza do redemoinho do chefão
    if (step.vortexPullX !== 0 || step.vortexPullY !== 0) {
      this.waterState.velocityX += step.vortexPullX * dt * 2.2;
      this.player.body.setVelocityY(
        Math.max(
          -UNDERWATER_PHYSICS.maxSwimUpSpeed,
          Math.min(
            UNDERWATER_PHYSICS.maxFallSpeed,
            this.player.body.velocity.y + step.vortexPullY * dt * 2.2
          )
        )
      );
    }

    // Atualiza posição e animação do spritesheet do chefão
    if (this.bossSprite) {
      this.bossSprite.setPosition(this.bossState.x, this.bossState.y);
      this.bossSprite.setFlipX(this.player.sprite.x > this.bossState.x);

      let targetAnim = 'chefe-laco-girando';
      if (this.bossState.phase === BOSS_LACO_PHASES.HIT) {
        targetAnim = 'chefe-laco-atingido';
      } else if (this.bossState.phase === BOSS_LACO_PHASES.STUNNED) {
        targetAnim = 'chefe-laco-tonto';
      } else if (this.bossState.telegraphTimer > 0) {
        targetAnim = 'chefe-laco-ataque';
      }

      if (
        this.anims.exists(targetAnim) &&
        this.bossSprite.anims.currentAnim?.key !== targetAnim
      ) {
        this.bossSprite.play(targetAnim, true);
      }
      this.bossSprite.setAlpha(this.bossState.phase === BOSS_LACO_PHASES.HIT ? 0.85 : 1);
    }

    this.bossAlertText
      ?.setVisible(this.bossState.telegraphTimer > 0)
      .setPosition(this.bossState.x, this.bossState.y - 30);

    // Atualiza alavanca submarina "break;" sobre a plataforma sorteada — aciona com o botão de ação
    let consumedActionButton = false;
    if (this.breakLeverSprite) {
      const lx = this.bossState.leverX;
      const ly = this.bossState.leverY;
      this.breakLeverSprite.setPosition(lx, ly + 1);
      this.breakLeverSprite.setFrame(this.bossState.leverActive ? 0 : 1);

      const nearLever =
        this.bossState.leverActive &&
        pBody.right > lx - 16 &&
        pBody.left < lx + 16 &&
        pBody.bottom > ly - 24 &&
        pBody.top < ly + 10;
      this.isNearLever = nearLever;

      this.breakLeverLabel
        ?.setPosition(lx, ly - 26)
        .setText('break;')
        .setColor(this.bossState.leverActive ? '#ffe04b' : '#7cff9b');

      if (nearLever && input?.fireJustPressed) {
        const leverRes = triggerBreakLever(this.bossState);
        if (leverRes.triggered) {
          this.bossState = leverRes.state;
          consumedActionButton = true;
          this.audio?.playSfx('collect');
          this.spawnBubblePop(lx, ly - 10, 8);
        }
      }
    }

    // Colisão jogador × chefão
    const bLeft = this.bossState.x - 20;
    const bRight = this.bossState.x + 20;
    const bTop = this.bossState.y - 18;
    const bBottom = this.bossState.y + 18;
    const overlapsBoss =
      pBody.right > bLeft &&
      pBody.left < bRight &&
      pBody.bottom > bTop &&
      pBody.top < bBottom;

    if (overlapsBoss) {
      const stomp = isStompCollision({
        playerBottom: pBody.bottom,
        playerVelocityY: pBody.velocity.y,
        enemyTop: bTop,
        enemyHeight: 36
      });

      if (stomp) {
        const deathX = this.bossState.x;
        const res = resolveBossLacoStomp(this.bossState);
        this.bossState = res.state;
        if (res.outcome === 'damage-player') {
          this.damagePlayer(UNDERWATER_BOSS_DAMAGE, this.bossState.x);
        } else if (res.outcome === 'damaged') {
          this.player.body.setVelocityY(-185);
          this.audio?.playSfx('inimigo-morte');
          this.spawnBubblePop(this.bossState.x, this.bossState.y, 10);
          this.updateBossHpLabel();
        } else if (res.outcome === 'defeated') {
          this.points += res.points;
          this.player.body.setVelocityY(-185);
          this.audio?.playSfx('victory');
          this.spawnBubblePop(deathX, this.bossState.y, 16);
          this.bossSprite?.setVisible(false);
          this.bossAlertText?.setVisible(false);
          this.breakLeverSprite?.setVisible(false);
          this.breakLeverLabel?.setVisible(false);
          this.bossHpText?.setVisible(false);
          for (const plate of this.arenaBarricades) {
            if (plate?.active) {
              this.tweens.add({
                targets: plate,
                y: FLOOR_TOP_Y + 37,
                duration: 450,
                ease: 'Quad.easeIn',
                onComplete: () => plate.destroy()
              });
            }
          }
          this.arenaBarricades = [];
          this.persistPlayerVitals();
          this.syncHealthHud();
          this.spawnVictoryStar(deathX);
        }
      } else {
        this.damagePlayer(UNDERWATER_BOSS_DAMAGE, this.bossState.x);
      }
    }

    return consumedActionButton;
  }

  updateStageMarkersAndPendrives(dt) {
    const pBody = this.player?.body;
    if (!pBody) {
      return;
    }

    // Ativação do checkpoint
    if (!this.checkpointReached && this.player.sprite.x >= CHECKPOINT_X - 10) {
      this.checkpointReached = true;
      this.audio?.playSfx('item-bandeira-fase');
      this.spawnPlayerBubbles(8, 14);
      playCheckpointLightBurst(this, CHECKPOINT_X, FLOOR_TOP_Y, {
        comfortMode: Boolean(this.prefs?.confortoVisual)
      });
      if (this.checkpointFlag && this.anims.exists('bandeira-checkpoint-subir')) {
        this.checkpointFlag.play('bandeira-checkpoint-subir');
        this.checkpointFlag.once('animationcomplete-bandeira-checkpoint-subir', () => {
          if (this.checkpointFlag?.active && this.anims.exists('bandeira-checkpoint-balancar')) {
            this.checkpointFlag.play('bandeira-checkpoint-balancar');
          }
        });
      }
    }

    // Coleta dos 3 pendrives
    for (let i = this.pendrives.length - 1; i >= 0; i -= 1) {
      const pd = this.pendrives[i];
      pd.elapsed += dt;
      pd.sprite.y = pd.baseY + Math.sin(pd.elapsed * 3.8) * 2.5;

      const hit =
        pBody.right > pd.sprite.x - 10 &&
        pBody.left < pd.sprite.x + 10 &&
        pBody.bottom > pd.sprite.y - 10 &&
        pBody.top < pd.sprite.y + 10;
      if (hit) {
        this.collectedPendriveSlots.add(pd.slot);
        this.points += 500;
        this.audio?.playSfx('item-pendrive');
        this.spawnBubblePop(pd.sprite.x, pd.sprite.y, 7);
        pd.sprite.destroy();
        this.pendrives.splice(i, 1);
        this.persistPlayerVitals();
        this.syncHealthHud();
      }
    }

    // Estrela final da arena (só coletável após subir do chão)
    if (!this.stageCompleted && this.endStar?.active && !this.endStar.getData('emerging')) {
      const baseY = this.endStar.getData('baseY') ?? FLOOR_TOP_Y - 38;
      this.endStar.y = baseY + Math.sin(this.time.now * 0.004) * 3;
      const reachedEnd =
        pBody.right > this.endStar.x - 12 &&
        pBody.left < this.endStar.x + 12 &&
        pBody.bottom > this.endStar.y - 12 &&
        pBody.top < this.endStar.y + 12;
      if (reachedEnd) {
        this.completeUnderwaterStage();
      }
    }
  }

  completeUnderwaterStage() {
    if (this.stageCompleted) {
      return;
    }
    this.stageCompleted = true;
    this.clearVictoryRays();
    getSoundEngine().playMusic('chorus-fim-fase', { loop: false, restart: true, fadeInMs: 0 });
    const timeBonus = Math.max(0, Math.floor(this.remainingSeconds)) * 10;
    this.points += timeBonus;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    if (storage && this.saveState) {
      const committed = commitStageCompletion(storage, this.saveState, {
        stageId: '2-2',
        score: this.points,
        pendrives: Array.from(this.collectedPendriveSlots),
        tipTitle: getPythonTipForStage('2-2')?.title || ''
      });
      this.saveState = committed.save;
    }

    this.persistPlayerVitals();
    this.syncHealthHud();
    if (this.endStar?.active) {
      this.spawnBubblePop(this.endStar.x, this.endStar.y, 10);
      this.endStar.destroy();
    }

    // Aguarda o professor encostar no chão sólido antes do cumprimento vulcano
    this.waitingForVictoryLanding = true;
    this.victoryCelebrationStarted = false;
    this.waterState.velocityX = 0;
    this.player.body.setVelocityX(0);
    this.player.facingRight = true;
    this.player.sprite.setFlipX(false);
  }

  startVictoryCelebration() {
    if (this.victoryCelebrationStarted) {
      return;
    }
    this.victoryCelebrationStarted = true;
    this.waitingForVictoryLanding = false;
    this.player.body.setVelocity(0, 0);
    this.player.facingRight = true;
    this.player.sprite.setFlipX(false);
    this.player.sprite.anims.timeScale = 1;
    this.player.triggerCelebrate();

    // Aguarda 1 segundo após o cumprimento vulcano e volta para o mapa com íris
    this.time.delayedCall(1000, () => {
      this.returnToMap({ targetNode: 4 });
    });
  }

  update(_time, deltaMs) {
    if (this.isTransitioning) {
      return;
    }

    const input = this.inputManager.sample();
    if (input.pauseJustPressed) {
      this.togglePause();
      return;
    }

    if (this.paused) {
      return;
    }

    const safeDeltaMs = Math.min(50, Number.isFinite(deltaMs) ? deltaMs : 16.67);
    const dt = safeDeltaMs / 1000;

    if (this.stageCompleted) {
      this.player.body.setVelocityX(0);
      const onGround = Boolean(this.player.body.blocked.down || this.player.body.touching.down);
      if (this.waitingForVictoryLanding) {
        if (onGround) {
          this.startVictoryCelebration();
        } else {
          this.player.body.setVelocityY(
            Math.min(UNDERWATER_PHYSICS.maxFallSpeed, Math.max(60, this.player.body.velocity.y))
          );
          this.player.playSwimAnim();
        }
      }
      this.updateOceanAnimation(dt);
      this.updateAbyssStreams(dt);
      this.updateParallax();
      this.updateBubbles(dt);
      return;
    }

    if (!this.isDying && !this.stageCompleted) {
      if (this.arenaIntroActive) {
        // Chegada cinematográfica na arena: professor flutua/pousa suavemente enquanto a câmera e o chefão entram
        this.player.body.setVelocityX(0);
        const onGround = Boolean(this.player.body.blocked.down || this.player.body.touching.down);
        if (onGround) {
          this.player.playBaseAnim('professor-idle');
        } else {
          this.player.playSwimAnim();
        }
        this.updateOceanAnimation(dt);
        this.updateAbyssStreams(dt);
        this.updateParallax();
        this.updateBubbles(dt);
        return;
      }

      this.remainingSeconds = Math.max(0, this.remainingSeconds - dt);
      if (this.remainingSeconds <= 0) {
        const pit = resolvePitFall(this.combatState, this.itemState);
        this.combatState = pit.combatState;
        this.itemState = pit.itemState;
        this.triggerUnderwaterDeath();
        return;
      }
      this.stepUnderwaterPlayer(input, dt);
      this.itemState = stepItemTimers(this.itemState, dt);
      const leverActivated = this.updateBossLaco(dt, input);
      if (input.fireJustPressed && !leverActivated) {
        this.tryFireKeyProjectile();
      }
      this.updateKeyProjectiles(dt);
      this.updateUnderwaterEnemies(dt);
      this.updateEnemyBubbles(dt);
      this.updateDroppedItemsAndDebris(dt);
      this.updateStageMarkersAndPendrives(dt);
      this.player.setBadgeVisual(this.itemState.hasBadge, {
        visualComfort: Boolean(this.prefs?.confortoVisual),
        dt
      });
      this.syncHealthHud();
    }
    this.updateOceanAnimation(dt);
    this.updateAbyssStreams(dt);
    this.updateParallax();
    this.updateBubbles(dt);
  }

  createUnderwaterEnemies() {
    const spawns = [
      // Trecho 1 (pré-checkpoint)
      { id: 'crab-1', type: 'caranguejo', x: 240, y: FLOOR_TOP_Y, minX: 190, maxX: 305, dir: -1 },
      { id: 'dolphin-1', type: 'golfinho', x: 420, y: 92, minX: 350, maxX: 500, dir: -1 },
      { id: 'cat-1', type: 'gato', x: 600, y: 96, minX: 530, maxX: 675, dir: -1 },
      { id: 'whale-1', type: 'baleia', x: 780, y: 76, minX: 705, maxX: 845, dir: -1 },
      { id: 'crab-2', type: 'caranguejo', x: 1035, y: FLOOR_TOP_Y, minX: 960, maxX: 1110, dir: -1 },
      { id: 'dolphin-2', type: 'golfinho', x: 1125, y: 78, minX: 1030, maxX: 1230, dir: -1 },
      // Trecho 2 (pós-checkpoint)
      { id: 'cat-2', type: 'gato', x: 1640, y: 90, minX: 1560, maxX: 1720, dir: -1 },
      { id: 'whale-2', type: 'baleia', x: 1800, y: 70, minX: 1725, maxX: 1865, dir: -1 },
      { id: 'dolphin-3', type: 'golfinho', x: 2055, y: 84, minX: 1965, maxX: 2150, dir: -1 },
      { id: 'crab-3', type: 'caranguejo', x: 2135, y: FLOOR_TOP_Y, minX: 2060, maxX: 2210, dir: -1 },
      { id: 'cat-3', type: 'gato', x: 2285, y: 78, minX: 2210, maxX: 2370, dir: -1 }
    ];

    for (const cfg of spawns) {
      const state = createUnderwaterEnemy(cfg);
      const sprite = this.add
        .sprite(state.x, state.y, state.textureKey, 0)
        .setOrigin(0.5, 1)
        .setDepth(16);
      sprite.play(`${state.textureKey}-walk`);

      const alert = this.add
        .text(state.x, state.y - 34, '!', {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '9px',
          color: '#ffe04b',
          stroke: '#061529',
          strokeThickness: 3
        })
        .setOrigin(0.5)
        .setDepth(18)
        .setVisible(false);

      this.enemyActors.push({ state, sprite, alert, hitFlashTimer: 0 });
    }
  }

  ensureAttackBubbleTextures() {
    const key = 'sub-bolha-ataque';
    if (this.textures.exists(key)) {
      return;
    }
    const size = 11;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    const c = size / 2;
    const r = c - 1.2;

    // Interior translúcido para ver o cenário através da bolha
    g.fillStyle(0xaefbff, 0.24);
    g.fillCircle(c, c, r - 0.4);

    // Contorno externo sutil para contraste contra o oceano
    g.lineStyle(1, 0x0b4b75, 0.72);
    g.strokeCircle(c, c, r + 0.3);

    // Aro brilhante principal da bolha
    g.lineStyle(1.2, 0x7ef8ff, 0.92);
    g.strokeCircle(c, c, r - 0.3);

    // Reflexo iridescente no arco inferior direito
    g.lineStyle(0.9, 0xd9c2ff, 0.55);
    g.beginPath();
    g.arc(c, c, r - 1.2, 0.25, 1.35, false);
    g.strokePath();

    // Brilho especular branco no canto superior esquerdo
    g.fillStyle(0xffffff, 0.95);
    g.fillRect(Math.round(c - r * 0.52), Math.round(c - r * 0.52), 2, 2);

    g.generateTexture(key, size, size);
    g.destroy();
  }

  spawnAttackBubble(spec) {
    const sprite = this.add
      .image(spec.x, spec.y, 'sub-bolha-ataque')
      .setDepth(19)
      .setAlpha(0.9);

    this.enemyBubbles.push({
      ...spec,
      age: 0,
      wobblePhase: Math.random() * Math.PI * 2,
      trailTimer: 0,
      sprite
    });
  }

  spawnBubblePop(x, y, count = 5) {
    if (this.prefs?.confortoVisual) {
      return;
    }
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 22 + Math.random() * 26;
      const drop = this.add
        .circle(x, y, 1.3, i % 2 === 0 ? 0xffffff : 0x8ef7ff, 0.85)
        .setDepth(19.5);
      this.playerBubbles.push({
        sprite: drop,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 12,
        life: 0.32 + Math.random() * 0.16,
        age: 0
      });
    }
  }

  updateUnderwaterEnemies(dt) {
    if (!this.player?.sprite || !this.combatState) {
      return;
    }

    const inv = stepInvincibility(this.combatState, dt);
    this.combatState = inv.combatState;
    this.player.setInvincibilityVisual({
      isInvincible: inv.isInvincible,
      isVisible: inv.isVisible
    });

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const pBody = this.player.body;

    for (let i = this.enemyActors.length - 1; i >= 0; i -= 1) {
      const actor = this.enemyActors[i];
      if (actor.state.defeated) {
        continue;
      }

      const res = stepUnderwaterEnemy(actor.state, dt, {
        playerX: px,
        playerY: py,
        floorY: FLOOR_TOP_Y
      });
      actor.state = res.enemy;

      for (const b of res.spawnedBubbles) {
        this.spawnAttackBubble(b);
      }

      actor.sprite.setPosition(actor.state.x, actor.state.y);
      actor.sprite.setFlipX(actor.state.dir < 0);

      if (actor.state.type === 'caranguejo') {
        const animKey = actor.state.clawsRaised
          ? 'personagem-carangueijo-rust-guard'
          : 'personagem-carangueijo-rust-walk';
        if (actor.sprite.anims.currentAnim?.key !== animKey) {
          actor.sprite.play(animKey, true);
        }
      } else if (actor.state.type === 'gato' && actor.state.phase === 'dash') {
        actor.sprite.setFrame(13);
      } else {
        const walkKey = `${actor.state.textureKey}-walk`;
        if (actor.sprite.anims.currentAnim?.key !== walkKey) {
          actor.sprite.play(walkKey, true);
        }
      }

      if (actor.hitFlashTimer > 0) {
        actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
        actor.sprite.setAlpha(actor.hitFlashTimer > 0 ? 0.55 : 1);
      }

      const showTelegraph = actor.state.phase === 'telegraph';
      actor.alert.setVisible(showTelegraph);
      if (showTelegraph) {
        actor.alert.setPosition(actor.state.x, actor.state.y - 34);
      }

      // Colisão jogador × inimigo
      const enemyW = actor.state.type === 'baleia' ? 24 : 20;
      const enemyH = 22;
      const eLeft = actor.state.x - enemyW / 2;
      const eRight = actor.state.x + enemyW / 2;
      const eTop = actor.state.y - enemyH;
      const eBottom = actor.state.y;

      const overlaps =
        pBody.right > eLeft &&
        pBody.left < eRight &&
        pBody.bottom > eTop &&
        pBody.top < eBottom;

      if (!overlaps) {
        continue;
      }

      const stomp = isStompCollision({
        playerBottom: pBody.bottom,
        playerVelocityY: pBody.velocity.y,
        enemyTop: eTop,
        enemyHeight: enemyH
      });

      if (stomp) {
        const stompRes = resolveStompOnEnemy(this.combatState, actor.state);
        this.combatState = stompRes.combatState;
        actor.state = stompRes.enemyState;

        if (stompRes.outcome === 'damage-player') {
          this.damagePlayer(UNDERWATER_ENEMY_DAMAGE, actor.state.x);
        } else if (stompRes.outcome === 'damaged-enemy') {
          actor.hitFlashTimer = 0.25;
          this.player.body.setVelocityY(-165);
          this.audio?.playSfx('inimigo-morte');
          this.spawnPlayerBubbles(6, 12);
          this.syncHealthHud();
        } else if (stompRes.outcome === 'defeated') {
          this.points += stompRes.points;
          this.player.body.setVelocityY(-170);
          this.audio?.playSfx('inimigo-morte');
          this.spawnPlayerBubbles(10, 16);
          actor.sprite.destroy();
          actor.alert.destroy();
          this.enemyActors.splice(i, 1);
          this.persistPlayerVitals();
          this.syncHealthHud();
        }
      } else {
        this.damagePlayer(UNDERWATER_ENEMY_DAMAGE, actor.state.x);
      }
    }
  }

  updateEnemyBubbles(dt) {
    const pBody = this.player?.body;
    const comfortMode = Boolean(this.prefs?.confortoVisual);

    for (let i = this.enemyBubbles.length - 1; i >= 0; i -= 1) {
      const b = this.enemyBubbles[i];
      b.age += dt;
      b.vy += (b.buoyancy || 0) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const wobble = comfortMode ? 0 : Math.sin(b.age * 11 + b.wobblePhase);
      const bobY = comfortMode ? 0 : Math.cos(b.age * 7 + b.wobblePhase) * 1.4;

      b.sprite.setPosition(b.x, b.y + bobY);
      b.sprite.setScale(1 + wobble * 0.12, 1 - wobble * 0.12);
      b.sprite.setAlpha(0.84 + wobble * 0.08);

      // Rastro de micro-bolhas translúcidas enquanto a bolha viaja pela água
      if (!comfortMode) {
        b.trailTimer += dt;
        if (b.trailTimer >= 0.11) {
          b.trailTimer = 0;
          const trail = this.add
            .circle(
              b.x - Math.sign(b.vx || 1) * 4 + (Math.random() - 0.5) * 3,
              b.y + (Math.random() - 0.5) * 3,
              1.1,
              0xc6fbff,
              0.55
            )
            .setDepth(18.8);
          this.playerBubbles.push({
            sprite: trail,
            vx: -b.vx * 0.12,
            vy: -18 - Math.random() * 14,
            life: 0.35,
            age: 0
          });
        }
      }

      const expired =
        b.age >= b.life ||
        b.x < -12 ||
        b.x > WORLD_WIDTH + 12 ||
        b.y < 10 ||
        b.y > FLOOR_TOP_Y + 4;

      let hitPlayer = false;
      if (!expired && pBody) {
        const r = b.radius || 4;
        hitPlayer =
          pBody.right > b.x - r &&
          pBody.left < b.x + r &&
          pBody.bottom > b.y - r &&
          pBody.top < b.y + r;
      }

      if (hitPlayer) {
        const dmg = b.source === 'chefe' ? UNDERWATER_BOSS_DAMAGE : UNDERWATER_ENEMY_DAMAGE;
        this.damagePlayer(dmg, b.x);
      }

      if (expired || hitPlayer) {
        this.spawnBubblePop(b.x, b.y, hitPlayer ? 6 : 4);
        b.sprite.destroy();
        this.enemyBubbles.splice(i, 1);
      }
    }
  }

  damagePlayer(amount, sourceX) {
    if (this.isDying) {
      return;
    }
    const hit = resolvePlayerHit(this.combatState, this.itemState, amount);
    if (hit.ignored) {
      return;
    }
    this.combatState = hit.combatState;
    this.itemState = hit.itemState;
    this.spawnPlayerBubbles(7, 12);

    if (!this.prefs?.confortoVisual) {
      this.cameras.main.shake(120, 0.007);
    }

    if (hit.lifeLost) {
      this.triggerUnderwaterDeath();
      return;
    }

    this.audio?.playSfx('guanabara-dano');

    const pushDir = this.player.sprite.x >= sourceX ? 1 : -1;
    this.waterState.velocityX = pushDir * 72;
    this.player.body.setVelocityY(-95);

    this.persistPlayerVitals();
    this.syncHealthHud();
  }

  tryFireKeyProjectile() {
    const attempt = tryFireKey(this.itemState, this.keyProjectiles.length);
    if (!attempt.fired) {
      return;
    }
    this.itemState = attempt.itemState;
    const dir = this.player.facingRight ? 1 : -1;
    const x = this.player.sprite.x + dir * 12;
    const y = this.player.sprite.y - 16;

    const sprite = this.add.sprite(x, y, 'item-tecla-teclado', 0).setDepth(19);
    if (this.anims.exists('item-tecla-teclado-spin')) {
      sprite.play('item-tecla-teclado-spin');
    }
    this.audio?.playSfx('guanabara-tiro');
    this.spawnPlayerBubbles(2, 6);

    this.keyProjectiles.push({
      sprite,
      vx: dir * KEY_PROJECTILE_SPEED,
      age: 0,
      life: 1.5
    });

    this.persistPlayerVitals();
    this.syncHealthHud();
  }

  updateKeyProjectiles(dt) {
    const camLeft = this.cameras.main.scrollX - 24;
    const camRight = this.cameras.main.scrollX + VIEW_WIDTH + 24;

    for (let i = this.keyProjectiles.length - 1; i >= 0; i -= 1) {
      const proj = this.keyProjectiles[i];
      proj.age += dt;
      proj.sprite.x += proj.vx * dt;

      let remove =
        proj.age >= proj.life ||
        proj.sprite.x < camLeft ||
        proj.sprite.x > camRight;

      if (!remove) {
        const px = proj.sprite.x;
        const py = proj.sprite.y;

        // Teclas ricocheteiam no chefão (só pulo por cima após a alavanca break causa dano)
        if (
          this.bossState &&
          !this.bossState.defeated &&
          this.bossState.phase !== BOSS_LACO_PHASES.WAITING
        ) {
          const hitBoss =
            px + 6 > this.bossState.x - 20 &&
            px - 6 < this.bossState.x + 20 &&
            py + 6 > this.bossState.y - 18 &&
            py - 6 < this.bossState.y + 18;
          if (hitBoss) {
            this.audio?.playSfx('block');
            remove = true;
          }
        }
      }

      if (!remove) {
        const px = proj.sprite.x;
        const py = proj.sprite.y;
        for (let j = this.enemyActors.length - 1; j >= 0; j -= 1) {
          const actor = this.enemyActors[j];
          if (actor.state.defeated) {
            continue;
          }
          const enemyW = actor.state.type === 'baleia' ? 24 : 20;
          const enemyH = 22;
          const hit =
            px + 6 > actor.state.x - enemyW / 2 &&
            px - 6 < actor.state.x + enemyW / 2 &&
            py + 6 > actor.state.y - enemyH &&
            py - 6 < actor.state.y;

          if (!hit) {
            continue;
          }

          const res = resolveKeyProjectileHit(actor.state);
          actor.state = res.enemyState;
          remove = true;

          if (res.ricochet) {
            this.audio?.playSfx('block');
          } else if (res.defeated) {
            this.points += res.points;
            this.audio?.playSfx('inimigo-morte');
            this.spawnBubblePop(actor.state.x, actor.state.y - 12, 7);
            actor.sprite.destroy();
            actor.alert.destroy();
            this.enemyActors.splice(j, 1);
            this.persistPlayerVitals();
            this.syncHealthHud();
          } else if (res.hit) {
            actor.hitFlashTimer = 0.25;
            this.audio?.playSfx('inimigo-morte');
            this.spawnBubblePop(actor.state.x, actor.state.y - 12, 4);
          }
          break;
        }
      }

      if (remove) {
        proj.sprite.destroy();
        this.keyProjectiles.splice(i, 1);
      }
    }
  }

  triggerUnderwaterDeath() {
    if (this.isDying) {
      return;
    }
    this.isDying = true;
    this.audio?.playSfx('guanabara-morrer');
    this.itemState = {
      ...this.itemState,
      keyboardAmmo: 0
    };
    this.player.setBadgeVisual(false);

    const isGameOver = this.combatState.lives <= 0;
    if (!isGameOver) {
      this.combatState.hp = this.combatState.maxHp;
    }
    this.persistPlayerVitals();
    this.syncHealthHud();

    // Sem animação de morte: desliga o chão e faz o corpo cair lentamente desaparecendo
    if (this.floorColliderRef) {
      this.floorColliderRef.active = false;
    }
    this.player.body.setAllowGravity(false);
    this.player.body.setVelocity(0, 0);
    this.player.sprite.anims.pause();

    const startX = this.player.sprite.x;
    const startY = this.player.sprite.y;

    this.tweens.add({
      targets: this.player.sprite,
      y: startY + 72,
      alpha: 0,
      duration: 1100,
      ease: 'Quad.easeIn'
    });

    // Fantasminha sobe normalmente a partir do corpo do professor
    const finishDeath = () => {
      if (this.isTransitioning) {
        return;
      }
      if (isGameOver) {
        this.isTransitioning = true;
        playIrisClose({
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
          durationMs: 420,
          onComplete: () => {
            this.scene.start('GameOverScene', { stageId: '2-2' });
          }
        });
        return;
      }
      this.scene.restart({
        entryX: this.entryX,
        checkpointReached: this.checkpointReached,
        collectedPendriveSlots: Array.from(this.collectedPendriveSlots)
      });
    };

    if (!this.textures.exists('professor-fantasma')) {
      this.time.delayedCall(1200, finishDeath);
      return;
    }

    const ghost = this.add
      .sprite(startX, startY - 6, 'professor-fantasma', 0)
      .setOrigin(0.5, 1)
      .setDepth(28)
      .setAlpha(0.92);
    if (!this.player.facingRight) {
      ghost.setFlipX(true);
    }
    if (this.anims.exists('professor-fantasma-subir')) {
      ghost.play('professor-fantasma-subir');
    }

    this.tweens.add({
      targets: ghost,
      y: -52,
      alpha: 0.25,
      duration: 1450,
      ease: 'Sine.easeIn',
      onUpdate: (tween) => {
        if (!this.prefs?.confortoVisual && ghost.active) {
          ghost.x = startX + Math.sin(tween.progress * Math.PI * 4) * 5;
        }
      },
      onComplete: () => {
        if (ghost && ghost.active) {
          ghost.destroy();
        }
        finishDeath();
      }
    });
  }

  ensureOceanWaveTextures() {
    if (!this.textures.exists('sub-onda-fundo')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x9ff2ff, 0.55);
      const bands = [
        [4, 2, 26, 2], [42, 4, 22, 2], [78, 1, 30, 2], [122, 5, 24, 2],
        [16, 9, 18, 2], [58, 11, 28, 2], [104, 10, 20, 2], [140, 8, 18, 2],
        [28, 16, 16, 1], [86, 17, 22, 1]
      ];
      for (const [x, y, w, h] of bands) {
        g.fillRect(x, y, w, h);
      }
      g.generateTexture('sub-onda-fundo', 160, 22);
      g.destroy();
    }

    if (!this.textures.exists('sub-onda-frente')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xdcfcff, 0.7);
      const crests = [
        [0, 1, 20, 2], [32, 3, 28, 2], [74, 2, 18, 2], [108, 4, 32, 2],
        [18, 8, 24, 2], [62, 7, 22, 1], [96, 10, 26, 2], [136, 9, 20, 1],
        [44, 14, 18, 1], [116, 15, 16, 1]
      ];
      for (const [x, y, w, h] of crests) {
        g.fillRect(x, y, w, h);
      }
      g.generateTexture('sub-onda-frente', 160, 20);
      g.destroy();
    }
  }

  updateOceanAnimation(dt) {
    if (!this.oceanAnimState) {
      return;
    }
    const comfortMode = Boolean(this.prefs?.confortoVisual);
    stepOceanAnimState(this.oceanAnimState, dt, { comfortMode });

    const scrollX = this.cameras.main.scrollX;
    if (this.oceanWaveBack) {
      this.oceanWaveBack.tilePositionX = this.oceanAnimState.waveBackX + scrollX * 0.08;
      this.oceanWaveBack.y = Math.round(this.oceanAnimState.waveBobY);
    }
    if (this.oceanWaveFront) {
      this.oceanWaveFront.tilePositionX = this.oceanAnimState.waveFrontX + scrollX * 0.12;
      this.oceanWaveFront.y = 2 - Math.round(this.oceanAnimState.waveBobY);
    }

    if (this.oceanRaysGraphics) {
      this.oceanRaysGraphics.clear();
      const rayParallax = -(scrollX * 0.04) % 32;
      for (const ray of this.oceanAnimState.rayStates) {
        const tx = ray.topX + rayParallax;
        const bx = ray.bottomX + rayParallax;
        this.oceanRaysGraphics.fillStyle(0x9ff2ff, ray.alpha);
        this.oceanRaysGraphics.beginPath();
        this.oceanRaysGraphics.moveTo(tx - ray.topW / 2, 0);
        this.oceanRaysGraphics.lineTo(tx + ray.topW / 2, 0);
        this.oceanRaysGraphics.lineTo(bx + ray.bottomW / 2, 156);
        this.oceanRaysGraphics.lineTo(bx - ray.bottomW / 2, 156);
        this.oceanRaysGraphics.closePath();
        this.oceanRaysGraphics.fillPath();
      }
    }
  }

  stepUnderwaterPlayer(input, dt) {
    const onGround = Boolean(this.player.body.blocked.down || this.player.body.touching.down);

    if (this.isInitialEntryFall && onGround) {
      this.isInitialEntryFall = false;
      this.spawnPlayerBubbles(5, 14);
    }
    if (onGround && this.combatState?.comboCount > 0) {
      this.combatState = resetCombo(this.combatState);
      this.syncHealthHud();
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const nextVx = stepUnderwaterHorizontal(
      this.waterState.velocityX,
      {
        moveDir,
        isRunning: input.run,
        hasCoffee: this.player.coffeeActive,
        onGround
      },
      dt
    );
    this.waterState.velocityX = nextVx;
    this.player.body.setVelocityX(nextVx);

    if (moveDir !== 0) {
      this.player.facingRight = moveDir > 0;
      this.player.sprite.setFlipX(!this.player.facingRight);
    }

    const jumpRes = stepUnderwaterJump(
      this.waterState,
      {
        onGround,
        velocityY: this.player.body.velocity.y,
        jumpJustPressed: !this.isInitialEntryFall && input.jumpJustPressed,
        jumpHeld: input.jumpHeld
      },
      dt
    );
    this.waterState = jumpRes.state;
    let finalVy = clampUnderwaterFallSpeed(jumpRes.velocityY);

    // Correnteza dos abismos escuros: puxa o jogador para baixo e mata se cair no fundo do poço
    const abyssPull = computeAbyssCurrentPull(
      this.player.sprite.x,
      this.player.sprite.y,
      this.abysses,
      FLOOR_TOP_Y
    );
    if (abyssPull.isLethal) {
      const pit = resolvePitFall(this.combatState, this.itemState);
      this.combatState = pit.combatState;
      this.itemState = pit.itemState;
      this.triggerUnderwaterDeath();
      return;
    }
    if (abyssPull.pullAccelY > 0) {
      this.player.body.setMaxVelocityY(ABYSS_PHYSICS.maxPullFallSpeed);
      finalVy = Math.min(
        ABYSS_PHYSICS.maxPullFallSpeed,
        finalVy + abyssPull.pullAccelY * dt
      );
      if (abyssPull.pullVx !== 0) {
        this.player.body.setVelocityX(nextVx + abyssPull.pullVx);
      }
    } else {
      this.player.body.setMaxVelocityY(UNDERWATER_PHYSICS.maxFallSpeed);
    }

    this.player.body.setVelocityY(finalVy);

    if (jumpRes.jumped) {
      this.audio?.playSfx('jump');
      this.spawnPlayerBubbles(jumpRes.swam ? 4 : 5, 10);
    }

    // Impede ultrapassar o topo da superfície da água
    if (this.player.sprite.y < 28 && !this.isInitialEntryFall) {
      this.player.sprite.y = 28;
      if (this.player.body.velocity.y < 0) {
        this.player.body.setVelocityY(0);
      }
    }

    // Limites laterais (travados na arena durante o chefão)
    const minLeftX = this.arenaLocked ? BOSS_LACO_CONFIG.arenaLeftX + 10 : 12;
    const maxRightX = this.arenaLocked ? BOSS_LACO_CONFIG.arenaRightX - 10 : WORLD_WIDTH - 12;
    if (this.player.sprite.x < minLeftX) {
      this.player.sprite.x = minLeftX;
      this.waterState.velocityX = Math.max(0, this.waterState.velocityX);
    } else if (this.player.sprite.x > maxRightX) {
      this.player.sprite.x = maxRightX;
      this.waterState.velocityX = Math.min(0, this.waterState.velocityX);
    }

    // Animação: ciclo de nado quando na água (fora do chão) e caminhada cadenciada no fundo
    if (!onGround) {
      this.player.playSwimAnim();
      this.player.sprite.anims.timeScale = this.player.body.velocity.y < 0 ? 1.1 : 0.78;
    } else if (Math.abs(nextVx) < 4 && moveDir === 0) {
      this.player.playBaseAnim('professor-idle');
      this.player.sprite.anims.timeScale = UNDERWATER_PHYSICS.animTimeScale;
    } else {
      this.player.playBaseAnim(input.run ? 'professor-run' : 'professor-walk');
      this.player.sprite.anims.timeScale = UNDERWATER_PHYSICS.animTimeScale;
    }

    // Bolhas periódicas enquanto nada/cai ou caminha na água
    this.bubbleSpawnTimer += dt;
    const bubbleInterval = !onGround ? 0.18 : Math.abs(nextVx) > 10 ? 0.32 : 0.75;
    if (this.bubbleSpawnTimer >= bubbleInterval) {
      this.bubbleSpawnTimer = 0;
      this.spawnPlayerBubbles(1, 6);
    }
  }

  updateAbyssStreams(dt) {
    const comfortMode = Boolean(this.prefs?.confortoVisual);
    for (const s of this.abyssCurrentStreams) {
      if (comfortMode) {
        s.sprite.setAlpha(0.28);
        continue;
      }
      s.phase += dt * 4;
      s.sprite.y += s.speedY * dt;
      s.sprite.x = s.baseX + Math.sin(s.phase) * 1.2;
      if (s.sprite.y > s.abyssBottomY) {
        s.sprite.y = s.abyssTopY;
      }
      const progress = Math.max(
        0,
        Math.min(1, (s.sprite.y - s.abyssTopY) / (s.abyssBottomY - s.abyssTopY))
      );
      s.sprite.setAlpha(0.18 + Math.sin(progress * Math.PI) * 0.45);
    }
  }

  updateParallax() {
    const scrollX = this.cameras.main.scrollX;
    if (this.bgOcean) {
      this.bgOcean.tilePositionX = scrollX * 0.06;
    }
    if (this.bgRuins) {
      this.bgRuins.tilePositionX = scrollX * 0.22;
    }
    if (this.bgCorals) {
      this.bgCorals.tilePositionX = scrollX * 0.5;
    }
  }

  updateBubbles(dt) {
    for (const b of this.ambientBubbles) {
      b.phase += dt * 2.2;
      b.sprite.y -= b.speedY * dt;
      b.sprite.x = b.baseX + Math.sin(b.phase) * 2.5;
      if (b.sprite.y < -4) {
        b.sprite.y = FLOOR_TOP_Y - 4;
      }
    }

    for (let i = this.playerBubbles.length - 1; i >= 0; i -= 1) {
      const b = this.playerBubbles[i];
      b.age += dt;
      if (b.age >= b.life) {
        b.sprite.destroy();
        this.playerBubbles.splice(i, 1);
        continue;
      }
      b.sprite.x += b.vx * dt;
      b.sprite.y += b.vy * dt;
      b.sprite.setAlpha(Math.max(0, 0.75 * (1 - b.age / b.life)));
    }
  }

  cleanup() {
    this.clearVictoryRays({ immediate: true });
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
    if (this.healthHud) {
      this.healthHud.destroy();
      this.healthHud = null;
    }
    if (getSoundEngine().currentTrackId === 'chorus-fim-fase') {
      getSoundEngine().stopMusic({ fadeOutMs: 250 });
    }
    if (this.audio) {
      this.audio.destroy();
      this.audio = null;
    }
    for (const b of this.playerBubbles) {
      b.sprite.destroy();
    }
    this.playerBubbles = [];
    for (const b of this.ambientBubbles) {
      b.sprite.destroy();
    }
    this.ambientBubbles = [];
    for (const actor of this.enemyActors) {
      actor.sprite.destroy();
      actor.alert.destroy();
    }
    this.enemyActors = [];
    for (const b of this.enemyBubbles) {
      b.sprite.destroy();
    }
    this.enemyBubbles = [];
    for (const item of this.droppedItems) {
      item.sprite.destroy();
    }
    this.droppedItems = [];
    for (const d of this.blockDebris) {
      d.sprite.destroy();
    }
    this.blockDebris = [];
    for (const proj of this.keyProjectiles) {
      proj.sprite.destroy();
    }
    this.keyProjectiles = [];
    for (const s of this.abyssCurrentStreams) {
      s.sprite.destroy();
    }
    this.abyssCurrentStreams = [];
  }
}
