import Phaser from 'phaser';
import { RetroAudio } from '../audio/retro-audio.js';
import { getSoundEngine, getTrackIdForStage } from '../audio/sound-engine.js';
import {
  createDialogueInputTracker,
  hasDialogueAdvanceInput
} from '../logic/dialogue-standard.js';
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
import {
  evaluateEnemyAttackAction,
  stepEnemyAi
} from '../logic/enemy-ai.js';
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
import { WATERFALL_TEXTURE_KEYS } from '../logic/waterfall-anim.js';
import { WaterfallLayer } from '../objects/waterfall.js';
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
  advanceDialogueState,
  createDialogueState
} from '../logic/room-zero.js';
import {
  createStageIntroState,
  isStageIntroActive,
  shouldDeferStage11IntroMusic,
  STAGE_11_FRAMBOESA_MUSIC_DELAY_MS,
  STAGE_11_INTRO_DIALOGUE_KEY,
  STAGE_11_INTRO_DIALOGUE_LINES,
  STAGE_INTRO_PHASES,
  stepStageIntro
} from '../logic/stage-intro.js';
import {
  clearSaveProgress,
  clearStageProgress,
  commitStageCompletion,
  loadSave,
  STORAGE_UNAVAILABLE_WARNING
} from '../logic/save-storage.js';
import {
  addCollectedSpecialItem,
  getGlobalStagePendrives,
  hasCollectedSpecialItem,
  loadGlobalPlayerState,
  recordGlobalStagePendrive,
  resetGlobalPlayerState,
  saveGlobalPlayerState,
  setGlobalDevMode
} from '../logic/player-state.js';
import { getStageById } from '../logic/world-catalog.js';
import { getTrailNodeIndexForStage } from '../logic/world-map-trail.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import { ParticleRenderer } from '../objects/particle-renderer.js';
import { playCheckpointLightBurst } from '../objects/checkpoint-light.js';
import { ensureAuxTextures } from '../objects/placeholder-textures.js';
import { Player } from '../objects/player.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import {
  getPhaserPointViewportCenter,
  holdIrisClosed,
  playIrisClose,
  playIrisOpen
} from '../ui/iris-transition.js';
import { showLoadError } from '../ui/error-overlay.js';
import { HealthHud } from '../ui/health-hud.js';
import { NoticeBanner } from '../ui/notice-banner.js';
import { PauseOverlay } from '../ui/pause-overlay.js';
import { SpeechBubble } from '../ui/speech-bubble.js';
import { StageSummaryOverlay } from '../ui/stage-summary-overlay.js';
import { StoryIntroOverlay } from '../ui/story-intro-overlay.js';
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
    this.stageId = '1-1';
    this.shouldOpenIris = false;
    this.isTransitioningToMap = false;
    this.points = 0;
    this.pendingHeadHits = new Set();
    this.parallaxSprites = [];
    this.bgMountains = [];
    this.waterfallLayer = null;
  }

  init(data) {
    this.stageId = typeof data?.stageId === 'string' && data.stageId ? data.stageId : '1-1';
    this.shouldOpenIris = Boolean(data?.irisOpen);
    this.isTransitioningToMap = false;
  }

  create() {
    const stageInfo = getStageById(this.stageId);
    const mapKey = stageInfo?.mapKey || 'fase-teste';
    const mapCacheKey = `${mapKey}-raw`;
    this.mapTilemapKey = this.cache.tilemap.exists(mapKey) ? mapKey : 'fase-teste';
    const rawMap =
      this.cache.json.get(mapCacheKey) || this.cache.json.get('fase-teste-raw');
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
    this.framboesaTriggered = false;
    this.framboesaExclamation = null;
    this.framboesaBerry = null;
    this.framboesaFreezeTimer = 0;
    this.stage11MusicPendingAfterFramboesa = false;
    this.stage11FramboesaLanded = false;
    this.stage11MusicTimer = null;
    this.endStarCutscene = null;
    this.stageIntroDialogue = null;
    this.stageDialogueGuardUntilMs = 0;
    this.prevStageDialogueDirHeld = false;
    this.speechBubble = null;
    this.stageDialogueKeyHandler = null;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    const saveLoaded = loadSave(storage);
    this.saveState = saveLoaded.save;
    this.globalPlayerState = loadGlobalPlayerState(storage);
    this.storageAvailable = saveLoaded.available;
    this.points = this.globalPlayerState.score;
    const initialStagePendrives = getGlobalStagePendrives(
      this.globalPlayerState,
      this.stageId
    );
    this.pendingPendriveSlots = new Set(initialStagePendrives);
    this.cachedPendriveCount = initialStagePendrives.length;

    this.combatState = createCombatState({
      lives: this.globalPlayerState.lives,
      hp: this.globalPlayerState.hp
    });
    this.itemState = {
      ...createItemState(),
      hasBadge: this.globalPlayerState.hasBadge,
      keyboardAmmo: this.globalPlayerState.keyboardAmmo
    };
    this.collectedItemsCount = this.globalPlayerState.collectedItemsCount;
    this.lastSavedVitalsSig = this.buildGlobalStateSig({
      lives: this.globalPlayerState.lives,
      hp: this.globalPlayerState.hp,
      codeLines: this.globalPlayerState.codeLines,
      score: this.globalPlayerState.score,
      hasBadge: this.globalPlayerState.hasBadge,
      keyboardAmmo: this.globalPlayerState.keyboardAmmo,
      collectedItemsCount: this.globalPlayerState.collectedItemsCount,
      pendrivesByStage: this.globalPlayerState.pendrivesByStage,
      collectedSpecialItems: this.globalPlayerState.collectedSpecialItems
    });
    this.skipPersistOnCleanup = false;
    this.pauseState = createPauseState();
    this.stageFlow = {
      ...createStageFlowState({
        x: parsed.start.x + 8,
        y: parsed.start.y + 16
      }),
      lives: this.globalPlayerState.lives,
      codeLines: this.globalPlayerState.codeLines
    };
    this.hasBossInStage =
      Array.isArray(parsed.enemies) &&
      parsed.enemies.some((enemy) => enemy.type === 'chefe-teste');
    this.bossEntity = null;
    this.bossArenaBounds = null;
    this.bossArenaActive = false;
    this.bossIntroCutscene = false;
    this.bossDualCameraActive = false;
    this.bossLockVisuals = null;
    this.pendingEndStar = null;
    this.endStarSpawned = false;
    this.idleState = createIdleState();
    this.isDying = false;
    this.stageCompleted = false;
    this.waitingForVictoryLanding = false;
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
    this.enemyProjectilesGroup = this.physics.add.group({ allowGravity: false });

    this.createEnemies(parsed.enemies);
    this.createStageMarkers(parsed);
    this.syncChunksAroundX(parsed.start.x + 8);
    this.particles = new ParticleRenderer(this);

    const spawnX = parsed.start.x + 8;
    const spawnY = parsed.start.y + 16;
    const skipSaluteForFirst11 =
      this.stageId === '1-1' &&
      !hasCollectedSpecialItem(
        this.globalPlayerState,
        STAGE_11_INTRO_DIALOGUE_KEY
      );
    this.stageIntro = createStageIntroState({
      targetX: spawnX,
      skipSalute: skipSaluteForFirst11
    });
    this.player = new Player(this, this.stageIntro.startX, spawnY);
    this.player.facingRight = true;
    this.player.sprite.setFlipX(false);
    this.player.body.setAllowGravity(false);
    this.player.body.setVelocity(0, 0);
    this.player.playBaseAnim(
      this.stageIntro.phase === STAGE_INTRO_PHASES.WALK_IN
        ? 'professor-walk'
        : 'professor-celebrate'
    );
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
    this.healthHud = new HealthHud(this, {
      onTogglePause: () => this.handlePauseToggle()
    });
    this.healthHud.update({
      hp: this.combatState.hp,
      maxHp: this.combatState.maxHp,
      lives: this.combatState.lives,
      codeLines: this.stageFlow.codeLines,
      pendrivesCount: this.cachedPendriveCount,
      points: this.points,
      remainingSeconds: this.stageFlow.remainingSeconds,
      comboCount: this.combatState.comboCount,
      coffeeActive: this.player.coffeeActive,
      coffeeTimer: this.player.coffeeTimer,
      keyboardAmmo: this.itemState.keyboardAmmo
    });
    this.noticeBanner = new NoticeBanner();
    this.speechBubble = new SpeechBubble({
      comfortMode: Boolean(this.prefs?.confortoVisual),
      onAdvanceRequest: () => this.handleStageIntroDialogueAdvance()
    });
    this.bindStageDialogueKeys();
    if (!this.storageAvailable) {
      this.noticeBanner.show(STORAGE_UNAVAILABLE_WARNING);
    }
    this.retroAudio = new RetroAudio({
      musicVolume: this.prefs.volumeMusica,
      sfxVolume: this.prefs.volumeEfeitos
    });
    this.stageMusicTrackId = getTrackIdForStage(this.stageId);
    const deferStage11Music = shouldDeferStage11IntroMusic({
      stageId: this.stageId,
      hasIntroDialogueSeen: !skipSaluteForFirst11,
      hasFramboesaCollected: hasCollectedSpecialItem(
        this.globalPlayerState,
        `${this.stageId}:framboesa`
      )
    });
    if (this.stageMusicTrackId) {
      if (deferStage11Music) {
        this.stage11MusicPendingAfterFramboesa = true;
        getSoundEngine().stopMusic();
      } else {
        getSoundEngine().playMusic(this.stageMusicTrackId, { loop: true, fadeInMs: 350 });
      }
    }
    this.creditsOverlay = new CreditsOverlay({
      onClose: () => this.syncPauseUi(),
      getDevMode: () => Boolean(this.globalPlayerState?.devMode),
      onToggleDevMode: () => {
        const storage = typeof window !== 'undefined' ? window.localStorage : null;
        const nextEnabled = !this.globalPlayerState?.devMode;
        const saved = setGlobalDevMode(storage, this.globalPlayerState, nextEnabled);
        this.globalPlayerState = saved.state;
        return Boolean(this.globalPlayerState.devMode);
      }
    });
    this.pauseOverlay = new PauseOverlay({
      onResume: () => this.handleResume(),
      onRestart: () => this.restartStage(),
      onResetStageProgress: () => this.resetCurrentStageProgress(),
      onResetAllProgress: () => this.resetAllGameProgress(),
      onToggleComfort: () => this.toggleVisualComfort(),
      onChangeTouchLayout: (partial) => this.updateTouchLayout(partial),
      onChangeVolumes: (partial) => this.updateAudioVolumes(partial),
      onOpenMap: () => this.openWorldMap(),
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
    this.physics.add.overlap(
      this.player.sprite,
      this.enemyProjectilesGroup,
      (_playerSprite, projSprite) => {
        if (!projSprite?.active) {
          return;
        }
        const origin = { x: projSprite.x };
        projSprite.destroy();
        this.applyPlayerDamage(origin);
      },
      null,
      this
    );
    this.physics.add.collider(
      this.enemyProjectilesGroup,
      this.terrainLayer,
      (projSprite) => {
        if (projSprite?.active) {
          projSprite.destroy();
        }
      }
    );

    this.cameras.main.startFollow(this.player.sprite, true, 0.16, 0.16);
    this.cameras.main.setDeadzone(24, 16);

    this.onWorldStep = (delta) => {
      const dt = Math.min(0.05, typeof delta === 'number' && delta > 0 ? delta : FIXED_STEP_S);
      if (this.waitingForVictoryLanding) {
        if (this.isPlayerSolidlyGrounded()) {
          this.waitingForVictoryLanding = false;
          if (typeof this.pendingVictorySequence === 'function') {
            const run = this.pendingVictorySequence;
            this.pendingVictorySequence = null;
            run();
          }
          return;
        }
        // Continua o arco e a animação do pulo normalmente até tocar o chão
        this.player.body.setAllowGravity(true);
        this.player.body.setVelocityX(this.player.body.velocity.x * 0.96);
        this.player.playBaseAnim(
          this.player.body.velocity.y < 0 ? 'professor-jump' : 'professor-fall'
        );
        this.parallaxElapsedS += dt;
        this.particles.step(dt);
        return;
      }

      if (this.stageCompleted || this.isDying || this.isTransitioningToMap) {
        return;
      }

      const input = this.inputManager.sample();
      if (input.pauseJustPressed) {
        this.handlePauseToggle();
      }
      if (isPaused(this.pauseState)) {
        return;
      }

      if (input.toggleComfortJustPressed) {
        this.toggleVisualComfort();
      }

      // Sequência fixa de entrada da fase: caminha até o ponto inicial, faz o cumprimento vulcano e libera o jogo
      if (isStageIntroActive(this.stageIntro)) {
        const introStep = stepStageIntro(this.stageIntro, dt, {
          currentX: this.player.sprite.x
        });
        this.stageIntro = introStep.state;

        this.player.facingRight = true;
        this.player.sprite.setFlipX(false);
        if (introStep.snapX !== null) {
          this.player.sprite.x = introStep.snapX;
        }
        this.player.body.setVelocityX(introStep.velocityX);
        this.player.body.setVelocityY(0);

        if (this.stageIntro.phase === STAGE_INTRO_PHASES.WALK_IN) {
          this.player.body.setAllowGravity(false);
          this.player.playBaseAnim('professor-walk');
        } else if (this.stageIntro.phase === STAGE_INTRO_PHASES.SALUTE) {
          this.player.body.setAllowGravity(true);
          this.player.playExtraAnim('professor-celebrate');
        } else if (introStep.finished) {
          this.player.body.setAllowGravity(true);
          this.player.playBaseAnim('professor-idle');
          if (
            this.stageId === '1-1' &&
            !hasCollectedSpecialItem(
              this.globalPlayerState,
              STAGE_11_INTRO_DIALOGUE_KEY
            )
          ) {
            this.startStage11IntroDialogue();
          }
        }

        this.parallaxElapsedS += dt;
        this.particles.step(dt);
        this.player.setBadgeVisual(this.itemState.hasBadge, {
          visualComfort: this.prefs.confortoVisual,
          dt
        });
        return;
      }

      // Diálogo de primeira entrada na fase 1-1 logo após o cumprimento vulcano
      if (this.stageIntroDialogue?.active) {
        this.player.body.setVelocityX(0);
        this.player.facingRight = true;
        this.player.sprite.setFlipX(false);
        this.player.playBaseAnim('professor-idle');
        if (this.speechBubble) {
          const anchor = getPhaserPointViewportCenter(
            this,
            this.player.sprite.x,
            this.player.sprite.y - 32
          );
          this.speechBubble.setPosition(anchor.x, anchor.y);
        }
        if (hasDialogueAdvanceInput(input, this.stageDialogueInputTracker)) {
          this.handleStageIntroDialogueAdvance();
        }
        this.parallaxElapsedS += dt;
        this.particles.step(dt);
        this.player.setBadgeVisual(this.itemState.hasBadge, {
          visualComfort: this.prefs.confortoVisual,
          dt
        });
        return;
      }

      this.checkStage11FramboesaMusicTrigger();

      // Enquanto a exclamação da framboesa estiver na cabeça, o professor fica parado de frente para ela
      if (this.framboesaFreezeTimer > 0) {
        this.framboesaFreezeTimer = Math.max(0, this.framboesaFreezeTimer - dt);
        this.player.body.setVelocityX(0);
        const targetX = this.framboesaBerry?.active ? this.framboesaBerry.x : this.player.sprite.x + 1;
        const faceRight = targetX >= this.player.sprite.x;
        this.player.facingRight = faceRight;
        this.player.sprite.setFlipX(!faceRight);
        this.player.playBaseAnim('professor-idle');
        if (this.framboesaExclamation && this.framboesaExclamation.active) {
          this.framboesaExclamation.setPosition(
            this.player.sprite.x,
            this.player.sprite.y - 38
          );
        }
        this.parallaxElapsedS += dt;
        this.particles.step(dt);
        this.player.setBadgeVisual(this.itemState.hasBadge, {
          visualComfort: this.prefs.confortoVisual,
          dt
        });
        return;
      }

      // Cena de aparição da estrela final em fases sem chefão: pausa horizontal, deixa pousar se estiver no ar e enquadra personagem + estrela
      if (this.endStarCutscene) {
        this.player.body.setVelocityX(0);
        const faceRight = this.endStarCutscene.starX >= this.player.sprite.x;
        this.player.facingRight = faceRight;
        this.player.sprite.setFlipX(!faceRight);
        if (this.player.body.blocked.down) {
          this.player.playBaseAnim('professor-idle');
          if (this.endStarCutscene.readyToRelease) {
            this.finishEndStarRevealCutscene();
          }
        }
        this.parallaxElapsedS += dt;
        this.particles.step(dt);
        this.player.setBadgeVisual(this.itemState.hasBadge, {
          visualComfort: this.prefs.confortoVisual,
          dt
        });
        return;
      }

      // Cena de apresentação do chefão: câmera enquadra o professor na esquerda e o chefão cai na direita
      if (this.bossIntroCutscene) {
        this.player.body.setVelocityX(0);
        this.player.facingRight = true;
        this.player.sprite.setFlipX(false);
        this.player.playBaseAnim('professor-idle');
        this.parallaxElapsedS += dt;
        this.stepEnemies(dt);
        this.particles.step(dt);
        this.player.setBadgeVisual(this.itemState.hasBadge, {
          visualComfort: this.prefs.confortoVisual,
          dt
        });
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
      // A borda esquerda (início da fase) leva ao mapa e não é considerada abismo
      const isLeftStageExit = moveDir < 0 && aheadX <= 8 && !this.bossArenaActive;
      const floorProbe = {
        hasFloorUnder: this.hasSolidFloorAt(this.player.sprite.x, footY),
        hasFloorAhead: isLeftStageExit ? true : hasFloorAhead,
        isDangerousDrop: isLeftStageExit
          ? false
          : !hasBlockSoonAhead && !hasSafeLandingBelow
      };

      const stepInfo = this.player.step(input, dt, floorProbe);

      // Ao dar o primeiro passo à frente rumo à árvore após o cumprimento vulcano, cai a framboesa surpresa
      if (
        !this.framboesaTriggered &&
        this.player.sprite.x >= (this.stageIntro?.targetX ?? 56) + 8
      ) {
        this.triggerFramboesaDrop();
      }
      if (this.framboesaExclamation && this.framboesaExclamation.active) {
        this.framboesaExclamation.setPosition(
          this.player.sprite.x,
          this.player.sprite.y - 38
        );
      }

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
      this.checkEndStarReveal();
      this.checkBoundsAndEnd();
      this.persistVitalsIfChanged();

      if (this.healthHud) {
        this.healthHud.update({
          hp: this.combatState.hp,
          maxHp: this.combatState.maxHp,
          lives: this.combatState.lives,
          codeLines: this.stageFlow.codeLines,
          pendrivesCount: this.cachedPendriveCount,
          points: this.points,
          remainingSeconds: this.stageFlow.remainingSeconds,
          comboCount: this.combatState.comboCount,
          coffeeActive: this.player.coffeeActive,
          coffeeTimer: this.player.coffeeTimer,
          keyboardAmmo: this.itemState.keyboardAmmo
        });
      }
    };

    this.physics.world.on('worldstep', this.onWorldStep);
    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);

    if (this.shouldOpenIris) {
      holdIrisClosed();
      // Abre a íris imediatamente acompanhando o professor já em movimento na entrada
      playIrisOpen({
        getCenter: () => this.getPlayerViewportCenter(),
        durationMs: 520
      });
    }
  }

  update(_time, delta) {
    // Esc durante a pausa precisa ser lido mesmo com a física pausada
    if (this.inputManager && isPaused(this.pauseState)) {
      const pausedInput = this.inputManager.sample();
      if (pausedInput.pauseJustPressed) {
        this.handlePauseToggle();
      }
      return;
    }

    // Mantém crachá e coração presos ao professor mesmo nas animações finais (com física pausada)
    if (this.stageCompleted && !this.isDying && this.player && this.itemState) {
      const dt = Math.min(0.05, typeof delta === 'number' && delta > 0 ? delta / 1000 : FIXED_STEP_S);
      this.player.setBadgeVisual(this.itemState.hasBadge, {
        visualComfort: this.prefs.confortoVisual,
        dt
      });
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
    if (this.waterfallLayer) {
      const safeDeltaMs = Math.min(50, typeof delta === 'number' && delta > 0 ? delta : FIXED_STEP_S * 1000);
      this.waterfallLayer.update(safeDeltaMs, {
        cameraScrollX: scrollX,
        comfortMode: Boolean(this.prefs?.confortoVisual)
      });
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
    if (this.speechBubble) {
      this.speechBubble.setPaused(paused);
    }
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
        prefs: this.prefs,
        controlMode: this.inputManager?.state?.activeSource || 'keyboard'
      });
    }
  }

  resetCurrentStageProgress() {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const cleared = clearStageProgress(storage, this.saveState, this.stageId);
    this.saveState = cleared.save;
    this.pendingPendriveSlots = new Set();
    this.cachedPendriveCount = 0;
    this.restartStage();
  }

  resetAllGameProgress() {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    clearSaveProgress(storage);
    this.skipPersistOnCleanup = true;
    this.saveState = loadSave(storage).save;
    this.globalPlayerState = resetGlobalPlayerState(storage);
    this.combatState = createCombatState({
      lives: this.globalPlayerState.lives,
      hp: this.globalPlayerState.hp
    });
    this.itemState = {
      ...createItemState(),
      hasBadge: false,
      keyboardAmmo: 0
    };
    this.collectedItemsCount = 0;
    this.stageFlow = {
      ...this.stageFlow,
      lives: this.globalPlayerState.lives,
      codeLines: this.globalPlayerState.codeLines
    };
    this.lastSavedVitalsSig = this.buildGlobalStateSig(this.globalPlayerState);
    this.pendingPendriveSlots = new Set();
    this.cachedPendriveCount = 0;
    this.points = 0;
    this.stageCompleted = false;
    this.pauseState = createPauseState();
    this.wasPhysicsPaused = false;
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
    this.scene.start('StartScreenScene');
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
    this.waterfallLayer = null;
    this.bgMountains = [];
    if (String(this.stageId || '').startsWith('2-')) {
      const layers = [
        { key: WATERFALL_TEXTURE_KEYS.sky, factor: 0, driftSpeed: 0, depth: -6 },
        { key: WATERFALL_TEXTURE_KEYS.clouds, factor: 0.08, driftSpeed: 3, depth: -5 },
        { key: WATERFALL_TEXTURE_KEYS.mountains, factor: 0.16, driftSpeed: 0, depth: -4 }
      ];
      this.parallaxSprites = layers.map(({ key, factor, driftSpeed, depth }) => {
        const sprite = this.add
          .tileSprite(0, 0, 320, 180, key)
          .setOrigin(0, 0)
          .setScrollFactor(0)
          .setDepth(depth);
        return { sprite, factor, driftSpeed };
      });

      // Montanhas de segundo plano reais (A e B) alternadas em parallax
      const bgPlacements = [
        { x: 40, key: WATERFALL_TEXTURE_KEYS.mountainBgA, scale: 0.72 },
        { x: 340, key: WATERFALL_TEXTURE_KEYS.mountainBgB, scale: 0.74 },
        { x: 640, key: WATERFALL_TEXTURE_KEYS.mountainBgA, scale: 0.7 },
        { x: 930, key: WATERFALL_TEXTURE_KEYS.mountainBgB, scale: 0.76 },
        { x: 1230, key: WATERFALL_TEXTURE_KEYS.mountainBgA, scale: 0.72 }
      ];
      for (const m of bgPlacements) {
        const img = this.add
          .image(m.x, 152, m.key)
          .setOrigin(0, 1)
          .setScrollFactor(0.42, 0)
          .setScale(m.scale)
          .setDepth(-2.6);
        this.bgMountains.push(img);
      }

      this.waterfallLayer = new WaterfallLayer(this, {
        width: 320,
        foamBackY: 120,
        foamFrontY: 125,
        foamHeight: 58,
        depthBase: -1.5,
        depthFoamBack: 3.0,
        depthFoamFront: 4.0,
        includeFullBackdrop: false
      });

      // Cachoeiras emolduradas alinhadas exatamente com os 5 abismos da fase 2-1 (indo até y=180)
      const framedWaterfalls = [
        { x: (15 - 5) * 16, y: 46, waterWidth: 15 * 16, height: 180 - 46, depth: -1.5 },
        { x: (45 - 5) * 16, y: 50, waterWidth: 9 * 16, height: 180 - 50, depth: -1.5 },
        { x: (73 - 5) * 16, y: 42, waterWidth: 22 * 16, height: 180 - 42, depth: -1.5 },
        { x: (115 - 5) * 16, y: 48, waterWidth: 13 * 16, height: 180 - 48, depth: -1.5 },
        { x: (147 - 5) * 16, y: 44, waterWidth: 22 * 16, height: 180 - 44, depth: -1.5 }
      ];
      for (const wf of framedWaterfalls) {
        this.waterfallLayer.addFramedWaterfall(wf);
      }
      return;
    }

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
    const key = this.mapTilemapKey || 'fase-teste';
    const map = this.make.tilemap({ key });
    const tilesetKey = String(this.stageId || '').startsWith('2-')
      ? WATERFALL_TEXTURE_KEYS.tilesetGround
      : 'tileset-chao';
    const tileset = map.addTilesetImage('tileset-chao', tilesetKey);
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
      const isHangingVine = item.sprite.startsWith('cipo-');
      const groundOffset = getSceneryGroundOffset(item.sprite);
      const img = this.add
        .image(item.x + 8, item.y + groundOffset, item.sprite)
        .setOrigin(0.5, isHangingVine ? 0 : 1)
        .setDepth(isHangingVine ? 6 : 2);
      this.registerChunkEntity(img, item.x);
    }
  }

  createPlatforms(platformList) {
    const group = this.physics.add.staticGroup();
    const isWorld2 = String(this.stageId || '').startsWith('2-');
    for (const item of platformList) {
      if (
        isWorld2 &&
        (item.sprite === WATERFALL_TEXTURE_KEYS.bridgeLeft ||
          item.sprite === WATERFALL_TEXTURE_KEYS.bridgeRight) &&
        this.textures.exists(item.sprite)
      ) {
        // Ponte quebrada real pisável: proporção natural (112×50) e colisão no topo da tábua
        const visualHeight = Math.round(item.width * (50 / 112));
        const sprite = group.create(item.x + item.width / 2, item.y, item.sprite);
        sprite.setOrigin(0.5, 0);
        sprite.setDisplaySize(item.width, visualHeight);
        sprite.setDepth(6.2);
        sprite.refreshBody();
        sprite.body.setSize(item.width, 10, false);
        sprite.body.setOffset(0, 0);
        this.registerChunkEntity(sprite, item.x);
        continue;
      }

      const fitsMundo2Island =
        item.sprite === WATERFALL_TEXTURE_KEYS.platform ||
        (item.width >= 36 && item.width <= 52);
      if (isWorld2 && fitsMundo2Island && this.textures.exists(WATERFALL_TEXTURE_KEYS.platform)) {
        // Ilhota rochosa dentro da cachoeira com proporção natural e colisão no topo
        const visualHeight = Math.max(item.height, Math.round(item.width * (48 / 57)));
        const sprite = group.create(item.x + item.width / 2, item.y, WATERFALL_TEXTURE_KEYS.platform);
        sprite.setOrigin(0.5, 0);
        sprite.setDisplaySize(item.width, visualHeight);
        sprite.setDepth(6.4);
        sprite.refreshBody();
        sprite.body.setSize(item.width, item.height, false);
        sprite.body.setOffset(0, 0);
        this.registerChunkEntity(sprite, item.x);
        continue;
      }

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

    const spawnY = isSyntaxBoss ? -48 : y;
    const entity = this.enemiesGroup.create(x + 8, spawnY, textureKey);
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
      entity.setData('bossIntroPhase', 'waiting');
      entity.setVisible(false);
      entity.body.enable = false;
      this.bossEntity = entity;
      this.bossArenaBounds = computeBossArenaBounds(x + 8, {
        hasSolidFloorAt: (probeX) => this.hasSolidFloorAt(probeX, y + 6),
        worldWidth: this.parsedMap?.widthPx ?? null
      });
      this.bossArenaActive = false;
      this.clearBossLockVisuals();
      // Já exibe as placas de limite no cenário antes mesmo de travar a arena
      this.ensureBossLockVisuals();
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

    if (!isSyntaxBoss) {
      this.registerChunkEntity(entity, x + 8);
    }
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

      // Chefão só aparece depois que o jogador ultrapassa a placa de entrada
      if (enemyState.type === 'chefe-teste') {
        const introPhase = entity.getData('bossIntroPhase') || 'active';
        if (introPhase === 'waiting') {
          continue;
        }
        if (introPhase === 'falling') {
          const groundY = entity.getData('originY') ?? 160;
          if (!entity.body.enable) {
            entity.body.enable = true;
          }
          entity.body.setVelocityX(0);
          if (entity.body.blocked.down || entity.body.touching.down || entity.y >= groundY) {
            entity.y = groundY;
            entity.body.setVelocityY(0);
            entity.setData('bossIntroPhase', 'landing_wait');
            entity.setData('bossWaitTimer', 2.0);
            // Fumaça de poeira ao cair no chão
            for (const dx of [-18, -6, 6, 18]) {
              this.particles.emit(
                'land',
                { x: entity.x + dx, y: groundY - 2 },
                { visualComfort: this.prefs.confortoVisual }
              );
            }
            if (!this.prefs?.confortoVisual && this.cameras?.main) {
              this.cameras.main.shake(180, 0.008);
            }
            // Retorna suavemente (com animação) ao enquadramento mantendo professor e chefão juntos na tela
            if (this.bossIntroCutscene) {
              this.time.delayedCall(600, () => {
                const cam = this.cameras?.main;
                const targetScrollX = this.getBossFightTargetScrollX();
                const finishIntro = () => {
                  this.bossIntroCutscene = false;
                  this.bossDualCameraActive = Boolean(
                    this.bossEntity && this.bossEntity.active
                  );
                };
                if (cam && this.tweens && targetScrollX !== null) {
                  this.tweens.add({
                    targets: cam,
                    scrollX: targetScrollX,
                    duration: 500,
                    ease: 'Sine.easeInOut',
                    onComplete: finishIntro
                  });
                } else {
                  finishIntro();
                }
              });
            }
          }
          continue;
        }
        if (introPhase === 'landing_wait') {
          const nextWait = (entity.getData('bossWaitTimer') ?? 0) - dt;
          entity.body.setVelocityX(0);
          if (nextWait <= 0) {
            entity.setData('bossWaitTimer', 0);
            entity.setData('bossIntroPhase', 'active');
          } else {
            entity.setData('bossWaitTimer', nextWait);
          }
          continue;
        }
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
      const calmCooldown = Math.max(0, (entity.getData('calmCooldown') || 0) - dt);
      entity.setData('calmCooldown', calmCooldown);

      const playerX = this.player?.sprite?.x ?? entity.x;
      const playerY = this.player?.sprite?.y ?? entity.y;
      const blockedLeft = Boolean(entity.body.blocked.left);
      const blockedRight = Boolean(entity.body.blocked.right);
      const grounded = Boolean(entity.body.blocked.down || entity.body.touching.down);
      const edgeProbeX = entity.x + dir * Math.max(8, (entity.body.width || 16) * 0.55);
      const edgeProbeY = entity.body.bottom + 4;
      const hasFloorAhead = !grounded || this.hasSolidFloorAt(edgeProbeX, edgeProbeY);

      const calmDir = blockedLeft
        ? 1
        : blockedRight
          ? -1
          : !hasFloorAhead
            ? -dir
            : dir;

      const ai =
        calmCooldown > 0
          ? {
              dir: calmDir,
              chasing: false,
              speed,
              velocityX: calmDir * speed
            }
          : stepEnemyAi({
              enemyType: enemyState.type,
              textureKey,
              enemyX: entity.x,
              enemyY: entity.y,
              originX,
              patrolRange,
              baseSpeed: speed,
              dir,
              chasing: prevChasing,
              blockedLeft,
              blockedRight,
              hasFloorAhead,
              playerX,
              playerY
            });

      // Executa o padrão único de ataque ('jump' ou 'shoot') quando o inimigo enxerga o jogador à frente
      const attack = evaluateEnemyAttackAction({
        enemyType: enemyState.type,
        textureKey,
        enemyX: entity.x,
        enemyY: entity.y,
        dir: ai.dir,
        playerX,
        playerY,
        onGround: Boolean(entity.body.blocked.down || entity.body.touching.down),
        attackCooldown: entity.getData('attackCooldown') || 0,
        dt
      });
      entity.setData('attackCooldown', attack.nextCooldown);
      if (calmCooldown <= 0) {
        if (attack.shouldJump) {
          entity.body.setVelocityY(-attack.jumpVelocity);
        } else if (attack.shouldShoot) {
          this.spawnEnemyProjectile(
            entity.x + attack.projectileDir * 12,
            entity.y - 10,
            attack.projectileDir * attack.projectileSpeed
          );
        }
      }

      // Detecta inimigo preso em canto (indo e vindo ou travado sem progresso horizontal)
      const lastProgressX = entity.getData('lastProgressX') ?? entity.x;
      let stuckTimer = entity.getData('stuckTimer') || 0;
      let flipCount = entity.getData('flipCount') || 0;

      if (Math.abs(entity.x - lastProgressX) < 3) {
        stuckTimer += dt;
        if (ai.dir !== dir) {
          flipCount += 1;
        }
      } else {
        stuckTimer = 0;
        flipCount = 0;
        entity.setData('lastProgressX', entity.x);
      }

      if (stuckTimer >= 1.2 || ((blockedLeft || blockedRight) && flipCount >= 3)) {
        // Desliga todos os estados e volta a andar calmamente no modo padrão
        stuckTimer = 0;
        flipCount = 0;
        const escapeDir = blockedLeft ? 1 : blockedRight ? -1 : -dir;
        entity.setData('lastProgressX', entity.x);
        entity.setData('originX', entity.x);
        entity.setData('calmCooldown', 3.0);
        entity.setData('chasing', false);
        entity.setData('guardTimer', 0);
        entity.setData('enemyState', { ...enemyState, clawsRaised: false });
        if (entity.anims) {
          entity.anims.timeScale = 1;
          const walkAnim = `${textureKey}-walk`;
          if (this.anims.exists(walkAnim)) {
            entity.play(walkAnim, true);
          }
        }
        const stuckAlert = entity.getData('chaseAlert');
        if (stuckAlert) {
          stuckAlert.setVisible(false);
        }
        ai.dir = escapeDir;
        ai.chasing = false;
        ai.velocityX = escapeDir * speed;
      }

      entity.setData('stuckTimer', stuckTimer);
      entity.setData('flipCount', flipCount);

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

    this.retroAudio?.playSfx('guanabara-tiro');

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
          this.retroAudio?.playSfx('inimigo-morte');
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
          this.bossDualCameraActive = false;
          this.bossArenaBounds = null;
          this.bossEntity = null;
          if (this.cameras?.main && this.player?.sprite) {
            this.cameras.main.startFollow(this.player.sprite, true, 0.16, 0.16);
          }
          this.retractBossLockVisuals();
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
    this.retroAudio?.playSfx('inimigo-morte');
    enemySprite.setTint(0xffffff);
    this.time.delayedCall(110, () => {
      if (enemySprite.active) {
        enemySprite.clearTint();
      }
    });
  }

  onEnemyDefeated(enemySprite, spawnSmallBugs) {
    this.retroAudio?.playSfx('inimigo-morte');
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

  spawnEnemyProjectile(x, y, vx) {
    if (!this.enemyProjectilesGroup) {
      return;
    }
    const proj = this.add.circle(x, y, 3, 0xf6b94e, 1).setDepth(28);
    proj.setStrokeStyle(1, 0x181b27, 1);
    this.enemyProjectilesGroup.add(proj);
    if (proj.body) {
      proj.body.setAllowGravity(false);
      proj.body.setVelocityX(vx);
    }
    this.time.delayedCall(2200, () => {
      if (proj.active) {
        proj.destroy();
      }
    });
  }

  applyPlayerDamage(enemySprite = null) {
    const result = resolvePlayerHit(this.combatState, this.itemState);
    if (result.ignored) {
      return;
    }

    this.combatState = result.combatState;
    this.itemState = result.itemState;
    this.stageFlow = { ...this.stageFlow, lives: this.combatState.lives };
    this.persistVitalsIfChanged();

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
    this.damageEnemiesOnBlock(chosenEntry.sprite);

    if (result.action === 'break') {
      const broken = recordBlockBroken(this.stageFlow);
      this.stageFlow = broken.state;
      this.points += broken.pointsAdded;
      if (this.retroAudio) {
        this.retroAudio.playSfx('item-impacto-bloco2');
      }
      this.particles.emitBlockShatter(
        chosenEntry.sprite.texture?.key || 'bloco-comum',
        { x: chosenEntry.sprite.x, y: chosenEntry.sprite.y },
        { visualComfort: this.prefs.confortoVisual }
      );
      chosenEntry.sprite.destroy();
    } else if (result.action === 'spawn') {
      chosenEntry.sprite.setTexture('bloco-fixo');
      this.retroAudio?.playSfx('item-impacto-bloco1');
      this.bumpBlock(chosenEntry.sprite);
      this.spawnBlockContent(chosenEntry.sprite, result.content);
    } else {
      this.retroAudio?.playSfx('item-impacto-bloco1');
      this.bumpBlock(chosenEntry.sprite);
    }
  }

  damageEnemiesOnBlock(blockSprite) {
    if (!blockSprite?.body || !this.enemiesGroup) {
      return;
    }
    const blockBody = blockSprite.body;
    const blockLeft = blockBody.left;
    const blockRight = blockBody.right;
    const blockTop = blockBody.top;

    for (const enemySprite of this.enemiesGroup.getChildren()) {
      if (!enemySprite?.active || !enemySprite.body) {
        continue;
      }
      const enemyState = enemySprite.getData('enemyState');
      if (!enemyState || enemyState.defeated) {
        continue;
      }

      const eb = enemySprite.body;
      const overlapsX = eb.right > blockLeft && eb.left < blockRight;
      const standingOnTop = eb.bottom >= blockTop - 10 && eb.bottom <= blockTop + 10;
      if (!overlapsX || !standingOnTop) {
        continue;
      }

      const hitResult = resolveKeyProjectileHit(enemyState);
      if (!hitResult.hit) {
        continue;
      }

      enemySprite.setData('enemyState', hitResult.enemyState);
      if (hitResult.defeated) {
        const tracked = recordDefeatedEnemy(
          this.stageFlow,
          enemyState.id,
          hitResult.points
        );
        this.stageFlow = tracked.state;
        this.points += tracked.pointsAdded;
        this.onEnemyDefeated(enemySprite, hitResult.spawnSmallBugs);
      } else {
        enemySprite.body.setVelocityY(-120);
        this.flashEnemyHit(enemySprite);
      }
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

    if (content === 'cafe' || content === 'cracha' || content === 'teclado' || content === 'linha') {
      const isCodeLine = content === 'linha';
      const startY = isCodeLine ? y + 6 : y;
      const item = this.collectiblesGroup.create(x, startY, spriteKey, 0);
      item.setData('kind', isCodeLine ? 'linha-codigo' : content);
      item.setDepth(15);
      item.setScale(1);
      item.body.setSize(16, 16);
      item.body.setOffset(4, 4);

      if (this.anims.exists(spinAnim)) {
        item.play(spinAnim);
      }

      if (isCodeLine) {
        // Sai do bloco e permanece flutuando em tamanho padrão (1.0) até o jogador coletar
        this.tweens.add({
          targets: item,
          y,
          duration: 220,
          ease: 'Back.easeOut',
          onComplete: () => {
            if (!item.active) {
              return;
            }
            this.tweens.add({
              targets: item,
              y: y - 3,
              duration: 450,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut'
            });
          }
        });
      } else {
        this.tweens.add({
          targets: item,
          y: y - 3,
          duration: 450,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
      }
      return;
    }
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
          onComplete: () => {
            if (obj && typeof obj.destroy === 'function') {
              obj.destroy();
            }
          }
        });
      } else {
        obj.destroy();
      }
    }
  }

  findGroundSurfaceY(worldX, startY) {
    if (this.terrainLayer) {
      const maxY = this.parsedMap?.heightPx ?? 240;
      for (let scanY = Math.max(0, Math.floor(startY)); scanY < maxY; scanY += 8) {
        const tile = this.terrainLayer.getTileAtWorldXY(worldX, scanY);
        if (tile && tile.index > 0) {
          return tile.pixelY;
        }
      }
    }
    return Math.min(160, startY + 16);
  }

  spawnVictoryStar(x, y, { onRevealComplete } = {}) {
    this.clearVictoryRays({ immediate: true });
    getSoundEngine().stopMusic({ fadeOutMs: 400 });
    this.retroAudio?.playSfx('item-estrela-surge');

    const notifyComplete = () => {
      if (typeof onRevealComplete === 'function') {
        onRevealComplete();
      }
    };

    const revealStar = () => {
      if (!this.scene?.isActive?.() || this.isTransitioningToMap || !this.collectiblesGroup) {
        notifyComplete();
        return;
      }
      const groundY = this.findGroundSurfaceY(x, y);
      const rays = [];
      const comfort = Boolean(this.prefs?.confortoVisual);

      // Base luminosa atrás da camada do chão (depth 5.5 < terreno 6), ligeiramente abaixo da borda superior da terra
      const baseGlow = this.add
        .ellipse(x, groundY + 4, 38, 9, 0xf6d06b, 1)
        .setAlpha(comfort ? 0.42 : 0)
        .setScale(comfort ? 1 : 0.2, 1)
        .setDepth(5.5);
      rays.push(baseGlow);
      if (!comfort && this.tweens) {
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

      // Conjunto de 5 raios de brilho saindo fluidamente do chão atrás da estrela
      const rayConfigs = [
        { dx: -10, w: 6, h: 86, angle: -0.26, color: 0xfff4c2, baseAlpha: 0.3, dur: 920, delay: 90 },
        { dx: -5, w: 8, h: 102, angle: -0.13, color: 0xf6d06b, baseAlpha: 0.38, dur: 760, delay: 45 },
        { dx: 0, w: 12, h: 118, angle: 0, color: 0xfff4c2, baseAlpha: 0.46, dur: 680, delay: 0 },
        { dx: 5, w: 8, h: 102, angle: 0.13, color: 0xf6d06b, baseAlpha: 0.38, dur: 820, delay: 45 },
        { dx: 10, w: 6, h: 86, angle: 0.26, color: 0xfff4c2, baseAlpha: 0.3, dur: 980, delay: 90 }
      ];

      for (const cfg of rayConfigs) {
        const ray = this.add
          .rectangle(x + cfg.dx, groundY + 4, cfg.w, cfg.h, cfg.color, 1)
          .setOrigin(0.5, 1)
          .setRotation(cfg.angle)
          .setAlpha(comfort ? cfg.baseAlpha : 0)
          .setScale(1, comfort ? 1 : 0.05)
          .setDepth(5.5);
        rays.push(ray);

        if (!comfort && this.tweens) {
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
                alpha: cfg.baseAlpha + 0.24,
                scaleY: 1.16,
                scaleX: 1.22,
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

      const starRestY =
        this.stageId === '2-1'
          ? groundY - 32
          : Math.min(y, groundY - 14);
      const star = this.collectiblesGroup.create(x, starRestY, 'item-estrela', 0);
      star.setData('kind', 'fim-fase');
      star.setDepth(5.8);
      star.body.setSize(18, 18);
      star.body.setOffset(3, 3);

      if (this.anims.exists('item-estrela-spin')) {
        star.play('item-estrela-spin');
      }

      if (!comfort && this.tweens) {
        star.y = groundY + 4;
        this.tweens.add({
          targets: star,
          y: starRestY,
          duration: 460,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            if (!star.active) {
              notifyComplete();
              return;
            }
            star.setDepth(18);
            this.tweens.add({
              targets: star,
              y: starRestY - 10,
              duration: 500,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut'
            });
            notifyComplete();
          }
        });
      } else {
        star.setDepth(18);
        if (this.time?.delayedCall) {
          this.time.delayedCall(320, notifyComplete);
        } else {
          notifyComplete();
        }
      }
    };

    if (this.time?.delayedCall) {
      this.time.delayedCall(180, revealStar);
    } else {
      revealStar();
    }
  }

  triggerVictoryCelebration(x, y) {
    if (this.celebrating) {
      return;
    }
    this.celebrating = true;

    getSoundEngine().playMusic('chorus-fim-fase', { loop: false, restart: true, fadeInMs: 0 });
    this.particles.emit(
      'item-collect',
      { x, y },
      { visualComfort: this.prefs.confortoVisual }
    );

    const startCelebration = () => {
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
    };

    if (this.isPlayerSolidlyGrounded()) {
      startCelebration();
    } else {
      // Se pegou a estrela ainda no ar, deixa o personagem cair até o chão antes de comemorar
      this.waitingForVictoryLanding = true;
      this.pendingVictorySequence = startCelebration;
    }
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
        line.setScale(1);
        line.setDepth(14);
        line.body.setSize(16, 16);
        line.body.setOffset(4, 4);
        if (this.anims.exists('item-codigo-spin')) {
          line.play('item-codigo-spin');
        }
      }
    }

    if (Array.isArray(parsed.pendrives)) {
      const savedSlots = new Set(
        getGlobalStagePendrives(this.globalPlayerState, this.stageId)
      );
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
      this.pendingEndStar = {
        x: parsed.end.x + 8,
        y: parsed.end.y + 2
      };
      this.endStarSpawned = false;
    }
  }

  checkEndStarReveal() {
    if (this.endStarSpawned || !this.pendingEndStar || !this.player?.sprite) {
      return;
    }
    const cam = this.cameras?.main;
    const isFramedInView = cam
      ? this.pendingEndStar.x <= cam.scrollX + cam.width - 56 &&
        this.pendingEndStar.x >= cam.scrollX + 32
      : this.player.sprite.x >= this.pendingEndStar.x - 104;
    if (isFramedInView) {
      this.endStarSpawned = true;
      this.startEndStarRevealCutscene(this.pendingEndStar.x, this.pendingEndStar.y);
    }
  }

  startEndStarRevealCutscene(starX, starY) {
    this.endStarCutscene = {
      starX,
      starY,
      readyToRelease: false
    };

    if (this.player?.body) {
      this.player.body.setVelocityX(0);
    }

    const cam = this.cameras?.main;
    const comfort = Boolean(this.prefs?.confortoVisual);
    if (cam && this.player?.sprite) {
      const worldW = this.parsedMap?.widthPx || cam.getBounds()?.width || cam.width;
      const maxScrollX = Math.max(0, worldW - cam.width);
      const midX = (this.player.sprite.x + starX) / 2;
      const targetScrollX = Math.max(0, Math.min(maxScrollX, midX - cam.width / 2));

      cam.stopFollow();
      if (!comfort && this.tweens) {
        this.tweens.add({
          targets: cam,
          scrollX: targetScrollX,
          duration: 450,
          ease: 'Cubic.easeInOut'
        });
      } else {
        cam.scrollX = targetScrollX;
      }
    }

    this.spawnVictoryStar(starX, starY, {
      onRevealComplete: () => {
        if (!this.endStarCutscene) {
          return;
        }
        this.endStarCutscene.readyToRelease = true;
        if (this.player?.body?.blocked?.down) {
          this.finishEndStarRevealCutscene();
        }
      }
    });
  }

  finishEndStarRevealCutscene() {
    if (!this.endStarCutscene) {
      return;
    }
    this.endStarCutscene = null;
    if (this.cameras?.main && this.player?.sprite) {
      this.cameras.main.startFollow(this.player.sprite, true, 0.16, 0.16);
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
      this.retroAudio.playSfx('item-impacto-bloco2');
    }
    this.particles.emitBlockShatter(
      blockSprite.texture?.key || 'bloco-comum',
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
    item.setScale(1);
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

  retractBossLockVisuals() {
    if (!this.bossLockVisuals) {
      return;
    }
    const items = this.bossLockVisuals;
    this.bossLockVisuals = null;
    for (const obj of items) {
      if (!obj || !obj.active) {
        continue;
      }
      // Atrás do chão (terreno está em depth 6) para deslizar para baixo e sumir naturalmente
      obj.setDepth(5);
      if (this.tweens) {
        this.tweens.add({
          targets: obj,
          y: obj.y + 42,
          duration: 750,
          ease: 'Sine.easeIn',
          onComplete: () => {
            if (obj && typeof obj.destroy === 'function') {
              obj.destroy();
            }
          }
        });
      } else {
        obj.destroy();
      }
    }
  }

  ensureBossLockVisuals() {
    if (this.bossLockVisuals || !this.bossArenaBounds) {
      return;
    }
    const { left, right } = this.bossArenaBounds;
    const floorY = this.bossEntity?.getData('originY') ?? 160;
    const items = [];

    // A placa tem ~31px de largura (scale 0.5): desloca para dentro do chão sólido e fica atrás do terreno (depth 5 < 6)
    const placements = [left + 14, right - 12];
    for (const signX of placements) {
      const sign = this.add
        .image(signX, floorY + 3, 'item-bloqueio')
        .setOrigin(0.5, 1)
        .setScale(0.5)
        .setDepth(5);
      items.push(sign);
    }

    this.bossLockVisuals = items;
  }

  getBossFightTargetScrollX() {
    if (!this.player?.sprite || !this.bossEntity?.active) {
      return null;
    }
    const camW = this.cameras?.main?.width ?? 320;
    const maxScrollX = Math.max(0, (this.parsedMap?.widthPx ?? 320) - camW);
    const midX = (this.player.sprite.x + this.bossEntity.x) / 2;
    return Math.max(0, Math.min(maxScrollX, midX - camW / 2));
  }

  enforceBossArenaLock() {
    if (
      !this.bossArenaBounds ||
      !this.bossEntity ||
      !this.bossEntity.active ||
      this.bossEntity.getData('enemyState')?.defeated ||
      !this.player?.sprite
    ) {
      return;
    }

    const { left, right } = this.bossArenaBounds;
    const px = this.player.sprite.x;

    // Só ativa quando o jogador ultrapassar completamente a placa de entrada (~right edge em left + 30)
    if (!this.bossArenaActive && px >= left + 36 && px <= right - 12) {
      this.bossArenaActive = true;
      this.ensureBossLockVisuals();
      if (this.bossEntity.getData('bossIntroPhase') === 'waiting') {
        const cam = this.cameras?.main;
        const camW = cam?.width ?? 320;
        const maxScrollX = Math.max(0, (this.parsedMap?.widthPx ?? 320) - camW);
        const targetScrollX = Math.max(0, Math.min(maxScrollX, px - 42));
        const dropX = Math.max(left + 64, Math.min(targetScrollX + camW - 36, right - 28));

        const launchBossDrop = () => {
          if (!this.bossEntity || !this.bossEntity.active) {
            this.bossIntroCutscene = false;
            return;
          }
          this.bossEntity.setPosition(dropX, -48);
          this.bossEntity.setVisible(true);
          this.bossEntity.body.enable = true;
          this.bossEntity.body.setAllowGravity(true);
          this.bossEntity.body.setVelocity(0, 150);
          this.bossEntity.setData('dir', -1);
          this.bossEntity.setData('bossIntroPhase', 'falling');
          if (this.anims.exists('chefe-erro-sintaxe-fechado')) {
            this.bossEntity.play('chefe-erro-sintaxe-fechado', true);
          }
        };

        this.bossIntroCutscene = true;
        this.player.body.setVelocityX(0);
        this.player.facingRight = true;
        this.player.sprite.setFlipX(false);
        this.player.playBaseAnim('professor-idle');

        if (cam && this.tweens) {
          cam.stopFollow();
          this.tweens.add({
            targets: cam,
            scrollX: targetScrollX,
            duration: 550,
            ease: 'Sine.easeInOut',
            onComplete: launchBossDrop
          });
        } else {
          launchBossDrop();
        }
      }
    }

    if (!this.bossArenaActive) {
      return;
    }

    if (this.bossLockVisuals && !this.prefs?.confortoVisual) {
      const pulse = 0.85 + 0.15 * Math.sin(this.parallaxElapsedS * 5);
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

    // Mantém professor e chefão sempre enquadrados na mesma tela sem zoom
    if (this.bossDualCameraActive && !this.bossIntroCutscene) {
      const bossDx = this.player.sprite.x - this.bossEntity.x;
      const maxSeparation = 236;
      if (Math.abs(bossDx) > maxSeparation) {
        const pullDir = bossDx > 0 ? 1 : -1;
        this.bossEntity.x += pullDir * Math.min(Math.abs(bossDx) - maxSeparation, 2.2);
      }
      const targetScrollX = this.getBossFightTargetScrollX();
      const cam = this.cameras?.main;
      if (cam && targetScrollX !== null) {
        cam.scrollX += (targetScrollX - cam.scrollX) * 0.12;
      }
    }
  }

  spawnGhostAscent(x, startY, { onComplete, delayMs = 0, emerging = false } = {}) {
    const launch = () => {
      if (!this.textures.exists('professor-fantasma')) {
        if (typeof onComplete === 'function') {
          onComplete();
        }
        return;
      }
      const ghost = this.add
        .sprite(x, startY, 'professor-fantasma', 0)
        .setOrigin(0.5, 1)
        .setDepth(28)
        .setAlpha(emerging ? 0 : 0.92)
        .setScale(emerging ? 0.35 : 1);
      if (this.player && !this.player.facingRight) {
        ghost.setFlipX(true);
      }
      if (this.anims.exists('professor-fantasma-subir')) {
        ghost.play('professor-fantasma-subir');
      }

      const topY = (this.cameras?.main?.scrollY ?? 0) - 52;
      const done = () => {
        if (ghost && ghost.active) {
          ghost.destroy();
        }
        if (typeof onComplete === 'function') {
          onComplete();
        }
      };

      const startRise = () => {
        if (!ghost || !ghost.active) {
          done();
          return;
        }
        if (this.tweens) {
          this.tweens.add({
            targets: ghost,
            y: topY,
            duration: 1400,
            ease: 'Sine.easeIn',
            onComplete: done
          });
          if (!this.prefs?.confortoVisual) {
            this.tweens.add({
              targets: ghost,
              x: x + 6,
              duration: 380,
              yoyo: true,
              repeat: 3,
              ease: 'Sine.easeInOut'
            });
          }
        } else {
          done();
        }
      };

      if (emerging && this.tweens) {
        // Primeiro surge saindo do corpo deitado (escala e transparência suaves), depois sobe
        this.tweens.add({
          targets: ghost,
          y: startY - 12,
          scaleX: 1,
          scaleY: 1,
          alpha: 0.92,
          duration: 380,
          ease: 'Sine.easeOut',
          onComplete: startRise
        });
      } else {
        startRise();
      }
    };

    if (delayMs > 0) {
      this.time.delayedCall(delayMs, launch);
    } else {
      launch();
    }
  }

  runBodyLieDownThenGhost(onComplete) {
    let started = false;
    const launchGhost = () => {
      if (started) {
        return;
      }
      started = true;
      // Fica 1 segundo inteiro deitado no chão antes do fantasma sair do corpo
      this.spawnGhostAscent(this.player.sprite.x, this.player.sprite.y - 2, {
        delayMs: 1000,
        emerging: true,
        onComplete
      });
    };

    if (this.player?.sprite?.once) {
      this.player.sprite.once('animationcomplete-professor-die', launchGhost);
    }
    // Segurança caso o evento não dispare
    this.time.delayedCall(1200, launchGhost);
  }

  resetBossEncounter() {
    this.bossArenaActive = false;
    this.bossIntroCutscene = false;
    this.bossDualCameraActive = false;

    if (this.bossEntity && this.bossEntity.active) {
      const originX = this.bossEntity.getData('originX') ?? this.bossEntity.x;
      const originY = this.bossEntity.getData('originY') ?? 160;
      const prevEnemyState = this.bossEntity.getData('enemyState');
      const freshBossState = createSyntaxBossState();

      this.bossEntity.setData('bossState', freshBossState);
      this.bossEntity.setData(
        'enemyState',
        createEnemyState({
          id: prevEnemyState?.id,
          type: 'chefe-teste',
          clawsRaised: false,
          vulnerable: false
        })
      );
      this.bossEntity.setData('bossIntroPhase', 'waiting');
      this.bossEntity.setData('bossWaitTimer', 0);
      this.bossEntity.setData('dir', -1);
      this.bossEntity.setData('chasing', false);
      this.bossEntity.setPosition(originX, -48);
      this.bossEntity.setVisible(false);
      if (this.bossEntity.body) {
        this.bossEntity.body.setVelocity(0, 0);
        this.bossEntity.body.enable = false;
      }
      if (this.anims.exists('chefe-erro-sintaxe-fechado')) {
        this.bossEntity.play('chefe-erro-sintaxe-fechado', true);
      }

      this.bossArenaBounds = computeBossArenaBounds(originX, {
        hasSolidFloorAt: (probeX) => this.hasSolidFloorAt(probeX, originY + 6),
        worldWidth: this.parsedMap?.widthPx ?? null
      });
    }

    this.clearBossLockVisuals();
    this.ensureBossLockVisuals();
    if (this.cameras?.main && this.player?.sprite) {
      this.cameras.main.startFollow(this.player.sprite, true, 0.16, 0.16);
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
    this.runBodyLieDownThenGhost(() => {
      if (this.stageCompleted) {
        return;
      }
      this.stageFlow = respawnAtCheckpoint(this.stageFlow);
      this.resetBossEncounter();
      this.respawnMissingEnemies();
      const pos = getActiveRespawnPosition(this.stageFlow);
      this.syncChunksAroundX(pos.x);
      this.player.body.setAllowGravity(true);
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
    if (this.healthHud) {
      this.healthHud.update({
        hp: 0,
        maxHp: this.combatState.maxHp,
        lives: 0,
        codeLines: this.stageFlow.codeLines
      });
    }
    this.showFloatingBanner('GAME OVER');
    this.runBodyLieDownThenGhost(() => {
      this.openGameOver();
    });
  }

  openGameOver() {
    if (this.isTransitioningToMap) {
      return;
    }
    this.isTransitioningToMap = true;
    this.persistVitalsIfChanged();
    if (this.player?.body) {
      this.player.body.setAllowGravity(false);
      this.player.body.setVelocity(0, 0);
    }
    if (this.physics?.world) {
      this.physics.world.pause();
    }
    if (this.summaryOverlay) {
      this.summaryOverlay.hide();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
    if (this.worldMapOverlay) {
      this.worldMapOverlay.hide();
    }
    playIrisClose({
      getCenter: () => this.getPlayerViewportCenter(),
      durationMs: 420,
      onComplete: () => {
        this.scene.start('GameOverScene', { stageId: this.stageId });
      }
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

    this.retroAudio?.playSfx('guanabara-morrer');
    this.stageFlow = respawnAtCheckpoint(this.stageFlow);
    this.respawnMissingEnemies();
    const pos = getActiveRespawnPosition(this.stageFlow);
    this.syncChunksAroundX(pos.x);
    this.player.respawn(pos.x, pos.y);
    this.showFloatingBanner('TEMPO ESGOTADO!');
  }

  restartStage({ restoreVitals = false } = {}) {
    this.stageCompleted = false;
    this.isDying = false;
    this.pauseState = createPauseState();
    this.wasPhysicsPaused = false;
    if (this.summaryOverlay) {
      this.summaryOverlay.hide();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
    if (restoreVitals) {
      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      const saved = saveGlobalPlayerState(storage, {
        ...this.globalPlayerState,
        lives: 4,
        hp: 100
      });
      this.globalPlayerState = saved.state;
      this.skipPersistOnCleanup = true;
    }
    if (this.scene && typeof this.scene.restart === 'function') {
      this.scene.restart({ stageId: this.stageId, irisOpen: true });
    }
  }

  getDisplayedPendriveCount() {
    const saved = getGlobalStagePendrives(this.globalPlayerState, this.stageId);
    const union = new Set([...saved, ...this.pendingPendriveSlots]);
    return union.size;
  }

  getPlayerViewportCenter() {
    const cam = this.cameras?.main;
    const rawX = this.player?.sprite?.x ?? 0;
    const minX = cam?.worldView?.x ?? 0;
    const maxX = minX + (cam?.worldView?.width ?? 320);
    const px = Math.max(minX, Math.min(maxX, rawX));
    const py = (this.player?.sprite?.y ?? 0) - 12;
    return getPhaserPointViewportCenter(this, px, py);
  }

  buildGlobalStateSig(state) {
    const pdKey = JSON.stringify(state?.pendrivesByStage || {});
    const spKey = JSON.stringify(state?.collectedSpecialItems || []);
    return `${state.lives}|${state.hp}|${state.codeLines}|${state.score}|${state.hasBadge}|${state.keyboardAmmo}|${state.collectedItemsCount}|${pdKey}|${spKey}`;
  }

  persistVitalsIfChanged() {
    if (this.skipPersistOnCleanup || !this.combatState || !this.stageFlow) {
      return;
    }
    const lives = this.combatState.lives;
    const hp = Math.round(this.combatState.hp);
    const codeLines = this.stageFlow.codeLines;
    const score = Math.max(0, Math.floor(this.points ?? 0));
    const hasBadge = Boolean(this.itemState?.hasBadge);
    const keyboardAmmo = this.itemState?.keyboardAmmo ?? 0;
    const collectedItemsCount = this.collectedItemsCount ?? 0;
    const pendrivesByStage = this.globalPlayerState?.pendrivesByStage || {};
    const collectedSpecialItems = this.globalPlayerState?.collectedSpecialItems || [];
    // Só persiste enquanto o jogador ainda tem vida ativa (evita gravar estado de Game Over)
    if (lives < 1 || hp < 1) {
      return;
    }
    const nextSnapshot = {
      ...this.globalPlayerState,
      lives,
      hp,
      codeLines,
      score,
      hasBadge,
      keyboardAmmo,
      collectedItemsCount,
      pendrivesByStage,
      collectedSpecialItems
    };
    const sig = this.buildGlobalStateSig(nextSnapshot);
    if (sig === this.lastSavedVitalsSig) {
      return;
    }
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const savedGlobal = saveGlobalPlayerState(storage, nextSnapshot);
    this.globalPlayerState = savedGlobal.state;
    this.lastSavedVitalsSig = sig;
  }

  openWorldMap() {
    if (this.isTransitioningToMap) {
      return;
    }
    this.isTransitioningToMap = true;
    this.persistVitalsIfChanged();
    if (this.player?.body) {
      this.player.body.setAllowGravity(false);
      this.player.body.setVelocity(0, 0);
    }
    if (this.physics?.world) {
      this.physics.world.pause();
    }
    if (this.summaryOverlay) {
      this.summaryOverlay.hide();
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }
    if (this.worldMapOverlay) {
      this.worldMapOverlay.hide();
    }
    const returnNode = getTrailNodeIndexForStage(this.stageId);
    playIrisClose({
      getCenter: () => this.getPlayerViewportCenter(),
      durationMs: 420,
      onComplete: () => {
        this.scene.start('WorldMapScene', { node: returnNode, irisOpen: true });
      }
    });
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
    this.clearVictoryRays();
    if (getSoundEngine().currentTrackId !== 'chorus-fim-fase') {
      getSoundEngine().playMusic('chorus-fim-fase', {
        loop: false,
        restart: true,
        fadeInMs: 0
      });
    }
    if (this.pauseOverlay) {
      this.pauseOverlay.update({ visible: false });
    }

    const score = calculateStageScore(this.stageFlow.stats);
    // Mantém a pontuação global acumulada, somando apenas o bônus de tempo desta fase
    this.points += score.timeBonusPoints || 0;
    this.persistVitalsIfChanged();

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const committed = commitStageCompletion(storage, this.saveState, {
      stageId: this.stageId,
      score: this.points,
      collectedSlots: Array.from(this.pendingPendriveSlots),
      lives: this.combatState.lives,
      hp: this.combatState.hp,
      codeLines: this.stageFlow.codeLines
    });
    this.saveState = committed.save;
    const savedCount = getGlobalStagePendrives(
      this.globalPlayerState,
      this.stageId
    ).length;

    if (this.healthHud) {
      this.healthHud.update({
        hp: this.combatState.hp,
        maxHp: this.combatState.maxHp,
        lives: this.combatState.lives,
        codeLines: this.stageFlow.codeLines,
        pendrivesCount: savedCount,
        points: this.points,
        remainingSeconds: this.stageFlow.remainingSeconds,
        comboCount: this.combatState.comboCount,
        coffeeActive: this.player.coffeeActive,
        coffeeTimer: this.player.coffeeTimer,
        keyboardAmmo: this.itemState.keyboardAmmo
      });
    }

    const returnToMap = () => {
      if (this.stageCompleted) {
        this.openWorldMap();
      }
    };

    const startVictorySequence = () => {
      this.player.facingRight = true;
      this.player.sprite.setFlipX(false);
      this.player.body.setVelocity(0, 0);
      this.player.triggerCelebrate();
      this.player.playExtraAnim('professor-celebrate');
      this.physics.world.pause();

      this.showFloatingBanner(`FASE ${this.stageId} CONCLUÍDA!`);

      // Cumprimento vulcano (~0,57s) + 1s aguardando -> depois sai andando para fora do cenário
      this.time.delayedCall(1550, () => {
        if (!this.stageCompleted || !this.player?.sprite) {
          return;
        }
        this.player.facingRight = true;
        this.player.sprite.setFlipX(false);
        this.player.playBaseAnim('professor-walk');

        const camRight = (this.cameras?.main?.scrollX ?? 0) + (this.cameras?.main?.width ?? 320);
        const exitX = Math.max(camRight + 40, (this.parsedMap?.widthPx ?? 0) + 40);
        const dist = Math.max(64, exitX - this.player.sprite.x);
        const durationMs = Math.max(1000, Math.min(2600, Math.round((dist / 78) * 1000)));

        if (this.tweens) {
          this.tweens.add({
            targets: this.player.sprite,
            x: exitX,
            duration: durationMs,
            ease: 'Linear'
          });
          // Começa a fechar a íris enquanto o professor ainda está saindo da tela
          const irisLeadMs = Math.max(0, Math.round(durationMs * 0.52));
          this.time.delayedCall(irisLeadMs, returnToMap);
        } else {
          returnToMap();
        }
      });
    };

    if (this.isPlayerSolidlyGrounded()) {
      startVictorySequence();
    } else {
      // Se pegou a estrela pulando, deixa o pulo terminar até o chão antes de comemorar
      this.player.body.setAllowGravity(true);
      this.waitingForVictoryLanding = true;
      this.pendingVictorySequence = startVictorySequence;
    }
  }

  isPlayerSolidlyGrounded() {
    if (!this.player?.body) {
      return true;
    }
    const body = this.player.body;
    if (body.velocity.y < -1) {
      return false;
    }
    const hasSupport = Boolean(body.blocked.down || body.touching.down);
    if (!hasSupport) {
      return false;
    }
    return this.hasSolidFloorAt(this.player.sprite.x, body.bottom + 3);
  }

  startStage11IntroDialogue() {
    this.stageIntroDialogue = createDialogueState(STAGE_11_INTRO_DIALOGUE_LINES);
    this.stageDialogueInputTracker = createDialogueInputTracker();
    if (!this.stageIntroDialogue.active || !this.speechBubble) {
      return;
    }
    this.stageDialogueGuardUntilMs = (this.time?.now ?? 0) + 220;
    const anchor = getPhaserPointViewportCenter(
      this,
      this.player.sprite.x,
      this.player.sprite.y - 32
    );
    this.speechBubble.showLine(this.stageIntroDialogue.lines[0], {
      x: anchor.x,
      y: anchor.y,
      mode: 'anchored',
      comfortMode: Boolean(this.prefs?.confortoVisual),
      isContinuation: false
    });
  }

  handleStageIntroDialogueAdvance() {
    if (
      !this.stageIntroDialogue?.active ||
      !this.speechBubble ||
      this.pauseState?.paused
    ) {
      return;
    }
    if ((this.time?.now ?? 0) < this.stageDialogueGuardUntilMs) {
      return;
    }
    this.stageDialogueGuardUntilMs = (this.time?.now ?? 0) + 140;

    if (this.speechBubble.isTyping) {
      this.speechBubble.completeTyping();
      return;
    }

    const res = advanceDialogueState(this.stageIntroDialogue);
    this.stageIntroDialogue = res.state;
    if (res.finished) {
      this.speechBubble.hide();
      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      const updated = addCollectedSpecialItem(
        this.globalPlayerState,
        STAGE_11_INTRO_DIALOGUE_KEY
      );
      const saved = saveGlobalPlayerState(storage, updated);
      this.globalPlayerState = saved.state;
      return;
    }

    const anchor = getPhaserPointViewportCenter(
      this,
      this.player.sprite.x,
      this.player.sprite.y - 32
    );
    this.speechBubble.showLine(
      this.stageIntroDialogue.lines[this.stageIntroDialogue.index],
      {
        x: anchor.x,
        y: anchor.y,
        mode: 'anchored',
        comfortMode: Boolean(this.prefs?.confortoVisual),
        isContinuation: true
      }
    );
  }

  bindStageDialogueKeys() {
    if (typeof window === 'undefined') {
      return;
    }
    this.stageDialogueKeyHandler = (event) => {
      if (!this.stageIntroDialogue?.active || this.pauseState?.paused) {
        return;
      }
      if (
        event.code === 'Enter' ||
        event.code === 'KeyX' ||
        event.code === 'KeyZ' ||
        event.code === 'ArrowLeft' ||
        event.code === 'ArrowRight' ||
        event.code === 'ArrowUp' ||
        event.code === 'ArrowDown' ||
        event.code === 'KeyA' ||
        event.code === 'KeyD' ||
        event.code === 'KeyW' ||
        event.code === 'KeyS'
      ) {
        event.preventDefault();
        this.handleStageIntroDialogueAdvance();
      }
    };
    window.addEventListener('keydown', this.stageDialogueKeyHandler);
  }

  triggerFramboesaDrop() {
    if (this.stageId !== '1-1') {
      this.framboesaTriggered = true;
      return;
    }
    const berryKey = `${this.stageId}:framboesa`;
    if (
      this.framboesaTriggered ||
      hasCollectedSpecialItem(this.globalPlayerState, berryKey)
    ) {
      this.framboesaTriggered = true;
      return;
    }
    this.framboesaTriggered = true;

    const firstTree = this.parsedMap?.scenery?.find(
      (s) => s.sprite === 'arvore-grande' && s.x < 240
    );
    const dropX = firstTree ? firstTree.x - 18 : 108;
    const dropY = 92;

    if (this.textures.exists('item-framboesa')) {
      const berry = this.droppedItemsGroup.create(dropX, dropY, 'item-framboesa', 0);
      berry.setData('kind', 'framboesa');
      // Cai por trás da árvore grande (enfeite está em depth 2)
      berry.setDepth(1);
      berry.setBounce(0.35);
      berry.body.setSize(18, 18);
      berry.body.setOffset(3, 3);
      berry.body.setVelocity(0, 40);
      if (this.anims.exists('item-framboesa-spin')) {
        berry.play('item-framboesa-spin');
      }
      this.framboesaBerry = berry;
    }

    if (this.stage11MusicPendingAfterFramboesa && !this.framboesaBerry) {
      this.stage11FramboesaLanded = true;
      this.scheduleStage11MusicAfterFramboesa();
    }

    this.framboesaFreezeTimer = 2.0;

    // Exclamação de surpresa acima da cabeça do professor, sumindo em 2 segundos
    this.retroAudio?.playSfx('guanabara-surpresa');
    const excl = this.add
      .text(this.player.sprite.x, this.player.sprite.y - 38, '!', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '10px',
        color: '#f6b94e',
        stroke: '#181b27',
        strokeThickness: 3
      })
      .setOrigin(0.5, 1)
      .setDepth(30);
    this.framboesaExclamation = excl;

    this.time.delayedCall(2000, () => {
      if (excl && excl.active) {
        excl.destroy();
      }
      if (this.framboesaExclamation === excl) {
        this.framboesaExclamation = null;
      }
    });
  }

  checkStage11FramboesaMusicTrigger() {
    if (
      !this.stage11MusicPendingAfterFramboesa ||
      !this.framboesaTriggered ||
      this.stage11FramboesaLanded
    ) {
      return;
    }
    const berry = this.framboesaBerry;
    const landed =
      !berry?.active ||
      Boolean(berry.body?.blocked?.down || berry.body?.touching?.down);
    if (!landed) {
      return;
    }
    this.stage11FramboesaLanded = true;
    this.scheduleStage11MusicAfterFramboesa();
  }

  scheduleStage11MusicAfterFramboesa() {
    if (
      !this.stage11MusicPendingAfterFramboesa ||
      this.stage11MusicTimer ||
      !this.stageMusicTrackId
    ) {
      return;
    }
    this.stage11MusicTimer = this.time.delayedCall(
      STAGE_11_FRAMBOESA_MUSIC_DELAY_MS,
      () => {
        this.stage11MusicTimer = null;
        if (!this.stage11MusicPendingAfterFramboesa || !this.stageMusicTrackId) {
          return;
        }
        this.stage11MusicPendingAfterFramboesa = false;
        getSoundEngine().playMusic(this.stageMusicTrackId, {
          loop: true,
          fadeInMs: 0
        });
      }
    );
  }

  handleCollectible(_playerSprite, itemSprite) {
    const kind = itemSprite.getData('kind');
    if (kind === 'framboesa') {
      const ix = itemSprite.x;
      const iy = itemSprite.y;
      itemSprite.destroy();
      this.globalPlayerState = addCollectedSpecialItem(
        this.globalPlayerState,
        `${this.stageId}:framboesa`
      );
      this.points += 1000;
      this.persistVitalsIfChanged();
      if (this.retroAudio) {
        this.retroAudio.playSfx('item-pendrive');
      }
      this.particles.emit(
        'item-collect',
        { x: ix, y: iy },
        { visualComfort: this.prefs.confortoVisual }
      );
      this.showFloatingBanner('+1000 PTS!');
      return;
    }
    if (kind === 'ponto-retorno') {
      const cp = activateCheckpoint(this.stageFlow, {
        x: itemSprite.x,
        y: itemSprite.y - 4
      });
      this.stageFlow = cp.state;
      if (cp.activated) {
        if (this.retroAudio) {
          this.retroAudio.playSfx('item-bandeira-fase');
        }
        this.particles.emit(
          'item-collect',
          { x: itemSprite.x + 6, y: itemSprite.y - 30 },
          { visualComfort: this.prefs.confortoVisual }
        );
        this.showFloatingBanner('PONTO DE RETORNO!');
        const cpGroundY = this.findGroundSurfaceY(itemSprite.x, itemSprite.y - 8);
        playCheckpointLightBurst(this, itemSprite.x, cpGroundY, {
          comfortMode: Boolean(this.prefs?.confortoVisual)
        });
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
        this.globalPlayerState = recordGlobalStagePendrive(
          this.globalPlayerState,
          this.stageId,
          slot
        );
        this.cachedPendriveCount = this.getDisplayedPendriveCount();
      }
      const pdRes = recordPendriveCollected(this.stageFlow);
      this.stageFlow = pdRes.state;
      this.points += pdRes.pointsAdded;
      this.retroAudio?.playSfx('item-pendrive');
      this.persistVitalsIfChanged();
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
      this.retroAudio?.playSfx('item-codigo');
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

    if (kind === 'cafe' || kind === 'cracha' || kind === 'teclado') {
      this.retroAudio?.playSfx(`item-${kind}`);
    }

    this.itemState = collected.itemState;
    this.player.setMovementState(collected.movementState);
    this.points += collected.bonusPoints;
    this.collectedItemsCount = (this.collectedItemsCount ?? 0) + 1;
    if (collected.healAmount > 0) {
      this.combatState = {
        ...this.combatState,
        hp: Math.min(
          this.combatState.maxHp,
          this.combatState.hp + collected.healAmount
        )
      };
    }
    this.persistVitalsIfChanged();

    this.particles.emit(
      'item-collect',
      { x: itemSprite.x, y: itemSprite.y },
      { visualComfort: this.prefs.confortoVisual }
    );

    itemSprite.destroy();
  }

  checkBoundsAndEnd() {
    if (this.isTransitioningToMap) {
      return;
    }
    const fellInPit = this.player.sprite.y > this.parsedMap.heightPx + 32;
    if (fellInPit) {
      if (this.isDying) {
        return;
      }
      this.isDying = true;
      const fallX = this.player.sprite.x;
      const bottomY =
        (this.cameras?.main?.scrollY ?? 0) + (this.cameras?.main?.height ?? 180) + 16;

      this.player.isDying = true;
      this.player.body.setAllowGravity(false);
      this.player.body.setVelocity(0, 0);

      const pitResult = resolvePitFall(this.combatState, this.itemState);
      this.combatState = pitResult.combatState;
      this.itemState = pitResult.itemState;
      this.stageFlow = { ...this.stageFlow, lives: this.combatState.lives };
      this.retroAudio?.playSfx('guanabara-morrer');

      if (this.healthHud) {
        this.healthHud.update({
          hp: 0,
          maxHp: this.combatState.maxHp,
          lives: this.combatState.lives,
          codeLines: this.stageFlow.codeLines
        });
      }
      this.showFloatingBanner(pitResult.stageReset ? 'GAME OVER' : '-1 VIDA!');

      // Ao cair no buraco, a cópia fantasma surge exatamente no ponto em que caiu e sobe até sumir da tela
      this.spawnGhostAscent(fallX, bottomY, {
        delayMs: 0,
        onComplete: () => {
          if (pitResult.stageReset) {
            this.openGameOver();
            return;
          }
          this.stageFlow = respawnAtCheckpoint(this.stageFlow);
          this.resetBossEncounter();
          this.respawnMissingEnemies();
          const pos = getActiveRespawnPosition(this.stageFlow);
          this.syncChunksAroundX(pos.x);
          this.player.body.setAllowGravity(true);
          this.player.isDying = false;
          this.player.respawn(pos.x, pos.y);
          this.isDying = false;
        }
      });
      return;
    }

    if (this.player.sprite.x <= -12 && !this.bossArenaActive) {
      this.openWorldMap();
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
    this.persistVitalsIfChanged();
    if (typeof document !== 'undefined' && this.onVisibilityChange) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined' && this.onWindowBlur) {
      window.removeEventListener('blur', this.onWindowBlur);
    }
    this.clearBossLockVisuals();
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
    if (this.onWorldStep && this.physics?.world) {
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
    this.stage11MusicPendingAfterFramboesa = false;
    if (this.stage11MusicTimer) {
      this.stage11MusicTimer.remove(false);
      this.stage11MusicTimer = null;
    }
    const activeTrack = getSoundEngine().currentTrackId;
    if (
      (this.stageMusicTrackId && activeTrack === this.stageMusicTrackId) ||
      activeTrack === 'chorus-fim-fase'
    ) {
      getSoundEngine().stopMusic({ fadeOutMs: 250 });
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
    if (this.stageDialogueKeyHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.stageDialogueKeyHandler);
      this.stageDialogueKeyHandler = null;
    }
    if (this.speechBubble) {
      this.speechBubble.destroy();
      this.speechBubble = null;
    }
    if (this.waterfallLayer) {
      this.waterfallLayer.destroy();
      this.waterfallLayer = null;
    }
    if (Array.isArray(this.bgMountains)) {
      for (const img of this.bgMountains) {
        img.destroy();
      }
      this.bgMountains = [];
    }
  }
}
