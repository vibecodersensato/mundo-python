export const BRIDGE_INTRO_PHASES = Object.freeze({
  PLAYABLE: 'playable',
  CREAK: 'creak',
  FALL: 'fall',
  SPLASH: 'splash',
  SUBMERGED: 'submerged'
});

export const BRIDGE_INTRO_LAYOUT = Object.freeze({
  width: 320,
  height: 180,
  tileSize: 16,
  leftCliffCols: 4,
  rightCliffStartCol: 16,
  groundRow: 7,
  groundY: 112,
  spawnX: 36,
  bridgeWidth: 64,
  bridgeHeight: Math.round(64 * (50 / 112)),
  bridgeLeftX: 64,
  bridgeRightX: 256,
  waterSurfaceY: 162,
  submergedY: 204
});

export const BRIDGE_INTRO_TIMING = Object.freeze({
  creakDurationS: 0.65,
  fallGravity: 760,
  maxFallSpeed: 360,
  splashDurationS: 0.85,
  bridgeCollapseSpeedDeg: 220,
  bridgeMaxAngleDeg: 78
});

export function createBridgeIntroState({
  groundY = BRIDGE_INTRO_LAYOUT.groundY,
  waterSurfaceY = BRIDGE_INTRO_LAYOUT.waterSurfaceY,
  submergedY = BRIDGE_INTRO_LAYOUT.submergedY
} = {}) {
  return {
    phase: BRIDGE_INTRO_PHASES.PLAYABLE,
    elapsed: 0,
    phaseElapsed: 0,
    playerX: BRIDGE_INTRO_LAYOUT.spawnX,
    playerY: groundY,
    playerVy: 0,
    groundY,
    waterSurfaceY,
    submergedY,
    triggeredBridge: null,
    bridgeLeftBroken: false,
    bridgeRightBroken: false,
    bridgeLeftAngleDeg: 0,
    bridgeRightAngleDeg: 0,
    bridgeJitterX: 0,
    bridgeJitterY: 0,
    splashTriggered: false,
    underwaterFadeAlpha: 0,
    died: false
  };
}

export function triggerBridgeCollapse(state, side, { playerX, playerY } = {}) {
  if (!state || state.phase !== BRIDGE_INTRO_PHASES.PLAYABLE) {
    return { state, events: [] };
  }
  const normalizedSide = side === 'right' ? 'right' : 'left';
  return {
    state: {
      ...state,
      phase: BRIDGE_INTRO_PHASES.CREAK,
      phaseElapsed: 0,
      triggeredBridge: normalizedSide,
      playerX: Number.isFinite(playerX) ? playerX : state.playerX,
      playerY: Number.isFinite(playerY) ? playerY : state.groundY,
      playerVy: 0
    },
    events: ['bridge_creak_start']
  };
}

export function triggerDirectWaterPlunge(state, { playerX, playerY, playerVy = 180 } = {}) {
  if (!state || state.phase !== BRIDGE_INTRO_PHASES.PLAYABLE) {
    return { state, events: [] };
  }
  return {
    state: {
      ...state,
      phase: BRIDGE_INTRO_PHASES.SPLASH,
      phaseElapsed: 0,
      splashTriggered: true,
      playerX: Number.isFinite(playerX) ? playerX : state.playerX,
      playerY: Number.isFinite(playerY) ? playerY : state.waterSurfaceY,
      playerVy: Number.isFinite(playerVy) ? Math.max(80, playerVy) : 180,
      died: false
    },
    events: ['water_splash']
  };
}

