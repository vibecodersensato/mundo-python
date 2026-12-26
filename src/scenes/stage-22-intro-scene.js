import Phaser from 'phaser';
import { RetroAudio } from '../audio/retro-audio.js';
import { InputManager } from '../input/input-manager.js';
import {
  BRIDGE_INTRO_LAYOUT,
  BRIDGE_INTRO_PHASES,
  createBridgeIntroState,
  stepBridgeIntro,
  triggerBridgeCollapse,
  triggerDirectWaterPlunge
} from '../logic/bridge-intro.js';
import {
  loadGlobalPlayerState,
  resetGlobalPlayerState,
  setGlobalDevMode
} from '../logic/player-state.js';
import { loadPrefs, savePrefs } from '../logic/prefs.js';
import { clearSaveProgress } from '../logic/save-storage.js';
import {
  createStageIntroState,
  isStageIntroActive,
  STAGE_INTRO_PHASES,
  stepStageIntro
} from '../logic/stage-intro.js';
import { WATERFALL_TEXTURE_KEYS } from '../logic/waterfall-anim.js';
import { ensureAuxTextures } from '../objects/placeholder-textures.js';
import { Player } from '../objects/player.js';
import { WaterfallLayer } from '../objects/waterfall.js';
import { CreditsOverlay } from '../ui/credits-overlay.js';
import { HealthHud } from '../ui/health-hud.js';
import {
  getPhaserPointViewportCenter,
  playIrisClose,
  playIrisOpen
} from '../ui/iris-transition.js';
import { PauseOverlay } from '../ui/pause-overlay.js';

export class Stage22IntroScene extends Phaser.Scene {
  constructor() {
    super('Stage22IntroScene');
    this.introState = null;
    this.stageIntro = null;
    this.waterfallLayer = null;
    this.parallaxSprites = [];
    this.terrainLayer = null;
    this.bridgeLeft = null;
    this.bridgeRight = null;
    this.bridgeLeftBody = null;
    this.bridgeRightBody = null;
    this.player = null;
    this.inputManager = null;
    this.pauseOverlay = null;
    this.creditsOverlay = null;
    this.globalPlayerState = null;
    this.paused = false;
    this.alertText = null;
    this.fxParticles = [];
    this.underwaterCurtain = null;
    this.underwaterBubbles = [];
    this.underwaterUiGroup = [];
    this.healthHud = null;
    this.audio = null;
    this.prefs = null;
    this.creakSfxTimer = 0;
    this.creakSplinterTimer = 0;
    this.isTransitioning = false;
    this.shouldOpenIris = false;
    this.keys = null;
  }

  init(data) {
    this.shouldOpenIris = Boolean(data?.irisOpen);
  }

