export const WATERFALL_DEFAULTS = Object.freeze({
  baseSpeed: 95,
  streaksSpeed: 132,
  columnSpeed: 150,
  foamSpeed: 37,
  foamBackRatio: 0.7,
  crestFps: 8,
  crestFrames: 4,
  backBobAmp: 1.2,
  frontBobAmp: 1.5,
  backBobFreq: 3.1,
  frontBobFreq: 4.2,
  frontBobPhase: 1.4
});

export const WATERFALL_TEXTURE_KEYS = Object.freeze({
  base: 'fase2-agua-base',
  streaks: 'fase2-agua-fios',
  column: 'fase2-cachoeira-coluna',
  crest: 'fase2-cachoeira-crista',
  foamBack: 'fase2-espuma-fundo',
  foamFront: 'fase2-espuma-frente',
  sky: 'fase2-ceu',
  clouds: 'fase2-nuvem',
  mountains: 'fase2-background',
  mountainBgA: 'fase2-montanha-bg-a',
  mountainBgB: 'fase2-montanha-bg-b',
  frameLeft: 'fase2-moldura-esq',
  frameRight: 'fase2-moldura-dir',
  bridgeLeft: 'fase2-ponte-esq',
  bridgeRight: 'fase2-ponte-dir',
  platform: 'fase2-plataforma',
  tilesetGround: 'tileset-chao-mundo2'
});

export const WATERFALL_ASSET_PATHS = Object.freeze({
  base: 'assets/images/fase2/fundo/agua-base-tile.png',
  streaks: 'assets/images/fase2/fundo/agua-fios-tile.png',
  column: 'assets/images/fase2/cenario/cachoeira-coluna-tile.png',
  crest: 'assets/images/fase2/cenario/cachoeira-crista-sheet.png',
  foamBack: 'assets/images/fase2/fundo/espuma-faixa-fundo.png',
  foamFront: 'assets/images/fase2/fundo/espuma-faixa.png',
  sky: 'assets/images/fase2/fundo/ceu.png',
  clouds: 'assets/images/fase2/fundo/nuvem.png',
  mountains: 'assets/images/fase2/fundo/background.png',
  mountainBgA: 'assets/images/fase2/fundo/montanha-bg-a.png',
  mountainBgB: 'assets/images/fase2/fundo/montanha-bg-b.png',
  frameLeft: 'assets/images/fase2/cenario/moldura-cachoeira-esq.png',
  frameRight: 'assets/images/fase2/cenario/moldura-cachoeira-dir.png',
  bridgeLeft: 'assets/images/fase2/cenario/ponte-esq.png',
  bridgeRight: 'assets/images/fase2/cenario/ponte-dir.png',
  platform: 'assets/images/fase2/cenario/plataforma-mundo2.png',
  tilesetGround: 'assets/images/fase2/terreno/tileset-chao-mundo2-16x16.png'
});

export function createWaterfallState() {
  return {
    elapsed: 0,
    baseY: 0,
    streaksY: 0,
    columnY: 0,
    foamBackX: 0,
    foamFrontX: 0,
    backBobY: 0,
    frontBobY: 0,
    crestFrame: 0
  };
}

export function stepWaterfallState(state, deltaSec, options = {}) {
  const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(deltaSec) ? deltaSec : 0));
  const comfortMode = Boolean(options.comfortMode);

  const baseSpeed = options.baseSpeed ?? WATERFALL_DEFAULTS.baseSpeed;
  const streaksSpeed = options.streaksSpeed ?? WATERFALL_DEFAULTS.streaksSpeed;
  const columnSpeed = options.columnSpeed ?? WATERFALL_DEFAULTS.columnSpeed;
  const foamSpeed = options.foamSpeed ?? WATERFALL_DEFAULTS.foamSpeed;
  const crestFps = options.crestFps ?? WATERFALL_DEFAULTS.crestFps;
  const crestFrames = options.crestFrames ?? WATERFALL_DEFAULTS.crestFrames;

  state.elapsed += safeDt;
  state.baseY += baseSpeed * safeDt;
  state.streaksY += streaksSpeed * safeDt;
  state.columnY += columnSpeed * safeDt;
  state.foamBackX += foamSpeed * WATERFALL_DEFAULTS.foamBackRatio * safeDt;
  state.foamFrontX -= foamSpeed * safeDt;

  if (comfortMode) {
    state.backBobY = 0;
    state.frontBobY = 0;
  } else {
    state.backBobY = Math.round(
      Math.sin(state.elapsed * WATERFALL_DEFAULTS.backBobFreq) * WATERFALL_DEFAULTS.backBobAmp
    );
    state.frontBobY = Math.round(
      Math.sin(state.elapsed * WATERFALL_DEFAULTS.frontBobFreq + WATERFALL_DEFAULTS.frontBobPhase) *
        WATERFALL_DEFAULTS.frontBobAmp
    );
  }

  state.crestFrame = Math.floor(state.elapsed * crestFps) % crestFrames;
  return state;
}