export function stepBridgeIntro(state, dt = 0, { visualComfort = false } = {}) {
  if (!state) {
    return {
      state: createBridgeIntroState(),
      events: []
    };
  }

  const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
  const next = {
    ...state,
    elapsed: state.elapsed + safeDt,
    phaseElapsed: state.phaseElapsed + safeDt,
    bridgeJitterX: 0,
    bridgeJitterY: 0
  };
  const events = [];

  if (next.phase === BRIDGE_INTRO_PHASES.PLAYABLE) {
    return { state: next, events };
  }

  if (next.phase === BRIDGE_INTRO_PHASES.CREAK) {
    if (!visualComfort) {
      const intensity = 1 + Math.min(1.5, next.phaseElapsed * 2);
      next.bridgeJitterX = Math.round(Math.sin(next.phaseElapsed * 56) * intensity);
      next.bridgeJitterY = Math.round(Math.cos(next.phaseElapsed * 44) * 1);
    }

    if (next.phaseElapsed >= BRIDGE_INTRO_TIMING.creakDurationS) {
      next.phase = BRIDGE_INTRO_PHASES.FALL;
      next.phaseElapsed = 0;
      if (next.triggeredBridge === 'right') {
        next.bridgeRightBroken = true;
      } else {
        next.bridgeLeftBroken = true;
      }
      next.bridgeJitterX = 0;
      next.bridgeJitterY = 0;
      next.playerVy = 28;
      events.push('bridge_break');
    }
    return { state: next, events };
  }

  if (next.phase === BRIDGE_INTRO_PHASES.FALL) {
    const angleDelta = BRIDGE_INTRO_TIMING.bridgeCollapseSpeedDeg * safeDt;
    if (next.bridgeLeftBroken) {
      next.bridgeLeftAngleDeg = Math.min(
        BRIDGE_INTRO_TIMING.bridgeMaxAngleDeg,
        next.bridgeLeftAngleDeg + angleDelta
      );
    }
    if (next.bridgeRightBroken) {
      next.bridgeRightAngleDeg = Math.max(
        -BRIDGE_INTRO_TIMING.bridgeMaxAngleDeg,
        next.bridgeRightAngleDeg - angleDelta
      );
    }

    next.playerVy = Math.min(
      BRIDGE_INTRO_TIMING.maxFallSpeed,
      next.playerVy + BRIDGE_INTRO_TIMING.fallGravity * safeDt
    );
    next.playerY += next.playerVy * safeDt;

    if (!next.splashTriggered && next.playerY >= next.waterSurfaceY) {
      next.splashTriggered = true;
      next.phase = BRIDGE_INTRO_PHASES.SPLASH;
      next.phaseElapsed = 0;
      events.push('water_splash');
    }
    return { state: next, events };
  }

  if (next.phase === BRIDGE_INTRO_PHASES.SPLASH) {
    const angleDelta = BRIDGE_INTRO_TIMING.bridgeCollapseSpeedDeg * safeDt;
    if (next.bridgeLeftBroken) {
      next.bridgeLeftAngleDeg = Math.min(
        BRIDGE_INTRO_TIMING.bridgeMaxAngleDeg,
        next.bridgeLeftAngleDeg + angleDelta
      );
    }
    if (next.bridgeRightBroken) {
      next.bridgeRightAngleDeg = Math.max(
        -BRIDGE_INTRO_TIMING.bridgeMaxAngleDeg,
        next.bridgeRightAngleDeg - angleDelta
      );
    }

    // Desacelera suavemente ao mergulhar na água sem morrer
    next.playerVy = Math.max(48, next.playerVy * Math.max(0, 1 - 4.2 * safeDt));
    next.playerY = Math.min(next.submergedY, next.playerY + next.playerVy * safeDt);

    const progress = Math.min(1, next.phaseElapsed / BRIDGE_INTRO_TIMING.splashDurationS);
    next.underwaterFadeAlpha = progress;

    if (next.phaseElapsed >= BRIDGE_INTRO_TIMING.splashDurationS) {
      next.phase = BRIDGE_INTRO_PHASES.SUBMERGED;
      next.phaseElapsed = 0;
      next.underwaterFadeAlpha = 1;
      events.push('submerged_ready');
    }
    return { state: next, events };
  }

  return { state: next, events };
}