  create() {
    this.paused = false;
    this.isTransitioning = false;
    this.fxParticles = [];
    this.underwaterBubbles = [];
    this.underwaterUiGroup = [];
    this.creakSfxTimer = 0;
    this.creakSplinterTimer = 0;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    this.prefs = loadPrefs(storage);
    this.globalPlayerState = loadGlobalPlayerState(storage);

    this.audio = new RetroAudio({
      musicVolume: this.prefs.musicVolume,
      sfxVolume: this.prefs.sfxVolume
    });

    this.cameras.main.setBackgroundColor('#0b2847');
    this.cameras.main.setBounds(0, 0, BRIDGE_INTRO_LAYOUT.width, BRIDGE_INTRO_LAYOUT.height);
    this.cameras.main.setScroll(0, 0);
    this.physics.world.setBounds(0, 0, BRIDGE_INTRO_LAYOUT.width, BRIDGE_INTRO_LAYOUT.height + 64);

    ensureAuxTextures(this);

    this.createBackdropAndWaterfall();
    this.createCliffsAndBridges();
    this.createPlayerAndAlert();
    this.createUnderwaterCurtain();

    this.inputManager = new InputManager(this, {
      touchLayout: {
        tamanho: this.prefs.touchTamanho,
        posicao: this.prefs.touchPosicao
      },
      onGamepadDisconnect: () => this.openPause('gamepad-disconnect'),
      onTouchPause: () => this.togglePause()
    });

    this.createPauseAndCreditsOverlays(storage);

    this.healthHud = new HealthHud(this, {
      onTogglePause: () => this.togglePause()
    });
    this.syncHealthHud();

    if (this.input?.keyboard) {
      this.keys = this.input.keyboard.addKeys({
        r: Phaser.Input.Keyboard.KeyCodes.R
      });
    }

    this.introState = createBridgeIntroState();

    if (this.shouldOpenIris) {
      this.time.delayedCall(20, () => {
        playIrisOpen({
          getCenter: () =>
            getPhaserPointViewportCenter(
              this,
              Math.max(24, this.player?.sprite?.x ?? BRIDGE_INTRO_LAYOUT.spawnX),
              (this.player?.sprite?.y ?? BRIDGE_INTRO_LAYOUT.groundY) - 12
            )
        });
      });
    }

    this.events.once('shutdown', () => this.cleanup());
    this.events.once('destroy', () => this.cleanup());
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
        this.replayIntro();
      },
      onResetAllProgress: () => {
        clearSaveProgress(storage);
        this.globalPlayerState = resetGlobalPlayerState(storage);
        this.syncHealthHud();
        this.closePause();
        this.scene.start('RoomZeroScene', { irisOpen: true });
      },
      onToggleComfort: () => {
        this.prefs = savePrefs(storage, {
          ...this.prefs,
          confortoVisual: !this.prefs.confortoVisual
        });
        this.syncPauseUi();
      },
      onChangeTouchLayout: (partial) => {
        this.prefs = savePrefs(storage, { ...this.prefs, ...partial });
        if (this.inputManager) {
          this.inputManager.applyTouchLayout({
            tamanho: this.prefs.touchTamanho,
            posicao: this.prefs.touchPosicao
          });
        }
        this.syncPauseUi();
      },
      onChangeVolumes: (partial) => {
        this.prefs = savePrefs(storage, { ...this.prefs, ...partial });
        this.audio?.setVolumes({
          musicVolume: this.prefs.musicVolume,
          sfxVolume: this.prefs.sfxVolume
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
    if (!this.healthHud || !this.globalPlayerState) {
      return;
    }
    this.healthHud.update({
      hp: this.globalPlayerState.hp,
      maxHp: this.globalPlayerState.maxHp,
      lives: this.globalPlayerState.lives,
      codeLines: this.globalPlayerState.codeLines,
      pendrivesCount: 0,
      points: this.globalPlayerState.points,
      remainingSeconds: 300,
      comboCount: 0,
      coffeeActive: false,
      coffeeTimer: 0,
      keyboardAmmo: this.globalPlayerState.keyboardAmmo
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

  createBackdropAndWaterfall() {
    const layers = [
      { key: WATERFALL_TEXTURE_KEYS.sky, driftSpeed: 0, depth: -6 },
      { key: WATERFALL_TEXTURE_KEYS.clouds, driftSpeed: 4, depth: -5 },
      { key: WATERFALL_TEXTURE_KEYS.mountains, driftSpeed: 0, depth: -4 }
    ];
    this.parallaxSprites = layers.map(({ key, driftSpeed, depth }) => {
      const sprite = this.add
        .tileSprite(0, 0, BRIDGE_INTRO_LAYOUT.width, BRIDGE_INTRO_LAYOUT.height, key)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depth);
      return { sprite, driftSpeed };
    });

    this.add
      .image(-12, 152, WATERFALL_TEXTURE_KEYS.mountainBgA)
      .setOrigin(0, 1)
      .setScale(0.72)
      .setDepth(-2.6);
    this.add
      .image(206, 152, WATERFALL_TEXTURE_KEYS.mountainBgB)
      .setOrigin(0, 1)
      .setScale(0.74)
      .setDepth(-2.6);

    // Grande cachoeira central emoldurada preenchendo todo o abismo
    this.waterfallLayer = new WaterfallLayer(this, {
      width: BRIDGE_INTRO_LAYOUT.width,
      foamBackY: 134,
      foamFrontY: 140,
      foamHeight: 52,
      depthBase: -1.5,
      depthFoamBack: 3.0,
      depthFoamFront: 22.0,
      includeFullBackdrop: false
    });

    this.waterfallLayer.addFramedWaterfall({
      x: -15,
      y: 22,
      waterWidth: 136,
      height: BRIDGE_INTRO_LAYOUT.height - 22,
      depth: -1.5
    });
  }

  createCliffsAndBridges() {
    const cols = 20;
    const rows = 12;
    const data = [];
    for (let r = 0; r < rows; r += 1) {
      const row = [];
      for (let c = 0; c < cols; c += 1) {
        const isCliffCol =
          c < BRIDGE_INTRO_LAYOUT.leftCliffCols || c >= BRIDGE_INTRO_LAYOUT.rightCliffStartCol;
        if (!isCliffCol || r < BRIDGE_INTRO_LAYOUT.groundRow) {
          row.push(-1);
        } else if (r === BRIDGE_INTRO_LAYOUT.groundRow) {
          row.push(c % 4);
        } else {
          row.push(4 + (c % 4));
        }
      }
      data.push(row);
    }

    const map = this.make.tilemap({
      data,
      tileWidth: BRIDGE_INTRO_LAYOUT.tileSize,
      tileHeight: BRIDGE_INTRO_LAYOUT.tileSize
    });
    const tileset = map.addTilesetImage(WATERFALL_TEXTURE_KEYS.tilesetGround);
    this.terrainLayer = map.createLayer(0, tileset, 0, 0);
    if (this.terrainLayer) {
      this.terrainLayer.setDepth(6);
      this.terrainLayer.setCollisionByExclusion([-1]);
    }

    // Pontes no tamanho padrão da fase 2-1 (64×29), separadas sobre o abismo
    const bridgeW = BRIDGE_INTRO_LAYOUT.bridgeWidth;
    const bridgeH = BRIDGE_INTRO_LAYOUT.bridgeHeight;
    const bridgeY = BRIDGE_INTRO_LAYOUT.groundY;

    this.bridgeLeft = this.add
      .image(BRIDGE_INTRO_LAYOUT.bridgeLeftX, bridgeY, WATERFALL_TEXTURE_KEYS.bridgeLeft)
      .setOrigin(0, 0)
      .setDisplaySize(bridgeW, bridgeH)
      .setDepth(6.5);

    this.bridgeRight = this.add
      .image(BRIDGE_INTRO_LAYOUT.bridgeRightX, bridgeY, WATERFALL_TEXTURE_KEYS.bridgeRight)
      .setOrigin(1, 0)
      .setDisplaySize(bridgeW, bridgeH)
      .setDepth(6.5);

    // Colisores estáticos no topo das duas pontes
    this.bridgeLeftBody = this.add.rectangle(
      BRIDGE_INTRO_LAYOUT.bridgeLeftX + bridgeW / 2,
      bridgeY + 5,
      bridgeW,
      10,
      0x000000,
      0
    );
    this.physics.add.existing(this.bridgeLeftBody, true);

    this.bridgeRightBody = this.add.rectangle(
      BRIDGE_INTRO_LAYOUT.bridgeRightX - bridgeW / 2,
      bridgeY + 5,
      bridgeW,
      10,
      0x000000,
      0
    );
    this.physics.add.existing(this.bridgeRightBody, true);
  }

  createPlayerAndAlert() {
    this.stageIntro = createStageIntroState({ targetX: BRIDGE_INTRO_LAYOUT.spawnX });
    this.player = new Player(this, this.stageIntro.startX, BRIDGE_INTRO_LAYOUT.groundY);
    this.player.facingRight = true;
    this.player.sprite.setFlipX(false);
    this.player.body.setAllowGravity(false);
    this.player.body.setVelocity(0, 0);
    this.player.playBaseAnim(
      this.stageIntro.phase === STAGE_INTRO_PHASES.WALK_IN
        ? 'professor-walk'
        : 'professor-celebrate'
    );

    if (this.terrainLayer) {
      this.physics.add.collider(this.player.sprite, this.terrainLayer);
    }

    this.physics.add.collider(this.player.sprite, this.bridgeLeftBody, () => {
      this.handleBridgeStep('left');
    });

    this.physics.add.collider(this.player.sprite, this.bridgeRightBody, () => {
      this.handleBridgeStep('right');
    });

    this.alertText = this.add
      .text(BRIDGE_INTRO_LAYOUT.spawnX, BRIDGE_INTRO_LAYOUT.groundY - 40, '!', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '12px',
        color: '#ffe04b',
        stroke: '#181b27',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(26)
      .setVisible(false);
  }

  handleBridgeStep(side) {
    if (
      this.paused ||
      this.introState?.phase !== BRIDGE_INTRO_PHASES.PLAYABLE ||
      isStageIntroActive(this.stageIntro)
    ) {
      return;
    }

    const standingOnTop =
      this.player.body.blocked.down ||
      this.player.body.touching.down ||
      this.player.sprite.y <= BRIDGE_INTRO_LAYOUT.groundY + 6;
    if (!standingOnTop) {
      return;
    }

    const res = triggerBridgeCollapse(this.introState, side, {
      playerX: this.player.sprite.x,
      playerY: BRIDGE_INTRO_LAYOUT.groundY
    });
    this.introState = res.state;
    this.player.body.setAllowGravity(false);
    this.player.body.setVelocity(0, 0);

    if (side === 'left' && this.bridgeLeftBody?.body) {
      this.bridgeLeftBody.body.enable = false;
    } else if (side === 'right' && this.bridgeRightBody?.body) {
      this.bridgeRightBody.body.enable = false;
    }

    this.processBridgeEvents(res.events);
  }

  createUnderwaterCurtain() {
    this.underwaterCurtain = this.add
      .rectangle(0, 0, BRIDGE_INTRO_LAYOUT.width, BRIDGE_INTRO_LAYOUT.height, 0x0b2847, 1)
      .setOrigin(0, 0)
      .setDepth(30)
      .setAlpha(0);
  }

  getBridgeAnchorX(side) {
    return side === 'right'
      ? BRIDGE_INTRO_LAYOUT.bridgeRightX - BRIDGE_INTRO_LAYOUT.bridgeWidth / 2
      : BRIDGE_INTRO_LAYOUT.bridgeLeftX + BRIDGE_INTRO_LAYOUT.bridgeWidth / 2;
  }

  spawnWoodSplinters(side, count = 8, strong = false) {
    if (this.prefs?.confortoVisual) {
      return;
    }
    const centerX = this.getBridgeAnchorX(side);
    const colors = [0xd6963c, 0xa86c25, 0x7a4917, 0xefbc68];
    for (let i = 0; i < count; i += 1) {
      const vx = (Math.random() - 0.5) * (strong ? 130 : 44);
      const vy = strong ? -40 - Math.random() * 80 : 12 + Math.random() * 30;
      const w = strong ? 3 + Math.floor(Math.random() * 4) : 2 + Math.floor(Math.random() * 2);
      const h = strong ? 2 + Math.floor(Math.random() * 2) : 2;
      const rect = this.add
        .rectangle(
          centerX + (Math.random() - 0.5) * 28,
          BRIDGE_INTRO_LAYOUT.groundY + 4 + Math.random() * 6,
          w,
          h,
          colors[i % colors.length],
          1
        )
        .setDepth(24);
      this.fxParticles.push({
        sprite: rect,
        vx,
        vy,
        gravity: 340,
        life: strong ? 0.9 : 0.45,
        age: 0,
        spin: (Math.random() - 0.5) * 320
      });
    }
  }

  spawnWaterSplash(x) {
    const count = this.prefs?.confortoVisual ? 8 : 22;
    const colors = [0xffffff, 0xdcfcff, 0x7de2ff, 0x3bb5e8];
    const splashX = Number.isFinite(x) ? x : 160;
    for (let i = 0; i < count; i += 1) {
      const spread = (i / Math.max(1, count - 1) - 0.5) * 2;
      const vx = spread * 95 + (Math.random() - 0.5) * 24;
      const vy = -110 - Math.random() * 90;
      const size = 2 + Math.floor(Math.random() * 3);
      const drop = this.add
        .rectangle(
          splashX + spread * 14,
          BRIDGE_INTRO_LAYOUT.waterSurfaceY - 4,
          size,
          size,
          colors[i % colors.length],
          0.95
        )
        .setDepth(25);
      this.fxParticles.push({
        sprite: drop,
        vx,
        vy,
        gravity: 300,
        life: 0.75 + Math.random() * 0.25,
        age: 0,
        spin: 0
      });
    }
  }

  enterUnderwaterStage() {
    if (this.isTransitioning) {
      return;
    }
    this.isTransitioning = true;
    this.closePause();
    this.scene.start('Stage22UnderwaterScene', {
      entryX: this.introState?.playerX ?? 88
    });
  }

  replayIntro() {
    if (this.isTransitioning) {
      return;
    }
    this.closePause();
    this.scene.restart({ irisOpen: false });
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
          Math.max(8, this.player?.sprite?.x ?? 160),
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

  processBridgeEvents(events) {
    const side = this.introState?.triggeredBridge || 'left';
    for (const event of events) {
      if (event === 'bridge_creak_start') {
        this.audio?.playSfx('creak');
        this.spawnWoodSplinters(side, 5, false);
      } else if (event === 'bridge_break') {
        this.audio?.playSfx('block');
        this.spawnWoodSplinters(side, 14, true);
        if (!this.prefs?.confortoVisual) {
          this.cameras.main.shake(180, 0.012);
        }
      } else if (event === 'water_splash') {
        this.audio?.playSfx('splash');
        this.spawnWaterSplash(this.introState.playerX);
        if (!this.prefs?.confortoVisual) {
          this.cameras.main.shake(120, 0.008);
        }
      } else if (event === 'submerged_ready') {
        this.enterUnderwaterStage();
      }
    }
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

    if (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.r)) {
      this.replayIntro();
      return;
    }

    for (const layer of this.parallaxSprites) {
      if (layer.driftSpeed) {
        layer.sprite.tilePositionX += layer.driftSpeed * dt;
      }
    }

    if (this.waterfallLayer) {
      this.waterfallLayer.update(safeDeltaMs, {
        cameraScrollX: 0,
        viewWidth: BRIDGE_INTRO_LAYOUT.width,
        comfortMode: Boolean(this.prefs?.confortoVisual)
      });
    }

    // Entrada padrão de fase: caminha até o ponto inicial no penhasco e libera o controle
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
      }

      this.updateFxParticles(dt);
      return;
    }

    // Controle livre do jogador até pisar em uma das pontes ou mergulhar no abismo
    if (this.introState.phase === BRIDGE_INTRO_PHASES.PLAYABLE) {
      const stepResult = this.player.step(input, dt, {
        hasFloorAhead: true,
        hasFloorUnder: true,
        isDangerousDrop: false
      });
      if (stepResult?.jumped) {
        this.audio?.playSfx('jump');
      }

      // Saída padrão pela borda esquerda volta para o mapa no nó 4 (2-2)
      if (this.player.sprite.x <= -12) {
        this.returnToMap();
        return;
      }

      // Limite direito da tela
      if (this.player.sprite.x > BRIDGE_INTRO_LAYOUT.width - 10) {
        this.player.sprite.x = BRIDGE_INTRO_LAYOUT.width - 10;
        this.player.body.setVelocityX(0);
      }

      // Se pular direto no abismo entre as duas pontes, cai na água sem morrer
      if (this.player.sprite.y >= BRIDGE_INTRO_LAYOUT.waterSurfaceY) {
        const plunge = triggerDirectWaterPlunge(this.introState, {
          playerX: this.player.sprite.x,
          playerY: this.player.sprite.y,
          playerVy: this.player.body.velocity.y
        });
        this.introState = plunge.state;
        this.player.body.setAllowGravity(false);
        this.player.body.setVelocity(0, 0);
        this.processBridgeEvents(plunge.events);
      }

      this.updateFxParticles(dt);
      return;
    }

    // Sequência de quebra da ponte e mergulho
    const step = stepBridgeIntro(this.introState, dt, {
      visualComfort: Boolean(this.prefs?.confortoVisual)
    });
    this.introState = step.state;
    this.processBridgeEvents(step.events);

    if (this.introState.phase === BRIDGE_INTRO_PHASES.CREAK) {
      this.creakSfxTimer += dt;
      this.creakSplinterTimer += dt;
      const side = this.introState.triggeredBridge || 'left';
      if (this.creakSfxTimer >= 0.22) {
        this.creakSfxTimer = 0;
        this.audio?.playSfx('creak');
      }
      if (this.creakSplinterTimer >= 0.14) {
        this.creakSplinterTimer = 0;
        this.spawnWoodSplinters(side, 3, false);
      }
    }

    this.syncCollapseVisuals(dt);
  }

  syncCollapseVisuals(dt) {
    const s = this.introState;

    if (this.bridgeLeft && this.bridgeRight) {
      const leftJitterX = s.triggeredBridge === 'left' ? s.bridgeJitterX : 0;
      const leftJitterY = s.triggeredBridge === 'left' ? s.bridgeJitterY : 0;
      const rightJitterX = s.triggeredBridge === 'right' ? s.bridgeJitterX : 0;
      const rightJitterY = s.triggeredBridge === 'right' ? s.bridgeJitterY : 0;

      this.bridgeLeft.setPosition(
        BRIDGE_INTRO_LAYOUT.bridgeLeftX + leftJitterX,
        BRIDGE_INTRO_LAYOUT.groundY + leftJitterY
      );
      this.bridgeRight.setPosition(
        BRIDGE_INTRO_LAYOUT.bridgeRightX - rightJitterX,
        BRIDGE_INTRO_LAYOUT.groundY + rightJitterY
      );
      this.bridgeLeft.setAngle(s.bridgeLeftAngleDeg);
      this.bridgeRight.setAngle(s.bridgeRightAngleDeg);
    }

    if (this.player) {
      this.player.sprite.setPosition(s.playerX, s.playerY);
      this.player.body.setVelocity(0, 0);

      if (s.phase === BRIDGE_INTRO_PHASES.CREAK) {
        this.player.playExtraAnim('professor-teeter');
      } else if (
        s.phase === BRIDGE_INTRO_PHASES.FALL ||
        s.phase === BRIDGE_INTRO_PHASES.SPLASH
      ) {
        this.player.playBaseAnim('professor-fall');
      }
    }

    if (this.alertText) {
      const showAlert = s.phase === BRIDGE_INTRO_PHASES.CREAK;
      this.alertText.setVisible(showAlert);
      if (showAlert) {
        const bob = Math.sin(s.phaseElapsed * 22) * 2;
        this.alertText.setPosition(s.playerX, s.playerY - 38 + bob);
      }
    }

    if (this.underwaterCurtain) {
      this.underwaterCurtain.setAlpha(s.underwaterFadeAlpha);
    }

    this.updateFxParticles(dt);
  }

  updateFxParticles(dt) {
    for (let i = this.fxParticles.length - 1; i >= 0; i -= 1) {
      const p = this.fxParticles[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.sprite.destroy();
        this.fxParticles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      if (p.spin) {
        p.sprite.angle += p.spin * dt;
      }
      p.sprite.setAlpha(Math.max(0, 1 - p.age / p.life));
    }

    for (const b of this.underwaterBubbles) {
      b.wobblePhase += dt * 3;
      b.sprite.y -= b.speedY * dt;
      b.sprite.x = b.baseX + Math.sin(b.wobblePhase) * 3;
      if (b.sprite.y < -6) {
        b.sprite.y = BRIDGE_INTRO_LAYOUT.height + 6;
      }
    }
  }

  cleanup() {
    if (this.waterfallLayer) {
      this.waterfallLayer.destroy();
      this.waterfallLayer = null;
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
    if (this.healthHud) {
      this.healthHud.destroy();
      this.healthHud = null;
    }
    if (this.audio) {
      this.audio.destroy();
      this.audio = null;
    }
    for (const p of this.fxParticles) {
      p.sprite.destroy();
    }
    this.fxParticles = [];
  }
}
