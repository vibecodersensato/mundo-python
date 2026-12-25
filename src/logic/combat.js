import { FIXED_STEP_S } from './physics.js';
import { INITIAL_LIVES } from './stage-flow.js';

export const COMBO_POINTS = Object.freeze([100, 200, 400, 800]);
export const INVINCIBILITY_DURATION_S = 2;
export const BLINK_HALF_PERIOD_S = 0.2; // 2.5 Hz (<= 3 Hz)
export const STOMP_BOUNCE_VELOCITY = 220;
export const MAX_HP = 100;
export const ENEMY_HIT_DAMAGE = 25;

export function createCombatState({ lives = INITIAL_LIVES, hp = MAX_HP } = {}) {
  return {
    lives,
    hp,
    maxHp: MAX_HP,
    comboCount: 0,
    invincibilityTimer: 0,
    blinkElapsed: 0
  };
}

export function getComboPoints(comboStep) {
  if (!Number.isInteger(comboStep) || comboStep <= 0) {
    return 0;
  }
  const idx = Math.min(comboStep - 1, COMBO_POINTS.length - 1);
  return COMBO_POINTS[idx];
}

export function isStompCollision({
  playerBottom = 0,
  playerVelocityY = 0,
  enemyTop = 0,
  enemyHeight = 16
} = {}) {
  if (playerVelocityY <= 0) {
    return false;
  }
  return playerBottom <= enemyTop + enemyHeight * 0.65;
}

export function resolveStompOnEnemy(combatState, enemyState) {
  if (!enemyState || enemyState.defeated) {
    return {
      outcome: 'none',
      combatState,
      enemyState,
      points: 0,
      bounceVelocity: 0,
      spawnSmallBugs: 0
    };
  }

  const protectedFromTop =
    (enemyState.type === 'caranguejo' && Boolean(enemyState.clawsRaised)) ||
    (enemyState.isBoss && enemyState.vulnerable === false);

  if (protectedFromTop) {
    return {
      outcome: 'damage-player',
      combatState,
      enemyState,
      points: 0,
      bounceVelocity: 0,
      spawnSmallBugs: 0
    };
  }

  const nextHp = Math.max(0, (enemyState.hp ?? 1) - 1);
  const defeated = nextHp <= 0;
  const nextEnemy = {
    ...enemyState,
    hp: nextHp,
    defeated
  };

  if (!defeated) {
    return {
      outcome: 'damaged-enemy',
      combatState,
      enemyState: nextEnemy,
      points: 0,
      bounceVelocity: STOMP_BOUNCE_VELOCITY,
      spawnSmallBugs: 0
    };
  }

  const nextCombo = combatState.comboCount + 1;
  const points = getComboPoints(nextCombo);
  const spawnSmallBugs = enemyState.type === 'bug-mae' ? 2 : 0;

  return {
    outcome: 'defeated',
    combatState: {
      ...combatState,
      comboCount: nextCombo
    },
    enemyState: nextEnemy,
    points,
    bounceVelocity: STOMP_BOUNCE_VELOCITY,
    spawnSmallBugs
  };
}

export function resetCombo(combatState) {
  if (combatState.comboCount === 0) {
    return combatState;
  }
  return {
    ...combatState,
    comboCount: 0
  };
}

export function resolvePlayerHit(combatState, itemState, damage = ENEMY_HIT_DAMAGE) {
  if (combatState.invincibilityTimer > 0) {
    return {
      ignored: true,
      badgeAbsorbed: false,
      lifeLost: false,
      stageReset: false,
      damageDealt: 0,
      combatState,
      itemState
    };
  }

  if (itemState && itemState.hasBadge) {
    return {
      ignored: false,
      badgeAbsorbed: true,
      lifeLost: false,
      stageReset: false,
      damageDealt: 0,
      combatState: {
        ...combatState,
        invincibilityTimer: INVINCIBILITY_DURATION_S,
        blinkElapsed: 0
      },
      itemState: {
        ...itemState,
        hasBadge: false
      }
    };
  }

  const currentHp = typeof combatState.hp === 'number' ? combatState.hp : MAX_HP;
  const nextHp = Math.max(0, currentHp - damage);

  if (nextHp > 0) {
    return {
      ignored: false,
      badgeAbsorbed: false,
      lifeLost: false,
      stageReset: false,
      damageDealt: damage,
      combatState: {
        ...combatState,
        hp: nextHp,
        comboCount: 0,
        invincibilityTimer: INVINCIBILITY_DURATION_S,
        blinkElapsed: 0
      },
      itemState
    };
  }

  const nextLives = Math.max(0, combatState.lives - 1);
  return {
    ignored: false,
    badgeAbsorbed: false,
    lifeLost: true,
    stageReset: nextLives <= 0,
    damageDealt: damage,
    combatState: {
      ...combatState,
      lives: nextLives,
      hp: nextLives > 0 ? MAX_HP : 0,
      comboCount: 0,
      invincibilityTimer: INVINCIBILITY_DURATION_S,
      blinkElapsed: 0
    },
    itemState: itemState
      ? {
          ...itemState,
          keyboardAmmo: 0
        }
      : itemState
  };
}

export function resolvePitFall(combatState, itemState) {
  const nextLives = Math.max(0, combatState.lives - 1);
  return {
    lifeLost: true,
    respawnAtStart: true,
    stageReset: nextLives <= 0,
    combatState: {
      ...combatState,
      lives: nextLives,
      hp: nextLives > 0 ? MAX_HP : 0,
      comboCount: 0,
      invincibilityTimer: 0,
      blinkElapsed: 0
    },
    itemState: itemState
      ? {
          ...itemState,
          keyboardAmmo: 0
        }
      : itemState
  };
}

export function stepInvincibility(combatState, dt = FIXED_STEP_S) {
  if (combatState.invincibilityTimer <= 0) {
    return {
      combatState,
      isInvincible: false,
      isVisible: true
    };
  }

  const rawTimer = combatState.invincibilityTimer - dt;
  const nextTimer = rawTimer <= 1e-6 ? 0 : rawTimer;
  const nextBlink = nextTimer > 0 ? combatState.blinkElapsed + dt : 0;
  const isInvincible = nextTimer > 0;
  const isVisible = !isInvincible || Math.floor(nextBlink / BLINK_HALF_PERIOD_S) % 2 === 0;

  return {
    combatState: {
      ...combatState,
      invincibilityTimer: nextTimer,
      blinkElapsed: nextBlink
    },
    isInvincible,
    isVisible
  };
}
