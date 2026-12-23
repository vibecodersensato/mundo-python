export const INITIAL_LIVES = 5;
export const MAX_LIVES = 9;
export const LINES_PER_LIFE = 100;
export const STAGE_DURATION_S = 300;

export const SCORE_VALUES = Object.freeze({
  codeLine: 10,
  block: 10,
  pendrive: 500,
  boss: 2000,
  timeBonusPerSecond: 10
});

export function createStageFlowState(startPos = { x: 0, y: 0 }) {
  return {
    lives: INITIAL_LIVES,
    codeLines: 0,
    remainingSeconds: STAGE_DURATION_S,
    spawnPos: { x: startPos.x, y: startPos.y },
    checkpoint: null,
    checkpointActivated: false,
    defeatedEnemyIds: [],
    stats: {
      codeLinesCount: 0,
      blocksBroken: 0,
      enemiesPoints: 0,
      pendrivesCollected: 0,
      bossDefeated: false,
      remainingSeconds: STAGE_DURATION_S
    }
  };
}

export function collectCodeLines(state, count = 1) {
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (safeCount === 0) {
    return { state, gainedLives: 0, pointsAdded: 0 };
  }

  const totalLines = state.codeLines + safeCount;
  const extraLives = Math.floor(totalLines / LINES_PER_LIFE);
  const nextLines = totalLines % LINES_PER_LIFE;
  const nextLives = Math.min(MAX_LIVES, state.lives + extraLives);
  const gainedLives = Math.max(0, nextLives - state.lives);
  const pointsAdded = safeCount * SCORE_VALUES.codeLine;

  return {
    state: {
      ...state,
      lives: nextLives,
      codeLines: nextLines,
      stats: {
        ...state.stats,
        codeLinesCount: state.stats.codeLinesCount + safeCount
      }
    },
    gainedLives,
    pointsAdded
  };
}

export function recordBlockBroken(state) {
  return {
    state: {
      ...state,
      stats: {
        ...state.stats,
        blocksBroken: state.stats.blocksBroken + 1
      }
    },
    pointsAdded: SCORE_VALUES.block
  };
}

export function recordPendriveCollected(state) {
  return {
    state: {
      ...state,
      stats: {
        ...state.stats,
        pendrivesCollected: state.stats.pendrivesCollected + 1
      }
    },
    pointsAdded: SCORE_VALUES.pendrive
  };
}

export function recordBossDefeated(state) {
  if (state.stats.bossDefeated) {
    return { state, pointsAdded: 0 };
  }
  return {
    state: {
      ...state,
      stats: {
        ...state.stats,
        bossDefeated: true
      }
    },
    pointsAdded: SCORE_VALUES.boss
  };
}

export function recordDefeatedEnemy(state, enemyId, points = 0) {
  const hasId = enemyId !== undefined && enemyId !== null;
  const alreadyDefeated = hasId && state.defeatedEnemyIds.includes(enemyId);

  if (alreadyDefeated) {
    return {
      state,
      pointsAdded: 0,
      alreadyDefeated: true
    };
  }

  const safePoints = Number.isFinite(points) && points > 0 ? points : 0;
  const nextDefeated = hasId
    ? [...state.defeatedEnemyIds, enemyId]
    : state.defeatedEnemyIds;

  return {
    state: {
      ...state,
      defeatedEnemyIds: nextDefeated,
      stats: {
        ...state.stats,
        enemiesPoints: state.stats.enemiesPoints + safePoints
      }
    },
    pointsAdded: safePoints,
    alreadyDefeated: false
  };
}

export function activateCheckpoint(state, pos) {
  if (!pos || typeof pos.x !== 'number' || typeof pos.y !== 'number') {
    return { state, activated: false };
  }
  if (state.checkpointActivated) {
    return { state, activated: false };
  }
  return {
    state: {
      ...state,
      checkpoint: { x: pos.x, y: pos.y },
      checkpointActivated: true
    },
    activated: true
  };
}

export function getActiveRespawnPosition(state) {
  return state.checkpoint ? state.checkpoint : state.spawnPos;
}

export function stepCountdown(state, dtSeconds) {
  if (typeof dtSeconds !== 'number' || dtSeconds <= 0) {
    return { state, timeExpired: false };
  }
  const nextRemaining = Math.max(0, state.remainingSeconds - dtSeconds);
  const timeExpired = nextRemaining <= 0 && state.remainingSeconds > 0;
  return {
    state: {
      ...state,
      remainingSeconds: nextRemaining,
      stats: {
        ...state.stats,
        remainingSeconds: nextRemaining
      }
    },
    timeExpired
  };
}

export function respawnAtCheckpoint(state) {
  return {
    ...state,
    remainingSeconds: STAGE_DURATION_S,
    stats: {
      ...state.stats,
      remainingSeconds: STAGE_DURATION_S
    }
  };
}

export function calculateStageScore(stats = {}) {
  const codeLinesPoints = (stats.codeLinesCount || 0) * SCORE_VALUES.codeLine;
  const blocksPoints = (stats.blocksBroken || 0) * SCORE_VALUES.block;
  const enemiesPoints = stats.enemiesPoints || 0;
  const pendrivesPoints = (stats.pendrivesCollected || 0) * SCORE_VALUES.pendrive;
  const bossPoints = stats.bossDefeated ? SCORE_VALUES.boss : 0;
  const remainingWhole = Math.max(0, Math.floor(stats.remainingSeconds || 0));
  const timeBonusPoints = remainingWhole * SCORE_VALUES.timeBonusPerSecond;

  return {
    codeLinesPoints,
    blocksPoints,
    enemiesPoints,
    pendrivesPoints,
    bossPoints,
    timeBonusPoints,
    remainingSeconds: remainingWhole,
    total:
      codeLinesPoints +
      blocksPoints +
      enemiesPoints +
      pendrivesPoints +
      bossPoints +
      timeBonusPoints
  };
}
