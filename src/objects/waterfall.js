import {
  createWaterfallState,
  stepWaterfallState,
  WATERFALL_ASSET_PATHS,
  WATERFALL_DEFAULTS,
  WATERFALL_TEXTURE_KEYS
} from '../logic/waterfall-anim.js';

export function preloadWaterfallAssets(scene) {
  if (!scene?.load) {
    return;
  }
  const { load } = scene;
  load.image(WATERFALL_TEXTURE_KEYS.base, WATERFALL_ASSET_PATHS.base);
  load.image(WATERFALL_TEXTURE_KEYS.streaks, WATERFALL_ASSET_PATHS.streaks);
  load.image(WATERFALL_TEXTURE_KEYS.column, WATERFALL_ASSET_PATHS.column);
  load.image(WATERFALL_TEXTURE_KEYS.foamBack, WATERFALL_ASSET_PATHS.foamBack);
  load.image(WATERFALL_TEXTURE_KEYS.foamFront, WATERFALL_ASSET_PATHS.foamFront);
  load.image(WATERFALL_TEXTURE_KEYS.sky, WATERFALL_ASSET_PATHS.sky);
  load.image(WATERFALL_TEXTURE_KEYS.clouds, WATERFALL_ASSET_PATHS.clouds);
  load.image(WATERFALL_TEXTURE_KEYS.mountains, WATERFALL_ASSET_PATHS.mountains);
  load.image(WATERFALL_TEXTURE_KEYS.mountainBgA, WATERFALL_ASSET_PATHS.mountainBgA);
  load.image(WATERFALL_TEXTURE_KEYS.mountainBgB, WATERFALL_ASSET_PATHS.mountainBgB);
  load.image(WATERFALL_TEXTURE_KEYS.frameLeft, WATERFALL_ASSET_PATHS.frameLeft);
  load.image(WATERFALL_TEXTURE_KEYS.frameRight, WATERFALL_ASSET_PATHS.frameRight);
  load.image(WATERFALL_TEXTURE_KEYS.bridgeLeft, WATERFALL_ASSET_PATHS.bridgeLeft);
  load.image(WATERFALL_TEXTURE_KEYS.bridgeRight, WATERFALL_ASSET_PATHS.bridgeRight);
  load.image(WATERFALL_TEXTURE_KEYS.platform, WATERFALL_ASSET_PATHS.platform);
  load.image(WATERFALL_TEXTURE_KEYS.tilesetGround, WATERFALL_ASSET_PATHS.tilesetGround);
  load.spritesheet(WATERFALL_TEXTURE_KEYS.crest, WATERFALL_ASSET_PATHS.crest, {
    frameWidth: 24,
    frameHeight: 16
  });
}

export function ensureWaterfallCrestAnimation(scene) {
  if (!scene?.anims || scene.anims.exists('fase2-cachoeira-crista')) {
    return;
  }
  scene.anims.create({
    key: 'fase2-cachoeira-crista',
    frames: scene.anims.generateFrameNumbers(WATERFALL_TEXTURE_KEYS.crest, {
      start: 0,
      end: WATERFALL_DEFAULTS.crestFrames - 1
    }),
    frameRate: WATERFALL_DEFAULTS.crestFps,
    repeat: -1
  });
}

export function createWaterfallColumn(
  scene,
  {
    x,
    y,
    width = 24,
    height = 120,
    depth = 3,
    flipX = false
  } = {}
) {
  ensureWaterfallCrestAnimation(scene);

  const colHeight = Math.max(16, height - 10);
  const column = scene.add
    .tileSprite(x, y + 10, width, colHeight, WATERFALL_TEXTURE_KEYS.column)
    .setOrigin(0, 0)
    .setDepth(depth);
  column.setFlipX(Boolean(flipX));

  const crest = scene.add
    .sprite(x - 2, y, WATERFALL_TEXTURE_KEYS.crest, 0)
    .setOrigin(0, 0)
    .setDepth(depth + 0.01);
  crest.setDisplaySize(width + 4, 16);
  crest.setFlipX(Boolean(flipX));
  crest.play('fase2-cachoeira-crista');

  return {
    column,
    crest,
    destroy() {
      column.destroy();
      crest.destroy();
    }
  };
}

