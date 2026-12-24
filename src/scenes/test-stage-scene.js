import Phaser from 'phaser';
import { RetroAudio } from '../audio/retro-audio.js';
import { InputManager } from '../input/input-manager.js';
import {
  diffLoadedChunks,
  getActiveChunkRange,
  getChunkIndexForX
} from '../logic/chunk-manager.js';
import {
  BLOCK_TYPES,
  createBlockState,
  resolveBlockHit,
  selectHitBlock
} from '../logic/blocks.js';
import {
  applySyntaxBossStomp,
  BOSS_STATES,
  computeBossArenaBounds,
  createSyntaxBossState,
  isSyntaxBossVulnerable,
  stepBossChase,
  stepSyntaxBoss
} from '../logic/boss.js';
import {
  createCombatState,
  isStompCollision,
  resetCombo,
  resolvePitFall,
  resolvePlayerHit,
  resolveStompOnEnemy,
  stepInvincibility,
  STOMP_BOUNCE_VELOCITY
} from '../logic/combat.js';
import { stepEnemyAi } from '../logic/enemy-ai.js';
import { createIdleState, stepIdleState } from '../logic/idle-actions.js';
import {
  hasSampleActivity
} from '../logic/input-state.js';
import {
  collectItem,
  createEnemyState,
  createItemState,
  KEY_PROJECTILE_SPEED,
  resolveKeyProjectileHit,
  stepItemTimers,
  tryFireKey
} from '../logic/items.js';
import { parseTestMap } from '../logic/map-parser.js';
import {
  computeParallaxOffset,
  getSceneryGroundOffset,
  PARALLAX_LAYERS
} from '../logic/parallax.js';
import {
  addPauseReason,
  canResumeFromButton,
  createPauseState,
  getPrimaryPauseReason,
  isPaused,
  removePauseReason,
  resumeFromUser,
  stepStageTimer,
  toggleManualPause
} from '../logic/pause-state.js';
import { CHARACTER_GROUND_SINK_PX, FIXED_STEP_S } from '../logic/physics.js';
import { computePopupWaveY } from '../logic/popup-enemy.js';
import {
  activateCheckpoint,
  calculateStageScore,
  collectCodeLines,
  createStageFlowState,
  getActiveRespawnPosition,
  recordBlockBroken,
  recordBossDefeated,
  recordDefeatedEnemy,
  recordPendriveCollected,
  respawnAtCheckpoint,
  stepCountdown
} from '../logic/stage-flow.js';
import {
  commitStageCompletion,
  getStageProgress,
  loadSave,
  STORAGE_UNAVAILABLE_WARNING
} from '../logic/save-storage.js';
import { getPythonTipForStage } from '../logic/world-catalog.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import { ParticleRenderer } from '../objects/particle-renderer.js';
import { ensureAuxTextures } from '../objects/placeholder-textures.js';
import { Player } from '../objects/player.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import { showLoadError } from '../ui/error-overlay.js';
import { HealthHud } from '../ui/health-hud.js';
import { NoticeBanner } from '../ui/notice-banner.js';
import { OrientationWatcher } from '../ui/orientation-watcher.js';
import { PauseOverlay } from '../ui/pause-overlay.js';
import { StageSummaryOverlay } from '../ui/stage-summary-overlay.js';
import { StoryIntroOverlay } from '../ui/story-intro-overlay.js';
import { TestHud } from '../ui/test-hud.js';
import { WorldMapOverlay } from '../ui/world-map-overlay.js';

const ITEM_SPRITE_BY_CONTENT = Object.freeze({
  cafe: 'item-caneca',
  cracha: 'item-cracha',
  teclado: 'item-teclado',
  linha: 'item-codigo'
});

const ENEMY_SPEED_BY_TYPE = Object.freeze({
  comum: 36,
  elefante: 28,
  caranguejo: 32,
  'bug-mae': 26,
  'chefe-teste': 22
});

export class TestStageScene extends Phaser.Scene {
  constructor() {
    super('TestStageScene');
    this.points = 0;
    this.pendingHeadHits = new Set();
    this.parallaxSprites = [];
  }

  create() {
    const rawMap = this.cache.json.get('fase-teste-raw');
    let parsed;
    try {
      parsed = parseTestMap(rawMap);
    } catch (error) {
      showLoadError(error?.message || 'Não foi possível validar o mapa da fase de teste.');
      return;
    }

    ensureAuxTextures(this);

    this.parsedMap = parsed;
    this.points = 0;
    this.pendingHeadHits = new Set();
    this.cachedPendriveCount = 0;
    this.loadedChunks = new Set();
    this.chunkRegistry = new Map();
    this.nextDynamicEnemyId = 1000;
    this.runParticleCooldown = 0;
    this.parallaxElapsedS = 0;
    this.celebrating = false;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    const saveLoaded = loadSave(storage);
    this.saveState = saveLoaded.save;
    this.storageAvailable = saveLoaded.available;
    this.pendingPendriveSlots = new Set();
    this.cachedPendriveCount = getStageProgress(this.saveState, 'fase-teste').pendrives.length;

    this.combatState = createCombatState({ lives: this.saveState.lives });
    this.itemState = createItemState();
    this.pauseState = createPauseState();
    this.stageFlow = {
      ...createStageFlowState({
        x: parsed.start.x + 8,
        y: parsed.start.y + 16
      }),
      lives: this.saveState.lives,
      codeLines: this.saveState.codeLines
    };
    this.hasBossInStage =
      Array.isArray(parsed.enemies) &&
      parsed.enemies.some((enemy) => enemy.type === 'chefe-teste');
    this.bossEntity = null;
    this.bossArenaBounds = null;
    this.bossArenaActive = false;
    this.bossLockVisuals = null;
    this.idleState = createIdleState();
    this.isDying = false;
    this.stageCompleted = false;
    this.wasPhysicsPaused = false;

    this.physics.world.setBounds(0, 0, parsed.widthPx, parsed.heightPx + 64);
    this.cameras.main.setBounds(0, 0, parsed.widthPx, parsed.heightPx);

    this.createParallax();
    this.terrainLayer = this.createTerrain();
    this.createScenery(parsed.scenery);
    this.platformsGroup = this.createPlatforms(parsed.platforms);
    this.blocksGroup = this.createBlocks(parsed.blocks);
    this.collectiblesGroup = this.physics.add.group({ allowGravity: false });
    this.droppedItemsGroup = this.physics.add.group();
    this.enemiesGroup = this.physics.add.group();
    this.projectilesGroup = this.physics.add.group({ allowGravity: false });

    this.createEnemies(parsed.enemies);
    this.createStageMarkers(parsed);
    this.syncChunksAroundX(parsed.start.x + 8);
    this.particles = new ParticleRenderer(this);

    this.player = new Player(this, parsed.start.x + 8, parsed.start.y + 16);
    this.inputManager = new InputManager(this, {
      touchLayout: {
        tamanho: this.prefs.toqueTamanho,
        posicao: this.prefs.toquePosicao
      },
      onGamepadDisconnect: () => this.applyPauseReason('gamepad-disconnect'),
      onGamepadWarningChange: (warning) => {
        if (this.noticeBanner) {
          this.noticeBanner.show(warning);
        }
      },
      onTouchPause: () => this.handlePauseToggle()
    });
    this.hud = new TestHud({
      onToggleComfort: () => this.toggleVisualComfort(),
      onTogglePause: () => this.handlePauseToggle(),
      onOpenMap: () => this.openWorldMap()
    });
    this.healthHud = new HealthHud(this);
    this.noticeBanner = new NoticeBanner();
    if (!this.storageAvailable) {
      this.noticeBanner.show(STORAGE_UNAVAILABLE_WARNING);
    }
    this.retroAudio = new RetroAudio({
      musicVolume: this.prefs.volumeMusica,
      sfxVolume: this.prefs.volumeEfeitos
    });
    this.creditsOverlay = new CreditsOverlay({
      onClose: () => this.syncPauseUi()
    });
    this.pauseOverlay = new PauseOverlay({
      onResume: () => this.handleResume(),
      onRestart: () => this.restartStage(),
      onToggleComfort: () => this.toggleVisualComfort(),
      onChangeTouchLayout: (partial) => this.updateTouchLayout(partial),
      onChangeVolumes: (partial) => this.updateAudioVolumes(partial),
      onOpenCredits: () => {
        if (this.pauseOverlay) {
          this.pauseOverlay.update({ visible: false });
        }
        if (this.creditsOverlay) {
          this.creditsOverlay.show();
        }
      }
    });
    this.summaryOverlay = new StageSummaryOverlay({
      onPlayAgain: () => this.restartStage(),
      onOpenMap: () => this.openWorldMap()
    });
    this.storyIntroOverlay = new StoryIntroOverlay({
      onStart: () => {
        if (this.storyIntroOverlay) {
          this.storyIntroOverlay.hide();
        }
      }
    });
    this.worldMapOverlay = new WorldMapOverlay({
      onSelectStage: () => this.restartStage(),
      onClose: () => this.closeWorldMap()
    });
    this.orientationWatcher = new OrientationWatcher((isPortrait) => {
      if (isPortrait) {
        this.applyPauseReason('portrait');
      } else {
        this.clearPauseReason('portrait');
      }
    });

    this.onVisibilityChange = () => {
      if (document.hidden) {
        this.applyPauseReason('blur');
      }
    };
    this.onWindowBlur = () => this.applyPauseReason('blur');
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', this.onWindowBlur);
    }

