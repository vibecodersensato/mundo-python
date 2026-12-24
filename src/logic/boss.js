import { FIXED_STEP_S } from './physics.js';

export const BOSS_STATES = Object.freeze({
  CLOSED: 'fechado',
  OPENING: 'abrindo',
  OPEN: 'aberto',
  HIT: 'atingido',
  DEFEATED: 'derrotado'
});

export const BOSS_DURATIONS = Object.freeze({
  fechado: 2.6,
  abrindo: 0.9,
  aberto: 2.5,
  atingido: 0.9
});

export const BOSS_MAX_HP = 3;
export const BOSS_DEFEAT_POINTS = 2000;
export const BOSS_ARENA_HALF_WIDTH = 152;
export const BOSS_DETECT_RANGE_X = 160;
export const BOSS_CHASE_SPEED = 48;

export function computeBossArenaBounds(originX, { hasSolidFloorAt = null, worldWidth = null } = {}) {
  let left = originX - BOSS_ARENA_HALF_WIDTH;
  let right = originX + BOSS_ARENA_HALF_WIDTH;

  if (typeof hasSolidFloorAt === 'function') {
    const scanStep = 16;
    const minLeft = 16;
    const maxScanLeft = Math.max(minLeft, originX - 480);
    let foundCliffLeft = false;
    for (let x = Math.floor(originX / scanStep) * scanStep; x >= maxScanLeft; x -= scanStep) {
      if (!hasSolidFloorAt(x)) {
        left = x + scanStep + 8;
        foundCliffLeft = true;
        break;
      }
    }
    if (!foundCliffLeft) {
      left = Math.max(minLeft, originX - BOSS_ARENA_HALF_WIDTH);
    }

    const maxRight = worldWidth ? worldWidth - 12 : originX + 480;
    let foundCliffRight = false;
    for (let x = Math.ceil(originX / scanStep) * scanStep; x <= maxRight; x += scanStep) {
      if (!hasSolidFloorAt(x)) {
        right = x - 8;
        foundCliffRight = true;
        break;
      }
    }
    if (!foundCliffRight) {
      right = maxRight;
    }
  }

  return { left, right };
}

export function stepBossChase({
  bossX = 0,
  originX = 0,
  playerX = 0,
  phase = BOSS_STATES.CLOSED,
  dir = -1,
  baseSpeed = 22
} = {}) {
  if (phase !== BOSS_STATES.CLOSED) {
    return { dir: dir >= 0 ? 1 : -1, chasing: false, velocityX: 0 };
  }

  const dx = playerX - bossX;
  const inArena = Math.abs(playerX - originX) <= BOSS_ARENA_HALF_WIDTH + 8;
  const chasing = inArena || Math.abs(dx) <= BOSS_DETECT_RANGE_X;

  let nextDir = dir >= 0 ? 1 : -1;
  if (chasing && Math.abs(dx) > 6) {
    nextDir = dx > 0 ? 1 : -1;
  }

  const speed = chasing ? BOSS_CHASE_SPEED : baseSpeed;
  return {
    dir: nextDir,
    chasing,
    velocityX: nextDir * speed
  };
}

export function createSyntaxBossState() {
  return {
    phase: BOSS_STATES.CLOSED,
    timer: 0,
    hp: BOSS_MAX_HP,
    defeated: false
  };
}

export function isSyntaxBossVulnerable(bossState) {
  return Boolean(bossState && !bossState.defeated && bossState.phase === BOSS_STATES.OPEN);
}

export function stepSyntaxBoss(bossState, dt = FIXED_STEP_S) {
  if (!bossState || bossState.defeated || bossState.phase === BOSS_STATES.DEFEATED) {
    return bossState;
  }

  const nextTimer = bossState.timer + dt;
  const duration = BOSS_DURATIONS[bossState.phase] || 2.0;

  if (nextTimer < duration) {
    return {
      ...bossState,
      timer: nextTimer
    };
  }

  if (bossState.phase === BOSS_STATES.CLOSED) {
    return { ...bossState, phase: BOSS_STATES.OPENING, timer: 0 };
  }
  if (bossState.phase === BOSS_STATES.OPENING) {
    return { ...bossState, phase: BOSS_STATES.OPEN, timer: 0 };
  }
  // OPEN ou HIT voltam para CLOSED
  return { ...bossState, phase: BOSS_STATES.CLOSED, timer: 0 };
}

export function applySyntaxBossStomp(bossState) {
  if (!bossState || bossState.defeated) {
    return { outcome: 'none', bossState, points: 0, spawnStar: false };
  }

  if (!isSyntaxBossVulnerable(bossState)) {
    return { outcome: 'damage-player', bossState, points: 0, spawnStar: false };
  }

  const nextHp = Math.max(0, bossState.hp - 1);
  if (nextHp <= 0) {
    return {
      outcome: 'defeated',
      bossState: {
        ...bossState,
        hp: 0,
        phase: BOSS_STATES.DEFEATED,
        timer: 0,
        defeated: true
      },
      points: BOSS_DEFEAT_POINTS,
      spawnStar: true
    };
  }

  return {
    outcome: 'hit',
    bossState: {
      ...bossState,
      hp: nextHp,
      phase: BOSS_STATES.HIT,
      timer: 0
    },
    points: 0,
    spawnStar: false
  };
}