export class WaterfallLayer {
  constructor(
    scene,
    {
      width = 320,
      waterTop = 42,
      waterHeight = 138,
      foamBackY = 119,
      foamFrontY = 124,
      foamHeight = 58,
      depthBase = -1.5,
      depthFoamBack = 3.0,
      depthFoamFront = 4.0,
      includeFullBackdrop = true
    } = {}
  ) {
    this.scene = scene;
    this.state = createWaterfallState();
    this.columns = [];
    this.sections = [];
    this.foamBackBaseY = foamBackY;
    this.foamFrontBaseY = foamFrontY;
    this.baseTile = null;
    this.streaksTile = null;

    if (includeFullBackdrop) {
      this.baseTile = scene.add
        .tileSprite(0, waterTop, width, waterHeight, WATERFALL_TEXTURE_KEYS.base)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depthBase);

      this.streaksTile = scene.add
        .tileSprite(0, waterTop, width, waterHeight, WATERFALL_TEXTURE_KEYS.streaks)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depthBase + 0.1);
    }

    this.foamBack = scene.add
      .tileSprite(0, foamBackY, width, foamHeight, WATERFALL_TEXTURE_KEYS.foamBack)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depthFoamBack);

    this.foamFront = scene.add
      .tileSprite(0, foamFrontY, width, foamHeight, WATERFALL_TEXTURE_KEYS.foamFront)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depthFoamFront);
  }

  addBackdropSection({ x, y = 42, width = 120, height = 138, depth = -1.5 } = {}) {
    const base = this.scene.add
      .tileSprite(x, y, width, height, WATERFALL_TEXTURE_KEYS.base)
      .setOrigin(0, 0)
      .setDepth(depth);

    const streaks = this.scene.add
      .tileSprite(x, y, width, height, WATERFALL_TEXTURE_KEYS.streaks)
      .setOrigin(0, 0)
      .setDepth(depth + 0.1);

    const section = { base, streaks, extras: [], x, width, active: true };
    this.sections.push(section);
    return section;
  }

  addFramedWaterfall({
    x,
    y = 46,
    waterWidth = 120,
    height = 134,
    depth = -1.5
  } = {}) {
    // Proporção original das molduras estendidas até o fim da tela (90×134 e 92×134)
    const scale = height / 134;
    const leftW = Math.round(90 * scale);
    const rightW = Math.round(92 * scale);
    const waterTopOffset = Math.round(21 * scale);
    const waterY = y + waterTopOffset;
    const waterH = Math.max(24, height - waterTopOffset);

    const waterX = x + leftW - 4;
    const base = this.scene.add
      .tileSprite(waterX, waterY, waterWidth + 8, waterH, WATERFALL_TEXTURE_KEYS.base)
      .setOrigin(0, 0)
      .setDepth(depth);

    const streaks = this.scene.add
      .tileSprite(waterX, waterY, waterWidth + 8, waterH, WATERFALL_TEXTURE_KEYS.streaks)
      .setOrigin(0, 0)
      .setDepth(depth + 0.08);

    const rim = this.scene.add
      .rectangle(waterX, waterY, waterWidth + 8, 3, 0xdcfcff, 0.92)
      .setOrigin(0, 0)
      .setDepth(depth + 0.12);

    const frameLeft = this.scene.add
      .image(x, y, WATERFALL_TEXTURE_KEYS.frameLeft)
      .setOrigin(0, 0)
      .setDisplaySize(leftW, height)
      .setDepth(depth + 0.2);

    const frameRight = this.scene.add
      .image(x + leftW + waterWidth, y, WATERFALL_TEXTURE_KEYS.frameRight)
      .setOrigin(0, 0)
      .setDisplaySize(rightW, height)
      .setDepth(depth + 0.2);

    const section = {
      base,
      streaks,
      extras: [rim, frameLeft, frameRight],
      x,
      width: leftW + waterWidth + rightW,
      active: true
    };
    this.sections.push(section);
    return section;
  }

  addColumn(config) {
    const col = createWaterfallColumn(this.scene, config);
    col.x = config.x ?? 0;
    col.width = config.width ?? 24;
    this.columns.push(col);
    return col;
  }

  update(
    deltaMs,
    { cameraScrollX = 0, viewWidth = 320, margin = 96, comfortMode = false, speeds = {} } = {}
  ) {
    const dt = (Number.isFinite(deltaMs) ? deltaMs : 0) / 1000;
    stepWaterfallState(this.state, dt, {
      ...speeds,
      comfortMode
    });

    const minX = cameraScrollX - margin;
    const maxX = cameraScrollX + viewWidth + margin;

    if (this.baseTile) {
      this.baseTile.tilePositionX = cameraScrollX * 0.35;
      this.baseTile.tilePositionY = -this.state.baseY;
    }

    if (this.streaksTile) {
      this.streaksTile.tilePositionX = cameraScrollX * 0.42;
      this.streaksTile.tilePositionY = -this.state.streaksY;
    }

    for (const section of this.sections) {
      const visible = section.x + section.width >= minX && section.x <= maxX;
      if (section.active !== visible) {
        section.active = visible;
        section.base.setVisible(visible);
        section.streaks.setVisible(visible);
        if (Array.isArray(section.extras)) {
          for (const extra of section.extras) {
            extra.setVisible(visible);
          }
        }
      }
      if (visible) {
        section.base.tilePositionY = -this.state.baseY;
        section.streaks.tilePositionY = -this.state.streaksY;
      }
    }

    this.foamBack.tilePositionX = this.state.foamBackX + cameraScrollX * 0.65;
    this.foamBack.y = this.foamBackBaseY + this.state.backBobY;

    this.foamFront.tilePositionX = this.state.foamFrontX + cameraScrollX * 0.85;
    this.foamFront.y = this.foamFrontBaseY + this.state.frontBobY;

    for (const item of this.columns) {
      const visible = item.x + item.width >= minX && item.x <= maxX;
      item.column.setVisible(visible);
      item.crest.setVisible(visible);
      if (visible) {
        item.column.tilePositionY = -this.state.columnY;
      }
    }
  }

  destroy() {
    if (this.baseTile) {
      this.baseTile.destroy();
    }
    if (this.streaksTile) {
      this.streaksTile.destroy();
    }
    for (const section of this.sections) {
      section.base.destroy();
      section.streaks.destroy();
      if (Array.isArray(section.extras)) {
        for (const extra of section.extras) {
          extra.destroy();
        }
      }
    }
    this.sections = [];
    this.foamBack.destroy();
    this.foamFront.destroy();
    for (const item of this.columns) {
      item.destroy();
    }
    this.columns = [];
  }
}
