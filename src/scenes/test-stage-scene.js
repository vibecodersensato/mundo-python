import Phaser from 'phaser';
import { InputManager } from '../input/input-manager.js';
import {
  BLOCK_TYPES,
  createBlockState,
  resolveBlockHit,
  selectHitBlock
} from '../logic/blocks.js';
import {
  applySyntaxBossStomp,
  BOSS_STATES,
  createSyntaxBossState,
  isSyntaxBossVulnerable,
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
import { FIXED_STEP_S } from '../logic/physics.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import { ParticleRenderer } from '../objects/particle-renderer.js';
import { ensureAuxTextures } from '../objects/placeholder-textures.js';
import { Player } from '../objects/player.js';
import { showLoadError } from '../ui/error-overlay.js';
import { NoticeBanner } from '../ui/notice-banner.js';
import { OrientationWatcher } from '../ui/orientation-watcher.js';
import { PauseOverlay } from '../ui/pause-overlay.js';
import { TestHud } from '../ui/test-hud.js';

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
    this.nextDynamicEnemyId = 1000;
    this.runParticleCooldown = 0;
    this.parallaxElapsedS = 0;
    this.celebrating = false;

    this.prefs = loadPrefs(typeof window !== 'undefined' ? window.localStorage : null);
    this.combatState = createCombatState();
    this.itemState = createItemState();
    this.pauseState = createPauseState();
    this.wasPhysicsPaused = false;

    this.physics.world.setBounds(0, 0, parsed.widthPx, parsed.heightPx + 64);
    this.cameras.main.setBounds(0, 0, parsed.widthPx, parsed.heightPx);

    this.createParallax();
    this.terrainLayer = this.createTerrain();
    this.createScenery(parsed.scenery);
    this.platformsGroup = this.createPlatforms(parsed.platforms);
    this.blocksGroup = this.createBlocks(parsed.blocks);
    this.collectiblesGroup = this.physics.add.group({ allowGravity: false });
    this.enemiesGroup = this.physics.add.group();
    this.projectilesGroup = this.physics.add.group({ allowGravity: false });

    this.createEnemies(parsed.enemies);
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
      onTogglePause: () => this.handlePauseToggle()
    });
    this.noticeBanner = new NoticeBanner();
    this.pauseOverlay = new PauseOverlay({
      onResume: () => this.handleResume(),
      onRestart: () => this.scene.restart(),
      onToggleComfort: () => this.toggleVisualComfort(),
      onChangeTouchLayout: (partial) => this.updateTouchLayout(partial)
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
    this.physics.add.collider(this.enemiesGroup, this.blocksGroup);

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
      const dt = typeof delta === 'number' && delta > 0 ? delta : FIXED_STEP_S;
      const input = this.inputManager.sample();
      if (input.pauseJustPressed) {
        this.handlePauseToggle();
      }
      if (isPaused(this.pauseState)) {
        return;
      }

      this.resolvePendingHeadHits();

      if (input.toggleComfortJustPressed) {
        this.toggleVisualComfort();
      }

      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const footY = this.player.body.bottom + 3;
      const floorProbe = {
        hasFloorUnder: this.hasSolidFloorAt(this.player.sprite.x, footY),
        hasFloorAhead:
          moveDir === 0
            ? true
            : this.hasSolidFloorAt(this.player.sprite.x + moveDir * 7, footY)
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
      this.parallaxElapsedS += dt;
      this.stepEnemies(dt);
      this.stepProjectiles();
      this.particles.step(dt);
      this.checkBoundsAndEnd();

      this.hud.update({
        lives: this.combatState.lives,
        points: this.points,
        elapsedSeconds: this.pauseState.elapsedSeconds,
        comboCount: this.combatState.comboCount,
        coffeeActive: this.player.coffeeActive,
        coffeeTimer: this.player.coffeeTimer,
        hasBadge: this.itemState.hasBadge,
        keyboardAmmo: this.itemState.keyboardAmmo,
        visualComfort: this.prefs.confortoVisual
      });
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
    for (const item of this.parallaxSprites) {
      item.sprite.tilePositionX = computeParallaxOffset({
        scrollX,
        elapsedS: this.prefs?.confortoVisual ? 0 : this.parallaxElapsedS,
        factor: item.factor,
        driftSpeed: item.driftSpeed
      });
    }
  }

  handlePauseToggle() {
    this.pauseState = toggleManualPause(this.pauseState);
    this.syncPauseUi();
  }

  applyPauseReason(reason) {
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

    if (this.pauseOverlay) {
      this.pauseOverlay.update({
        visible: paused,
        reason: getPrimaryPauseReason(this.pauseState) || 'manual',
        canResume: canResumeFromButton(this.pauseState),
        prefs: this.prefs
      });
    }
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
    layer.setDepth(5);
    layer.setCollisionByExclusion([-1, 0]);
    return layer;
  }

  createScenery(sceneryList) {
    for (const item of sceneryList) {
      if (!this.textures.exists(item.sprite)) {
        continue;
      }
      const groundOffset = getSceneryGroundOffset(item.sprite);
      this.add
        .image(item.x + 8, item.y + groundOffset, item.sprite)
        .setOrigin(0.5, 1)
        .setDepth(4);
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
      sprite.setDepth(6);
      sprite.refreshBody();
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
      entity.body.setOffset(7, 10);
    } else {
      entity.body.setSize(18, 18);
      entity.body.setOffset(7, 14);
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
    }
    entity.setData('textureKey', textureKey);
    entity.setData('originX', x + 8);
    entity.setData('patrolRange', patrolRange);
    entity.setData('dir', -1);
    entity.setData('speed', ENEMY_SPEED_BY_TYPE[type] || 34);
    entity.setData('guardTimer', 0);

    const initialAnim = isSyntaxBoss
      ? 'chefe-erro-sintaxe-fechado'
      : `${textureKey}-walk`;
    if (this.anims.exists(initialAnim)) {
      entity.play(initialAnim);
    }

    return entity;
  }

  stepEnemies(dt) {
    const children = this.enemiesGroup.getChildren();
    for (const entity of children) {
      if (!entity.active) {
        continue;
      }
      const enemyState = entity.getData('enemyState');
      if (!enemyState || enemyState.defeated) {
        continue;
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

        // Só patrulha quando fechado; abrindo, aberto ou atingido fica firme na arena
        if (nextBoss.phase !== BOSS_STATES.CLOSED) {
          entity.body.setVelocityX(0);
          continue;
        }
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

      if (entity.body.blocked.left) {
        dir = 1;
      } else if (entity.body.blocked.right) {
        dir = -1;
      } else if (entity.x <= originX - patrolRange) {
        dir = 1;
      } else if (entity.x >= originX + patrolRange) {
        dir = -1;
      }

      entity.setData('dir', dir);
      entity.body.setVelocityX(dir * speed);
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
      this.points += result.points;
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
          this.points += bossRes.points;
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
        this.points += result.points;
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

    if (result.stageReset) {
      this.scene.restart();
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
      this.points += result.points;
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
    this.points += 10;
    this.particles.emit(
      'item-collect',
      { x, y },
      { visualComfort: this.prefs.confortoVisual }
    );
    const codeItem = this.add.sprite(x, y, spriteKey, 0).setDepth(15);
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
    star.setData('kind', 'estrela');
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

  handleCollectible(_playerSprite, itemSprite) {
    const kind = itemSprite.getData('kind');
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

      if (pitResult.stageReset) {
        this.scene.restart();
        return;
      }

      this.player.respawn(
        this.parsedMap.start.x + 8,
        this.parsedMap.start.y + 16
      );
      return;
    }

    const reachedEnd =
      this.parsedMap.end && this.player.sprite.x >= this.parsedMap.end.x;
    if (reachedEnd) {
      this.player.respawn(
        this.parsedMap.start.x + 8,
        this.parsedMap.start.y + 16
      );
    }
  }

  cleanup() {
    if (typeof document !== 'undefined' && this.onVisibilityChange) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined' && this.onWindowBlur) {
      window.removeEventListener('blur', this.onWindowBlur);
    }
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
    if (this.pauseOverlay) {
      this.pauseOverlay.destroy();
    }
    if (this.noticeBanner) {
      this.noticeBanner.destroy();
    }
  }
}