    this.syncPauseUi();

    this.physics.add.collider(this.player.sprite, this.terrainLayer);
    this.physics.add.collider(this.player.sprite, this.platformsGroup);
    this.physics.add.collider(
      this.player.sprite,
      this.blocksGroup,
      this.handleBlockCollision,
      null,
      this
    );
    this.physics.add.collider(this.enemiesGroup, this.terrainLayer);
    this.physics.add.collider(this.enemiesGroup, this.platformsGroup);
    this.physics.add.collider(
      this.enemiesGroup,
      this.blocksGroup,
      this.handleEnemyBlockCollision,
      null,
      this
    );
    this.physics.add.collider(this.droppedItemsGroup, this.terrainLayer);
    this.physics.add.collider(this.droppedItemsGroup, this.platformsGroup);

    this.physics.add.collider(
      this.projectilesGroup,
      this.terrainLayer,
      this.handleProjectileWallHit,
      null,
      this
    );
    this.physics.add.collider(
      this.projectilesGroup,
      this.blocksGroup,
      this.handleProjectileWallHit,
      null,
      this
    );

    this.physics.add.overlap(
      this.player.sprite,
      this.collectiblesGroup,
      this.handleCollectible,
      null,
      this
    );
    this.physics.add.overlap(
      this.player.sprite,
      this.droppedItemsGroup,
      this.handleCollectible,
      null,
      this
    );
    this.physics.add.overlap(
      this.player.sprite,
      this.enemiesGroup,
      this.handleEnemyOverlap,
      null,
      this
    );
    this.physics.add.overlap(
      this.projectilesGroup,
      this.enemiesGroup,
      this.handleProjectileEnemyHit,
      null,
      this
    );

    this.cameras.main.startFollow(this.player.sprite, true, 0.16, 0.16);
    this.cameras.main.setDeadzone(24, 16);

    this.onWorldStep = (delta) => {
      const dt = Math.min(0.05, typeof delta === 'number' && delta > 0 ? delta : FIXED_STEP_S);
      if (this.stageCompleted || this.isDying) {
        return;
      }

      const input = this.inputManager.sample();
      if (input.pauseJustPressed) {
        this.handlePauseToggle();
      }
      if (isPaused(this.pauseState)) {
        return;
      }

      const idleRes = stepIdleState(this.idleState, {
        dt,
        hasInput: hasSampleActivity(input),
        onGround: Boolean(this.player.body.blocked.down || this.player.body.touching.down),
        canTrigger: this.player.actionState.action === 'normal'
      });
      this.idleState = idleRes.state;
      if (idleRes.cancelled) {
        this.player.cancelIdleAction();
      } else if (idleRes.startedAction) {
        this.player.startIdleAction(idleRes.startedAction);
      }

      this.resolvePendingHeadHits();

      if (input.toggleComfortJustPressed) {
        this.toggleVisualComfort();
      }

      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const footY = this.player.body.bottom + 3;
      const aheadX = this.player.sprite.x + moveDir * 7;
      const hasFloorAhead =
        moveDir === 0 ? true : this.hasSolidFloorAt(aheadX, footY);
      const hasBlockSoonAhead =
        moveDir === 0 ||
        hasFloorAhead ||
        this.hasSolidFloorAt(aheadX + moveDir * 10, footY) ||
        this.hasSolidFloorAt(aheadX + moveDir * 18, footY);
      let hasSafeLandingBelow = moveDir === 0;
      if (!hasSafeLandingBelow) {
        const dropOffsets = [16, 24, 32, 40, 48, 56];
        for (const dy of dropOffsets) {
          if (
            this.hasSolidFloorAt(aheadX, footY + dy) ||
            this.hasSolidFloorAt(aheadX + moveDir * 8, footY + dy)
          ) {
            hasSafeLandingBelow = true;
            break;
          }
        }
      }
      const floorProbe = {
        hasFloorUnder: this.hasSolidFloorAt(this.player.sprite.x, footY),
        hasFloorAhead,
        isDangerousDrop: !hasBlockSoonAhead && !hasSafeLandingBelow
      };

      const stepInfo = this.player.step(input, dt, floorProbe);

      if (stepInfo.landedThisStep) {
        this.combatState = resetCombo(this.combatState);
        this.particles.emit(
          'land',
          { x: this.player.sprite.x, y: this.player.sprite.y - 1 },
          { visualComfort: this.prefs.confortoVisual }
        );
      }

      this.runParticleCooldown = Math.max(0, this.runParticleCooldown - dt);
      if (stepInfo.isRunningOnGround && this.runParticleCooldown <= 0) {
        this.runParticleCooldown = 0.12;
        this.particles.emit(
          'run',
          { x: this.player.sprite.x, y: this.player.sprite.y - 2 },
          { visualComfort: this.prefs.confortoVisual }
        );
      }

      this.itemState = stepItemTimers(this.itemState, dt);
      if (input.fireJustPressed) {
        this.tryShootKey();
      }

      const invStep = stepInvincibility(this.combatState, dt);
      this.combatState = invStep.combatState;
      this.player.setInvincibilityVisual(invStep);
      this.player.setBadgeVisual(this.itemState.hasBadge, {
        visualComfort: this.prefs.confortoVisual,
        dt
      });

      this.pauseState = stepStageTimer(this.pauseState, dt);
      const countdown = stepCountdown(this.stageFlow, dt);
      this.stageFlow = countdown.state;
      if (countdown.timeExpired) {
        this.handleTimeExpired();
        return;
      }
      this.parallaxElapsedS += dt;
      this.stepEnemies(dt);
      this.enforceBossArenaLock();
      this.stepProjectiles();
      this.particles.step(dt);
      this.checkBoundsAndEnd();

      this.hud.update({
        lives: this.combatState.lives,
        codeLines: this.stageFlow.codeLines,
        pendrivesCount: this.cachedPendriveCount,
        points: this.points,
        remainingSeconds: this.stageFlow.remainingSeconds,
        comboCount: this.combatState.comboCount,
        coffeeActive: this.player.coffeeActive,
        coffeeTimer: this.player.coffeeTimer,
        hasBadge: this.itemState.hasBadge,
        keyboardAmmo: this.itemState.keyboardAmmo,
        visualComfort: this.prefs.confortoVisual
      });
      if (this.healthHud) {
        this.healthHud.update({
          hp: this.combatState.hp,
          maxHp: this.combatState.maxHp,
          lives: this.combatState.lives,
          codeLines: this.stageFlow.codeLines
        });
      }
    };

    this.physics.world.on('worldstep', this.onWorldStep);
    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);
  }

  update() {
    // Esc durante a pausa precisa ser lido mesmo com a física pausada
    if (this.inputManager && isPaused(this.pauseState)) {
      const pausedInput = this.inputManager.sample();
      if (pausedInput.pauseJustPressed) {
        this.handlePauseToggle();
      }
      return;
    }

    const scrollX = this.cameras.main.scrollX;
    this.syncChunksAroundX(scrollX + 160);
    for (const item of this.parallaxSprites) {
      const nextPos = computeParallaxOffset({
        scrollX,
        elapsedS: this.prefs?.confortoVisual ? 0 : this.parallaxElapsedS,
        factor: item.factor,
        driftSpeed: item.driftSpeed
      });
      if (item.lastPos === undefined || Math.abs(nextPos - item.lastPos) >= 0.25) {
        item.lastPos = nextPos;
        item.sprite.tilePositionX = nextPos;
      }
    }
  }

  handlePauseToggle() {
    if (this.stageCompleted) {
      return;
    }
    this.pauseState = toggleManualPause(this.pauseState);
    this.syncPauseUi();
  }

  applyPauseReason(reason) {
    // Não dispara pausa automática se a fase já foi concluída
    if (this.stageCompleted) {
      return;
    }
    this.pauseState = addPauseReason(this.pauseState, reason);
    this.syncPauseUi();
  }

  clearPauseReason(reason) {
    this.pauseState = removePauseReason(this.pauseState, reason);
    this.syncPauseUi();
  }

  handleResume() {
    this.pauseState = resumeFromUser(this.pauseState);
    this.syncPauseUi();
  }

  syncPauseUi() {
    const paused = isPaused(this.pauseState);
    if (paused && !this.wasPhysicsPaused) {
      this.wasPhysicsPaused = true;
      if (this.inputManager) {
        this.inputManager.releaseAll();
      }
      this.physics.world.pause();
      if (this.tweens) {
        this.tweens.pauseAll();
      }
      if (this.anims) {
        this.anims.pauseAll();
      }
    } else if (!paused && this.wasPhysicsPaused) {
      this.wasPhysicsPaused = false;
      this.physics.world.resume();
      if (this.tweens) {
        this.tweens.resumeAll();
      }
      if (this.anims) {
        this.anims.resumeAll();
      }
    }

    if (this.sound) {
      this.sound.mute = Boolean(this.pauseState.mutedByFocus);
    }
    if (this.retroAudio) {
      this.retroAudio.setMuted(Boolean(this.pauseState.mutedByFocus));
    }

    if (this.pauseOverlay) {
      this.pauseOverlay.update({
        visible: paused,
        reason: getPrimaryPauseReason(this.pauseState) || 'manual',
        canResume: canResumeFromButton(this.pauseState),
        prefs: this.prefs
      });
    }
  }

  updateAudioVolumes(partial) {
    const result = savePrefs(
      typeof window !== 'undefined' ? window.localStorage : null,
      partial
    );
    this.prefs = result.prefs;
    if (this.retroAudio) {
      this.retroAudio.setVolumes({
        musicVolume: this.prefs.volumeMusica,
        sfxVolume: this.prefs.volumeEfeitos
      });
    }
    this.syncPauseUi();
  }

  updateTouchLayout(partial) {
    const result = savePrefs(
      typeof window !== 'undefined' ? window.localStorage : null,
      partial
    );
    this.prefs = result.prefs;
    if (this.inputManager) {
      this.inputManager.applyTouchLayout({
        tamanho: this.prefs.toqueTamanho,
        posicao: this.prefs.toquePosicao
      });
    }
    this.syncPauseUi();
  }

  toggleVisualComfort() {
    const nextValue = !this.prefs.confortoVisual;
    const result = savePrefs(
      typeof window !== 'undefined' ? window.localStorage : null,
      { confortoVisual: nextValue }
    );
    this.prefs = result.prefs;
    if (this.prefs.confortoVisual && this.particles) {
      this.particles.clearAll();
    }
    if (this.pauseOverlay && isPaused(this.pauseState)) {
      this.syncPauseUi();
    }
  }

  createParallax() {
    this.parallaxSprites = PARALLAX_LAYERS.map(({ key, factor, driftSpeed, depth }) => {
      const sprite = this.add
        .tileSprite(0, 0, 320, 180, key)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depth);
      return { sprite, factor, driftSpeed };
    });
  }

  createTerrain() {
    const map = this.make.tilemap({ key: 'fase-teste' });
    const tileset = map.addTilesetImage('tileset-chao', 'tileset-chao');
    const layer = map.createLayer('terreno', tileset, 0, 0);
    layer.setDepth(6);
    layer.setCollisionByExclusion([-1, 0]);
    return layer;
  }

  registerChunkEntity(sprite, worldX) {
    if (!sprite) {
      return;
    }
    const idx = getChunkIndexForX(worldX);
    if (!this.chunkRegistry.has(idx)) {
      this.chunkRegistry.set(idx, []);
    }
    this.chunkRegistry.get(idx).push(sprite);
    sprite.setData('chunkIndex', idx);
    const active = this.loadedChunks.has(idx);
    sprite.setVisible(active);
    if (sprite.body) {
      sprite.body.enable = active;
    }
  }

  setChunkVisible(chunkIndex, visible) {
    const entries = this.chunkRegistry.get(chunkIndex);
    if (!entries) {
      return;
    }
    for (const sprite of entries) {
      if (!sprite || !sprite.active) {
        continue;
      }
      sprite.setVisible(visible);
      if (sprite.body) {
        sprite.body.enable = visible;
      }
    }
  }

  syncChunksAroundX(focusX) {
    if (!this.parsedMap) {
      return;
    }
    const range = getActiveChunkRange(focusX, this.parsedMap.widthPx);
    const { toLoad, toUnload } = diffLoadedChunks(this.loadedChunks, range);

    for (const idx of toLoad) {
      this.loadedChunks.add(idx);
      this.setChunkVisible(idx, true);
    }
    for (const idx of toUnload) {
      this.loadedChunks.delete(idx);
      this.setChunkVisible(idx, false);
    }
  }

  createScenery(sceneryList) {
    for (const item of sceneryList) {
      if (!this.textures.exists(item.sprite)) {
        continue;
      }
      const groundOffset = getSceneryGroundOffset(item.sprite);
      const img = this.add
        .image(item.x + 8, item.y + groundOffset, item.sprite)
        .setOrigin(0.5, 1)
        .setDepth(2);
      this.registerChunkEntity(img, item.x);
    }
  }

  createPlatforms(platformList) {
    const group = this.physics.add.staticGroup();
    for (const item of platformList) {
      const key = this.textures.exists(item.sprite)
        ? item.sprite
        : 'plataforma-grande';
      const sprite = group.create(item.x + item.width / 2, item.y + item.height / 2, key);
      sprite.setDisplaySize(item.width, item.height);
      sprite.setDepth(7);
      sprite.refreshBody();
      this.registerChunkEntity(sprite, item.x);
    }
    return group;
  }

  createBlocks(blockList) {
    const group = this.physics.add.staticGroup();
    for (const item of blockList) {
      const key = item.type === 'prompt' ? 'bloco-entrada' : 'bloco-comum';
      const centerX = item.x + item.width / 2;
      const centerY = item.y + item.height / 2;
      const sprite = group.create(centerX, centerY, key);
      sprite.setDepth(10);
      sprite.refreshBody();
      // Blocos são maciços desde o pixel 0: sobe apenas o topo da colisão para compensar o afundamento na grama
      sprite.body.setSize(item.width, item.height + CHARACTER_GROUND_SINK_PX, false);
      sprite.body.setOffset(0, -CHARACTER_GROUND_SINK_PX);

      sprite.setData(
        'blockState',
        createBlockState({
          id: item.id,
          type: item.type === 'prompt' ? BLOCK_TYPES.PROMPT : BLOCK_TYPES.COMMON,
          centerX,
          centerY,
          content: item.content
        })
      );
      this.registerChunkEntity(sprite, centerX);
    }
    return group;
  }

  createEnemies(enemyList) {
    for (const enemy of enemyList) {
      this.spawnEnemy(enemy);
    }
  }

  spawnEnemy({ id, type = 'comum', x, y, patrolRange = 48, sprite = null, scale = 1 }) {
    const isSyntaxBoss = type === 'chefe-teste';
    const textureKey = isSyntaxBoss
      ? 'mundo-1-chefe-erro-sintaxe'
      : sprite && this.textures.exists(sprite)
        ? sprite
        : 'personagem-bug-software';

    const entity = this.enemiesGroup.create(x + 8, y, textureKey);
    entity.setOrigin(0.5, 1);
    entity.setDepth(16);

    const finalScale = type === 'bug-mae' ? 1.2 : scale;
    if (finalScale !== 1) {
      entity.setScale(finalScale);
    }
    if (type === 'bug-mae') {
      entity.setTint(0xffb3c6);
    }

    if (isSyntaxBoss) {
      entity.body.setSize(34, 38);
      entity.body.setOffset(7, 10 - CHARACTER_GROUND_SINK_PX);
    } else {
      entity.body.setSize(16, 14);
      entity.body.setOffset(8, 18 - CHARACTER_GROUND_SINK_PX);
    }

    const enemyState = createEnemyState({
      id,
      type,
      clawsRaised: false,
      vulnerable: !isSyntaxBoss
    });

    entity.setData('enemyState', enemyState);
    if (isSyntaxBoss) {
      entity.setData('bossState', createSyntaxBossState());
      this.bossEntity = entity;
      this.bossArenaBounds = computeBossArenaBounds(x + 8, {
        hasSolidFloorAt: (probeX) => this.hasSolidFloorAt(probeX, y + 6),
        worldWidth: this.parsedMap?.widthPx ?? null
      });
      this.bossArenaActive = false;
      this.clearBossLockVisuals();
    }
    entity.setData('textureKey', textureKey);
    entity.setData('originX', x + 8);
    entity.setData('originY', y);
    entity.setData('patrolRange', patrolRange);
    entity.setData('dir', -1);
    entity.setData('chasing', false);
    entity.setData('speed', ENEMY_SPEED_BY_TYPE[type] || 34);
    entity.setData('guardTimer', 0);

    const initialAnim = isSyntaxBoss
      ? 'chefe-erro-sintaxe-fechado'
      : `${textureKey}-walk`;
    if (this.anims.exists(initialAnim)) {
      entity.play(initialAnim);
    }

    this.registerChunkEntity(entity, x + 8);
    return entity;
  }

  stepEnemies(dt) {
    const camCenterX = this.cameras.main.scrollX + this.cameras.main.width / 2;
    const children = this.enemiesGroup.getChildren();
    for (const entity of children) {
      if (!entity.active) {
        continue;
      }
      const enemyState = entity.getData('enemyState');
      if (!enemyState || enemyState.defeated) {
        continue;
      }

      if (entity.y > this.parsedMap.heightPx + 32) {
        const alertIcon = entity.getData('chaseAlert');
        if (alertIcon) {
          alertIcon.destroy();
        }
        entity.destroy();
        continue;
      }

      // Desliga a física de inimigos muito longe da câmera para poupar CPU/colisão
      const isFar = Math.abs(entity.x - camCenterX) > 360;
      if (isFar) {
        if (entity.body.enable) {
          entity.body.setVelocityX(0);
          entity.body.enable = false;
        }
        continue;
      }
      if (!entity.body.enable) {
        entity.body.enable = true;
      }

      const textureKey = entity.getData('textureKey');
      let dir = entity.getData('dir');
      const originX = entity.getData('originX');
      const patrolRange = entity.getData('patrolRange');
      const speed = entity.getData('speed');

      if (enemyState.type === 'chefe-teste') {
        const prevBoss = entity.getData('bossState');
        const nextBoss = stepSyntaxBoss(prevBoss, dt);
        entity.setData('bossState', nextBoss);
        entity.setData('enemyState', {
          ...enemyState,
          hp: nextBoss.hp,
          vulnerable: isSyntaxBossVulnerable(nextBoss),
          defeated: nextBoss.defeated
        });

        const bossAnim = `chefe-erro-sintaxe-${nextBoss.phase}`;
        if (entity.anims.currentAnim?.key !== bossAnim && this.anims.exists(bossAnim)) {
          entity.play(bossAnim, true);
        }

        // Só persegue quando fechado; abrindo, aberto ou atingido fica firme na arena
        if (nextBoss.phase !== BOSS_STATES.CLOSED) {
          entity.setData('chasing', false);
          entity.body.setVelocityX(0);
          continue;
        }

        const bossAi = stepBossChase({
          bossX: entity.x,
          originX,
          playerX: this.player?.sprite?.x ?? entity.x,
          phase: nextBoss.phase,
          dir,
          baseSpeed: speed
        });
        entity.setData('chasing', bossAi.chasing);
        entity.setData('dir', bossAi.dir);
        entity.body.setVelocityX(bossAi.velocityX);
        if (entity.anims) {
          entity.anims.timeScale = bossAi.chasing ? 1.5 : 1;
        }
        continue;
      }

      if (enemyState.type === 'caranguejo') {
        const nextGuardTimer = entity.getData('guardTimer') + dt;
        if (nextGuardTimer >= 2.2) {
          const nextRaised = !enemyState.clawsRaised;
          entity.setData('enemyState', { ...enemyState, clawsRaised: nextRaised });
          entity.setData('guardTimer', 0);
          const animKey = nextRaised
            ? 'personagem-carangueijo-rust-guard'
            : 'personagem-carangueijo-rust-walk';
          if (this.anims.exists(animKey)) {
            entity.play(animKey, true);
          }
        } else {
          entity.setData('guardTimer', nextGuardTimer);
        }

        if (entity.getData('enemyState').clawsRaised) {
          entity.body.setVelocityX(0);
          continue;
        }
      }

      if (enemyState.type === 'popup') {
        const baseY = entity.getData('originY') ?? entity.y;
        const nextY = computePopupWaveY({
          baseY,
          elapsedS: this.parallaxElapsedS + (enemyState.id || 0) * 0.35
        });
        entity.body.setAllowGravity(false);
        entity.setY(nextY);
      }

      const prevChasing = Boolean(entity.getData('chasing'));
      const playerX = this.player?.sprite?.x ?? entity.x;
      const playerY = this.player?.sprite?.y ?? entity.y;
      const ai = stepEnemyAi({
        enemyType: enemyState.type,
        enemyX: entity.x,
        enemyY: entity.y,
        originX,
        patrolRange,
        baseSpeed: speed,
        dir,
        chasing: prevChasing,
        blockedLeft: Boolean(entity.body.blocked.left),
        blockedRight: Boolean(entity.body.blocked.right),
        playerX,
        playerY
      });

      if (ai.chasing !== prevChasing) {
        entity.setData('chasing', ai.chasing);
        if (entity.anims) {
          entity.anims.timeScale = ai.chasing ? 1.65 : 1;
        }
        let alertIcon = entity.getData('chaseAlert');
        if (ai.chasing) {
          if (!alertIcon) {
            alertIcon = this.add
              .text(entity.x, entity.y - 24, '!', {
                fontFamily: '"Press Start 2P", monospace',
                fontSize: '6px',
                color: '#f6d06b',
                stroke: '#181b27',
                strokeThickness: 2
              })
              .setOrigin(0.5, 1)
              .setDepth(17);
            entity.setData('chaseAlert', alertIcon);
          }
          alertIcon.setVisible(true);
        } else if (alertIcon) {
          alertIcon.setVisible(false);
        }
      }

      const activeAlert = entity.getData('chaseAlert');
      if (activeAlert && activeAlert.visible) {
        const bob = Math.sin(this.parallaxElapsedS * 10) * 1;
        activeAlert.setPosition(entity.x, entity.y - 22 + bob);
      }

      dir = ai.dir;
      entity.setData('dir', dir);
      entity.body.setVelocityX(ai.velocityX);
      if (textureKey !== 'mundo-1-chefe-erro-sintaxe') {
        entity.setFlipX(dir < 0);
      }
    }
  }

  tryShootKey() {
    const activeCount = this.projectilesGroup.countActive(true);
    const result = tryFireKey(this.itemState, activeCount);
    this.itemState = result.itemState;

    if (!result.fired) {
      return;
    }

    const dir = this.player.facingRight ? 1 : -1;
    const startX = this.player.sprite.x + dir * 10;
    const startY = this.player.sprite.y - 10;

    const proj = this.projectilesGroup.create(startX, startY, 'item-tecla-teclado', 0);
    proj.setDepth(22);
    proj.body.setSize(10, 10);
    proj.body.setOffset(3, 3);
    proj.body.setVelocityX(dir * KEY_PROJECTILE_SPEED);
    proj.setData('startX', startX);
    proj.setData('ricocheted', false);

    if (this.anims.exists('item-tecla-teclado-spin')) {
      proj.play('item-tecla-teclado-spin');
    }
  }

  stepProjectiles() {
    const children = this.projectilesGroup.getChildren();
    for (const proj of children) {
      if (!proj.active) {
        continue;
      }
      const startX = proj.getData('startX');
      if (Math.abs(proj.x - startX) > 260) {
        proj.destroy();
      }
    }
  }

  handleProjectileWallHit(proj) {
    if (proj && proj.active) {
      proj.destroy();
    }
  }

  handleProjectileEnemyHit(proj, enemySprite) {
    if (!proj.active || !enemySprite.active || proj.getData('ricocheted')) {
      return;
    }

    const enemyState = enemySprite.getData('enemyState');
    const result = resolveKeyProjectileHit(enemyState);

    if (result.ricochet) {
      proj.setData('ricocheted', true);
      proj.body.setAllowGravity(true);
      proj.body.setVelocity(proj.body.velocity.x > 0 ? -90 : 90, -140);
      this.tweens.add({
        targets: proj,
        alpha: 0,
        duration: 280,
        onComplete: () => proj.destroy()
      });
      return;
    }

    proj.destroy();
    if (!result.hit) {
      return;
    }

    enemySprite.setData('enemyState', result.enemyState);

    if (result.defeated) {
      const tracked = recordDefeatedEnemy(this.stageFlow, enemyState.id, result.points);
      this.stageFlow = tracked.state;
      this.points += tracked.pointsAdded;
      this.onEnemyDefeated(enemySprite, result.spawnSmallBugs);
    } else {
      this.flashEnemyHit(enemySprite);
    }
  }

  handleEnemyOverlap(_playerSprite, enemySprite) {
    if (!enemySprite.active) {
      return;
    }
    const enemyState = enemySprite.getData('enemyState');
    if (!enemyState || enemyState.defeated) {
      return;
    }

    const stomp = isStompCollision({
      playerBottom: this.player.body.bottom,
      playerVelocityY: this.player.body.velocity.y,
      enemyTop: enemySprite.body.top,
      enemyHeight: enemySprite.body.height
    });

    if (stomp) {
      if (enemyState.type === 'chefe-teste') {
        const bossState = enemySprite.getData('bossState');
        const bossRes = applySyntaxBossStomp(bossState);
        if (bossRes.outcome === 'damage-player') {
          this.applyPlayerDamage(enemySprite);
          return;
        }
        if (bossRes.outcome === 'none') {
          return;
        }

        enemySprite.setData('bossState', bossRes.bossState);
        enemySprite.setData('enemyState', {
          ...enemyState,
          hp: bossRes.bossState.hp,
          vulnerable: isSyntaxBossVulnerable(bossRes.bossState),
          defeated: bossRes.bossState.defeated
        });
        this.player.applyBounce(STOMP_BOUNCE_VELOCITY);

        if (bossRes.outcome === 'hit') {
          if (this.anims.exists('chefe-erro-sintaxe-atingido')) {
            enemySprite.play('chefe-erro-sintaxe-atingido', true);
          }
          this.particles.emit(
            'enemy-defeat',
            { x: enemySprite.x, y: enemySprite.y - 24 },
            { visualComfort: this.prefs.confortoVisual }
          );
          return;
        }

        if (bossRes.outcome === 'defeated') {
          this.bossArenaActive = false;
          this.bossArenaBounds = null;
          this.bossEntity = null;
          this.clearBossLockVisuals();
          const bossTracked = recordBossDefeated(this.stageFlow);
          this.stageFlow = bossTracked.state;
          this.points += bossTracked.pointsAdded;
          const bx = enemySprite.x;
          const by = enemySprite.y - 16;
          this.onEnemyDefeated(enemySprite, 0);
          if (bossRes.spawnStar) {
            this.spawnVictoryStar(bx, by);
          }
          return;
        }
      }

      const result = resolveStompOnEnemy(this.combatState, enemyState);
      if (result.outcome === 'damage-player') {
        this.applyPlayerDamage(enemySprite);
        return;
      }
      if (result.outcome === 'none') {
        return;
      }

      this.combatState = result.combatState;
      enemySprite.setData('enemyState', result.enemyState);
      this.player.applyBounce(result.bounceVelocity);

      if (result.outcome === 'defeated') {
        const tracked = recordDefeatedEnemy(this.stageFlow, enemyState.id, result.points);
        this.stageFlow = tracked.state;
        this.points += tracked.pointsAdded;
        this.onEnemyDefeated(enemySprite, result.spawnSmallBugs);
      } else {
        this.flashEnemyHit(enemySprite);
      }
      return;
    }

    this.applyPlayerDamage(enemySprite);
  }

  flashEnemyHit(enemySprite) {
    enemySprite.setTint(0xffffff);
    this.time.delayedCall(110, () => {
      if (enemySprite.active) {
        enemySprite.clearTint();
      }
    });
  }

  onEnemyDefeated(enemySprite, spawnSmallBugs) {
    const x = enemySprite.x;
    const y = enemySprite.y - 8;

    this.particles.emit(
      'enemy-defeat',
      { x, y },
      { visualComfort: this.prefs.confortoVisual }
    );

    const alertIcon = enemySprite.getData('chaseAlert');
    if (alertIcon) {
      alertIcon.destroy();
    }
    enemySprite.destroy();

    if (spawnSmallBugs > 0) {
      for (let i = 0; i < spawnSmallBugs; i += 1) {
        const offset = i === 0 ? -14 : 14;
        const smallBug = this.spawnEnemy({
          id: this.nextDynamicEnemyId,
          type: 'comum',
          x: x + offset,
          y: y + 8,
          patrolRange: 36,
          sprite: 'personagem-bug-software',
          scale: 0.85
        });
        smallBug.setData('dir', i === 0 ? -1 : 1);
        this.nextDynamicEnemyId += 1;
      }
    }
  }

  applyPlayerDamage(enemySprite = null) {
    const result = resolvePlayerHit(this.combatState, this.itemState);
    if (result.ignored) {
      return;
    }

    this.combatState = result.combatState;
    this.itemState = result.itemState;
    this.stageFlow = { ...this.stageFlow, lives: this.combatState.lives };

    if (result.stageReset) {
      this.triggerDeathAndRestart();
      return;
    }

    if (result.lifeLost) {
      this.triggerLifeLostAndRespawn();
      return;
    }

    this.player.triggerEnemyImpact(enemySprite ? enemySprite.x : this.player.sprite.x);
  }

  hasSolidFloorAt(worldX, worldY) {
    if (this.terrainLayer) {
      const tile = this.terrainLayer.getTileAtWorldXY(worldX, worldY);
      if (tile && tile.collides) {
        return true;
      }
    }

    const checkGroup = (group) => {
      if (!group) {
        return false;
      }
      const children = group.getChildren();
      for (const sprite of children) {
        if (!sprite.active || !sprite.body) {
          continue;
        }
        const b = sprite.body;
        if (worldX >= b.left && worldX <= b.right && worldY >= b.top && worldY <= b.bottom + 2) {
          return true;
        }
      }
      return false;
    };

    return checkGroup(this.platformsGroup) || checkGroup(this.blocksGroup);
  }

  handleBlockCollision(playerSprite, blockSprite) {
    const playerBody = playerSprite.body;
    const blockBody = blockSprite.body;
    const hitFromBelow =
      (playerBody.blocked.up || playerBody.touching.up) && blockBody.touching.down;

    if (!hitFromBelow) {
      return;
    }

    this.pendingHeadHits.add(blockSprite);
  }

  resolvePendingHeadHits() {
    if (this.pendingHeadHits.size === 0) {
      return;
    }

    const candidates = Array.from(this.pendingHeadHits)
      .filter((sprite) => sprite.active)
      .map((sprite) => ({
        sprite,
        state: sprite.getData('blockState')
      }))
      .filter((entry) => entry.state && !entry.state.broken);

    this.pendingHeadHits.clear();

    if (candidates.length === 0) {
      return;
    }

    const chosenState = selectHitBlock(
      this.player.headCenterX,
      candidates.map((entry) => entry.state)
    );

    const chosenEntry = candidates.find((entry) => entry.state.id === chosenState?.id);
    if (!chosenEntry) {
      return;
    }

    const result = resolveBlockHit(chosenEntry.state);
    chosenEntry.sprite.setData('blockState', result.block);

    if (result.action === 'break') {
      const broken = recordBlockBroken(this.stageFlow);
      this.stageFlow = broken.state;
      this.points += broken.pointsAdded;
      if (this.retroAudio) {
        this.retroAudio.playSfx('block');
      }
      this.particles.emit(
        'block-break',
        { x: chosenEntry.sprite.x, y: chosenEntry.sprite.y },
        { visualComfort: this.prefs.confortoVisual }
      );
      chosenEntry.sprite.destroy();
    } else if (result.action === 'spawn') {
      chosenEntry.sprite.setTexture('bloco-fixo');
      this.bumpBlock(chosenEntry.sprite);
      this.spawnBlockContent(chosenEntry.sprite, result.content);
    }
  }

  bumpBlock(blockSprite) {
    const originalY = blockSprite.y;
    this.tweens.add({
      targets: blockSprite,
      y: originalY - 3,
      duration: 60,
      yoyo: true,
      ease: 'Quad.easeOut'
    });
  }

  spawnBlockContent(blockSprite, content) {
    const x = blockSprite.x;
    const y = blockSprite.y - 18;
    const spriteKey = ITEM_SPRITE_BY_CONTENT[content] || 'item-codigo';
    const spinAnim = `${spriteKey}-spin`;

    if (content === 'cafe' || content === 'cracha' || content === 'teclado') {
      const item = this.collectiblesGroup.create(x, y, spriteKey, 0);
      item.setData('kind', content);
      item.setDepth(15);
      item.body.setSize(16, 16);
      item.body.setOffset(4, 4);

      if (this.anims.exists(spinAnim)) {
        item.play(spinAnim);
      }

      this.tweens.add({
        targets: item,
        y: y - 3,
        duration: 450,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
      return;
    }

    // Linha de código girando ao sair do bloco
    this.addCollectedCodeLines(1);
    if (this.retroAudio) {
      this.retroAudio.playSfx('collect');
    }
    this.particles.emit(
      'item-collect',
      { x, y },
      { visualComfort: this.prefs.confortoVisual }
    );
    const codeItem = this.add.sprite(x, y, spriteKey, 0).setScale(0.65).setDepth(15);
    if (this.anims.exists(spinAnim)) {
      codeItem.play(spinAnim);
    }
    this.tweens.add({
      targets: codeItem,
      y: y - 16,
      alpha: 0,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => codeItem.destroy()
    });
  }

  spawnVictoryStar(x, y) {
    const star = this.collectiblesGroup.create(x, y, 'item-estrela', 0);
    star.setData('kind', 'fim-fase');
    star.setDepth(18);
    star.body.setSize(18, 18);
    star.body.setOffset(3, 3);

    if (this.anims.exists('item-estrela-spin')) {
      star.play('item-estrela-spin');
    }

    this.tweens.add({
      targets: star,
      y: y - 10,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  triggerVictoryCelebration(x, y) {
    if (this.celebrating) {
      return;
    }
    this.celebrating = true;

    if (this.retroAudio) {
      this.retroAudio.playSfx('collect');
    }
    this.particles.emit(
      'item-collect',
      { x, y },
      { visualComfort: this.prefs.confortoVisual }
    );
    this.particles.emit(
      'enemy-defeat',
      { x: this.player.sprite.x, y: this.player.sprite.y - 16 },
      { visualComfort: this.prefs.confortoVisual }
    );

    // Comemoração oficial fazendo o cumprimento vulcano
    this.player.triggerCelebrate();

    const banner = this.add
      .text(160, 56, 'CHEFE DERROTADO!\n+2000 PTS', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '10px',
        color: '#f6b94e',
        stroke: '#181b27',
        strokeThickness: 4,
        align: 'center'
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50);

    this.time.delayedCall(2600, () => {
      banner.destroy();
      this.celebrating = false;
    });
  }

  createStageMarkers(parsed) {
    if (parsed.checkpoint) {
      const cp = this.collectiblesGroup.create(
        parsed.checkpoint.x + 8,
        parsed.checkpoint.y + 20,
        'item-bandeira-checkpoint',
        0
      );
      cp.setOrigin(0.2, 1);
      cp.setData('kind', 'ponto-retorno');
      cp.setDepth(5);
      cp.body.setSize(16, 46);
      cp.body.setOffset(2, 2);
      cp.setFrame(0);
    }

    if (Array.isArray(parsed.codeLines)) {
      for (const lineObj of parsed.codeLines) {
        const line = this.collectiblesGroup.create(
          lineObj.x + 8,
          lineObj.y,
          'item-codigo',
          0
        );
        line.setData('kind', 'linha-codigo');
        line.setScale(0.65);
        line.setDepth(14);
        line.body.setSize(16, 16);
        line.body.setOffset(4, 4);
        if (this.anims.exists('item-codigo-spin')) {
          line.play('item-codigo-spin');
        }
      }
    }

    if (Array.isArray(parsed.pendrives)) {
      const savedSlots = new Set(getStageProgress(this.saveState, 'fase-teste').pendrives);
      for (const pdObj of parsed.pendrives) {
        const pd = this.collectiblesGroup.create(
          pdObj.x + 8,
          pdObj.y,
          'item-pendrive',
          0
        );
        pd.setData('kind', 'pendrive-colecionavel');
        pd.setData('slot', pdObj.slot);
        pd.setTint(0xffe066);
        pd.setAlpha(savedSlots.has(pdObj.slot) ? 0.55 : 1);
        pd.setDepth(15);
        pd.body.setSize(18, 22);
        pd.body.setOffset(3, 1);
        if (this.anims.exists('item-pendrive-spin')) {
          pd.play('item-pendrive-spin');
        }
        this.tweens.add({
          targets: pd,
          y: pd.y - 4,
          duration: 500,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
      }
    }

    if (parsed.end && !this.hasBossInStage) {
      const star = this.collectiblesGroup.create(
        parsed.end.x + 8,
        parsed.end.y + 2,
        'item-estrela',
        0
      );
      star.setData('kind', 'fim-fase');
      star.setDepth(18);
      star.body.setSize(20, 20);
      star.body.setOffset(2, 2);
      if (this.anims.exists('item-estrela-spin')) {
        star.play('item-estrela-spin');
      }
      this.tweens.add({
        targets: star,
        y: star.y - 5,
        duration: 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }

  addCollectedCodeLines(count = 1) {
    const synced = { ...this.stageFlow, lives: this.combatState.lives };
    const res = collectCodeLines(synced, count);
    this.stageFlow = res.state;
    this.combatState = { ...this.combatState, lives: res.state.lives };
    this.points += res.pointsAdded;
    if (res.gainedLives > 0) {
      this.showFloatingBanner('+1 VIDA!');
    }
  }

  showFloatingBanner(text) {
    const banner = this.add
      .text(160, 44, text, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '9px',
        color: '#21c45d',
        stroke: '#181b27',
        strokeThickness: 4,
        align: 'center'
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50);

    this.tweens.add({
      targets: banner,
      y: 34,
      alpha: 0,
      duration: 1400,
      ease: 'Quad.easeOut',
      onComplete: () => banner.destroy()
    });
  }

  respawnMissingEnemies() {
    const aliveIds = new Set(
      this.enemiesGroup
        .getChildren()
        .filter((sprite) => sprite.active)
        .map((sprite) => sprite.getData('enemyState')?.id)
    );
    for (const enemy of this.parsedMap.enemies) {
      if (!aliveIds.has(enemy.id)) {
        this.spawnEnemy(enemy);
      }
    }
  }

  handleEnemyBlockCollision(enemySprite, blockSprite) {
    if (!enemySprite?.active || !blockSprite?.active) {
      return;
    }
    const enemyState = enemySprite.getData('enemyState');
    if (enemyState?.type !== 'chefe-teste' || !enemySprite.getData('chasing')) {
      return;
    }

    const blockState = blockSprite.getData('blockState');
    const bx = blockSprite.x;
    const by = blockSprite.y;

    if (this.retroAudio) {
      this.retroAudio.playSfx('block');
    }
    this.particles.emit(
      'block-break',
      { x: bx, y: by },
      { visualComfort: this.prefs.confortoVisual }
    );

    if (blockState?.content && !blockState.used) {
      this.spawnDroppedBlockItem(bx, by, blockState.content);
    }

    blockSprite.destroy();
  }

  spawnDroppedBlockItem(x, y, content) {
    const spriteKey = ITEM_SPRITE_BY_CONTENT[content] || 'item-codigo';
    const isCodeLine = content === 'linha';
    const item = this.droppedItemsGroup.create(x, y - 4, spriteKey, 0);
    item.setData('kind', isCodeLine ? 'linha-codigo' : content);
    item.setDepth(15);
    if (isCodeLine) {
      item.setScale(0.65);
    }
    item.body.setSize(14, 14);
    item.body.setOffset(5, 5);
    item.body.setBounce(0.2);
    item.body.setVelocity(0, -110);

    const spinAnim = `${spriteKey}-spin`;
    if (this.anims.exists(spinAnim)) {
      item.play(spinAnim);
    }
  }

  clearBossLockVisuals() {
    if (!this.bossLockVisuals) {
      return;
    }
    for (const obj of this.bossLockVisuals) {
      if (obj && typeof obj.destroy === 'function') {
        obj.destroy();
      }
    }
    this.bossLockVisuals = null;
  }

  ensureBossLockVisuals() {
    if (this.bossLockVisuals || !this.bossArenaBounds) {
      return;
    }
    const { left, right } = this.bossArenaBounds;
    const floorY = this.bossEntity?.getData('originY') ?? 160;
    const graphics = this.add.graphics().setDepth(24);
    const items = [graphics];

    for (const edgeX of [left, right]) {
      graphics.lineStyle(2, 0xf6b94e, 0.75);
      for (let segY = floorY - 88; segY < floorY; segY += 10) {
        graphics.lineBetween(edgeX, segY, edgeX, Math.min(floorY, segY + 5));
      }
      const badge = this.add
        .text(edgeX, floorY - 94, '!', {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '7px',
          color: '#f6b94e',
          stroke: '#181b27',
          strokeThickness: 3,
          backgroundColor: '#181b27'
        })
        .setOrigin(0.5, 1)
        .setPadding(2, 2, 2, 1)
        .setDepth(25);
      items.push(badge);
    }

    this.bossLockVisuals = items;
  }

  enforceBossArenaLock() {
    if (
      !this.bossArenaBounds ||
      !this.bossEntity ||
      !this.bossEntity.active ||
      this.bossEntity.getData('enemyState')?.defeated ||
      !this.player?.sprite
    ) {
      this.clearBossLockVisuals();
      return;
    }

    const { left, right } = this.bossArenaBounds;
    const px = this.player.sprite.x;

    // Ativa os bloqueios invisíveis assim que o jogador entra na arena do chefão
    if (!this.bossArenaActive && px >= left + 12 && px <= right - 12) {
      this.bossArenaActive = true;
      this.ensureBossLockVisuals();
    }

    if (!this.bossArenaActive) {
      return;
    }

    if (this.bossLockVisuals && !this.prefs?.confortoVisual) {
      const pulse = 0.55 + 0.35 * Math.sin(this.parallaxElapsedS * 6);
      for (const obj of this.bossLockVisuals) {
        obj.setAlpha(pulse);
      }
    }

    if (px < left) {
      this.player.sprite.x = left;
      if (this.player.body.velocity.x < 0) {
        this.player.body.setVelocityX(0);
      }
    } else if (px > right) {
      this.player.sprite.x = right;
      if (this.player.body.velocity.x > 0) {
        this.player.body.setVelocityX(0);
      }
    }

    if (this.bossEntity.x < left + 16) {
      this.bossEntity.x = left + 16;
      if (this.bossEntity.body.velocity.x < 0) {
        this.bossEntity.body.setVelocityX(0);
      }
    } else if (this.bossEntity.x > right - 16) {
      this.bossEntity.x = right - 16;
      if (this.bossEntity.body.velocity.x > 0) {
        this.bossEntity.body.setVelocityX(0);
      }
    }
  }

  triggerLifeLostAndRespawn() {
    if (this.isDying) {
      return;
    }
    this.isDying = true;
    this.player.triggerDie();
    if (this.healthHud) {
      this.healthHud.update({
        hp: 0,
        maxHp: this.combatState.maxHp,
        lives: this.combatState.lives,
        codeLines: this.stageFlow.codeLines
      });
    }
    this.showFloatingBanner('-1 VIDA!');
    this.time.delayedCall(1250, () => {
      if (this.stageCompleted) {
        return;
      }
      this.stageFlow = respawnAtCheckpoint(this.stageFlow);
      this.bossArenaActive = false;
      this.clearBossLockVisuals();
      this.respawnMissingEnemies();
      const pos = getActiveRespawnPosition(this.stageFlow);
      this.syncChunksAroundX(pos.x);
      this.player.isDying = false;
      this.player.respawn(pos.x, pos.y);
      this.isDying = false;
    });
  }

  triggerDeathAndRestart() {
    if (this.isDying) {
      return;
    }
    this.isDying = true;
    this.player.triggerDie();
    this.showFloatingBanner('FIM DE TENTATIVA');
    this.time.delayedCall(1350, () => {
      this.restartStage();
    });
  }

  handleTimeExpired() {
    const pitResult = resolvePitFall(this.combatState, this.itemState);
    this.combatState = pitResult.combatState;
    this.itemState = pitResult.itemState;
    this.stageFlow = { ...this.stageFlow, lives: this.combatState.lives };

    if (pitResult.stageReset) {
      this.triggerDeathAndRestart();
      return;
    }

    this.stageFlow = respawnAtCheckpoint(this.stageFlow);
    this.respawnMissingEnemies();
    const pos = getActiveRespawnPosition(this.stageFlow);
    this.syncChunksAroundX(pos.x);
    this.player.respawn(pos.x, pos.y);
    this.showFloatingBanner('TEMPO ESGOTADO!');
  }

  restartStage() {
    this.stageCompleted = false;
    this.pauseState = createPauseState();
    this.wasPhysicsPaused = false;
    if (this.summaryOverlay) {
      this.summaryOverlay.hide();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
    if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
      window.location.reload();
      return;
    }
    if (this.scene && typeof this.scene.restart === 'function') {
      this.scene.restart();
    }
  }

  getDisplayedPendriveCount() {
    const saved = getStageProgress(this.saveState, 'fase-teste').pendrives;
    const union = new Set([...saved, ...this.pendingPendriveSlots]);
    return union.size;
  }

  openWorldMap() {
    if (this.summaryOverlay) {
      this.summaryOverlay.hide();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
    if (!this.stageCompleted) {
      this.pauseState = addPauseReason(this.pauseState, 'manual');
      this.syncPauseUi();
      if (this.pauseOverlay) {
        this.pauseOverlay.update({ visible: false });
      }
    }
    if (this.worldMapOverlay) {
      this.worldMapOverlay.show({ save: this.saveState });
    }
  }

  closeWorldMap() {
    if (this.worldMapOverlay) {
      this.worldMapOverlay.hide();
    }
    if (!this.stageCompleted) {
      this.clearPauseReason('manual');
    }
  }

  completeStage() {
    if (this.stageCompleted) {
      return;
    }
    this.stageCompleted = true;
    this.player.body.setVelocity(0, 0);
    this.player.triggerCelebrate();
    this.physics.world.pause();
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }

    const score = calculateStageScore(this.stageFlow.stats);
    this.points = score.total;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const committed = commitStageCompletion(storage, this.saveState, {
      stageId: 'fase-teste',
      score: score.total,
      collectedSlots: Array.from(this.pendingPendriveSlots),
      lives: this.combatState.lives,
      codeLines: this.stageFlow.codeLines
    });
    this.saveState = committed.save;
    const savedCount = getStageProgress(this.saveState, 'fase-teste').pendrives.length;

    if (this.hud) {
      this.hud.update({
        lives: this.combatState.lives,
        codeLines: this.stageFlow.codeLines,
        pendrivesCount: savedCount,
        points: this.points,
        remainingSeconds: this.stageFlow.remainingSeconds,
        comboCount: this.combatState.comboCount,
        coffeeActive: this.player.coffeeActive,
        coffeeTimer: this.player.coffeeTimer,
        hasBadge: this.itemState.hasBadge,
        keyboardAmmo: this.itemState.keyboardAmmo,
        visualComfort: this.prefs.confortoVisual
      });
    }

    this.showFloatingBanner('FASE CONCLUÍDA!');
    this.time.delayedCall(900, () => {
      if (this.stageCompleted && this.summaryOverlay) {
        this.summaryOverlay.show(score, {
          pendrivesSaved: savedCount,
          bestScore: committed.bestScore,
          isNewBest: committed.isNewBest,
          tip: getPythonTipForStage('fase-teste')
        });
      }
    });
  }

  handleCollectible(_playerSprite, itemSprite) {
    const kind = itemSprite.getData('kind');
    if (kind === 'ponto-retorno') {
      const cp = activateCheckpoint(this.stageFlow, {
        x: itemSprite.x,
        y: itemSprite.y - 4
      });
      this.stageFlow = cp.state;
      if (cp.activated) {
        if (this.retroAudio) {
          this.retroAudio.playSfx('collect');
        }
        this.particles.emit(
          'item-collect',
          { x: itemSprite.x + 6, y: itemSprite.y - 30 },
          { visualComfort: this.prefs.confortoVisual }
        );
        this.showFloatingBanner('PONTO DE RETORNO!');
        if (this.anims.exists('bandeira-checkpoint-subir')) {
          itemSprite.play('bandeira-checkpoint-subir');
          itemSprite.once('animationcomplete-bandeira-checkpoint-subir', () => {
            if (itemSprite.active && this.anims.exists('bandeira-checkpoint-balancar')) {
              itemSprite.play('bandeira-checkpoint-balancar');
            }
          });
        }
      }
      return;
    }

    if (kind === 'pendrive-colecionavel') {
      const slot = itemSprite.getData('slot');
      if (Number.isInteger(slot)) {
        this.pendingPendriveSlots.add(slot);
        this.cachedPendriveCount = this.getDisplayedPendriveCount();
      }
      const pdRes = recordPendriveCollected(this.stageFlow);
      this.stageFlow = pdRes.state;
      this.points += pdRes.pointsAdded;
      this.particles.emit(
        'item-collect',
        { x: itemSprite.x, y: itemSprite.y },
        { visualComfort: this.prefs.confortoVisual }
      );
      this.showFloatingBanner(`PENDRIVE ${this.getDisplayedPendriveCount()}/3!`);
      itemSprite.destroy();
      return;
    }

    if (kind === 'linha-codigo') {
      this.addCollectedCodeLines(1);
      this.particles.emit(
        'item-collect',
        { x: itemSprite.x, y: itemSprite.y },
        { visualComfort: this.prefs.confortoVisual }
      );
      itemSprite.destroy();
      return;
    }

    if (kind === 'fim-fase') {
      itemSprite.destroy();
      this.completeStage();
      return;
    }

    if (kind === 'estrela') {
      const sx = itemSprite.x;
      const sy = itemSprite.y;
      itemSprite.destroy();
      this.triggerVictoryCelebration(sx, sy);
      return;
    }

    const collected = collectItem(
      {
        itemState: this.itemState,
        movementState: this.player.movementState
      },
      kind
    );

    this.itemState = collected.itemState;
    this.player.setMovementState(collected.movementState);
    this.points += collected.bonusPoints;

    this.particles.emit(
      'item-collect',
      { x: itemSprite.x, y: itemSprite.y },
      { visualComfort: this.prefs.confortoVisual }
    );

    itemSprite.destroy();
  }

  checkBoundsAndEnd() {
    const fellInPit = this.player.sprite.y > this.parsedMap.heightPx + 32;
    if (fellInPit) {
      const pitResult = resolvePitFall(this.combatState, this.itemState);
      this.combatState = pitResult.combatState;
      this.itemState = pitResult.itemState;
      this.stageFlow = { ...this.stageFlow, lives: this.combatState.lives };

      if (pitResult.stageReset) {
        this.triggerDeathAndRestart();
        return;
      }

      this.stageFlow = respawnAtCheckpoint(this.stageFlow);
      this.bossArenaActive = false;
      this.clearBossLockVisuals();
      this.respawnMissingEnemies();
      const pos = getActiveRespawnPosition(this.stageFlow);
      this.syncChunksAroundX(pos.x);
      this.player.respawn(pos.x, pos.y);
      return;
    }

    const reachedEnd =
      !this.hasBossInStage &&
      this.parsedMap.end &&
      this.player.sprite.x >= this.parsedMap.end.x;
    if (reachedEnd) {
      this.completeStage();
    }
  }

  cleanup() {
    if (typeof document !== 'undefined' && this.onVisibilityChange) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined' && this.onWindowBlur) {
      window.removeEventListener('blur', this.onWindowBlur);
    }
    this.clearBossLockVisuals();
    if (this.orientationWatcher) {
      this.orientationWatcher.destroy();
    }
    if (this.sound) {
      this.sound.mute = false;
    }
    if (this.physics?.world?.isPaused) {
      this.physics.world.resume();
    }
    if (this.tweens) {
      this.tweens.resumeAll();
    }
    if (this.anims) {
      this.anims.resumeAll();
    }
    if (this.onWorldStep) {
      this.physics.world.off('worldstep', this.onWorldStep);
    }
    if (this.inputManager) {
      this.inputManager.destroy();
    }
    if (this.particles) {
      this.particles.destroy();
    }
    if (this.player) {
      this.player.destroy();
    }
    if (this.hud) {
      this.hud.destroy();
    }
    if (this.healthHud) {
      this.healthHud.destroy();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.destroy();
    }
    if (this.summaryOverlay) {
      this.summaryOverlay.destroy();
    }
    if (this.worldMapOverlay) {
      this.worldMapOverlay.destroy();
    }
    if (this.creditsOverlay) {
      this.creditsOverlay.destroy();
    }
    if (this.retroAudio) {
      this.retroAudio.destroy();
    }
    if (this.storyIntroOverlay) {
      this.storyIntroOverlay.destroy();
    }
    if (this.noticeBanner) {
      this.noticeBanner.destroy();
    }
  }
}
