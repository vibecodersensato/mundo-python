import { MAX_HP } from './combat.js';
import { activateCoffee, COFFEE_DURATION_S, FIXED_STEP_S } from './physics.js';

export const KEYBOARD_AMMO_PER_PICKUP = 10;
export const MAX_KEYBOARD_AMMO = 30;
export const DUPLICATE_BADGE_BONUS = 100;
export const BADGE_HEAL_PERCENT = 15;
export const BADGE_HEAL_AMOUNT = Math.round(MAX_HP * (BADGE_HEAL_PERCENT / 100));
export const KEY_PROJECTILE_SPEED = 240;
export const KEY_FIRE_COOLDOWN_S = 0.2;
export const ENEMY_DEFEAT_POINTS = 100;

export function createItemState() {
  return {
    hasBadge: false,
    keyboardAmmo: 0,
    fireCooldown: 0
  };
}

export function createEnemyState({
  id = 0,
  type = 'comum',
  clawsRaised = false,
  vulnerable = true
} = {}) {
  const isBoss = type === 'chefe-teste' || type === 'chefe';
  const hp = type === 'elefante' ? 2 : isBoss ? 3 : 1;
  return {
    id,
    type,
    hp,
    isBoss,
    clawsRaised: type === 'caranguejo' ? Boolean(clawsRaised) : false,
    vulnerable: Boolean(vulnerable),
    defeated: false
  };
}

export function collectItem({ itemState, movementState }, itemType) {
  if (itemType === 'cafe') {
    return {
      itemState,
      movementState: activateCoffee(movementState, COFFEE_DURATION_S),
      bonusPoints: 0,
      healAmount: 0
    };
  }

  if (itemType === 'cracha') {
    if (itemState.hasBadge) {
      return {
        itemState,
        movementState,
        bonusPoints: DUPLICATE_BADGE_BONUS,
        healAmount: BADGE_HEAL_AMOUNT
      };
    }
    return {
      itemState: {
        ...itemState,
        hasBadge: true
      },
      movementState,
      bonusPoints: 0,
      healAmount: BADGE_HEAL_AMOUNT
    };
  }

  if (itemType === 'teclado') {
    const currentAmmo =
      Number.isInteger(itemState.keyboardAmmo) && itemState.keyboardAmmo > 0
        ? itemState.keyboardAmmo
        : 0;
    return {
      itemState: {
        ...itemState,
        keyboardAmmo: Math.min(MAX_KEYBOARD_AMMO, currentAmmo + KEYBOARD_AMMO_PER_PICKUP)
      },
      movementState,
      bonusPoints: 0,
      healAmount: 0
    };
  }

  return {
    itemState,
    movementState,
    bonusPoints: 0,
    healAmount: 0
  };
}

export function stepItemTimers(itemState, dt = FIXED_STEP_S) {
  if (itemState.fireCooldown <= 0) {
    return itemState;
  }
  return {
    ...itemState,
    fireCooldown: Math.max(0, itemState.fireCooldown - dt)
  };
}

export function tryFireKey(itemState, activeProjectileCount = 0) {
  if (
    !itemState ||
    itemState.keyboardAmmo <= 0 ||
    itemState.fireCooldown > 0 ||
    activeProjectileCount > 0
  ) {
    return {
      fired: false,
      itemState
    };
  }

  return {
    fired: true,
    itemState: {
      ...itemState,
      keyboardAmmo: itemState.keyboardAmmo - 1,
      fireCooldown: KEY_FIRE_COOLDOWN_S
    }
  };
}

export function resolveKeyProjectileHit(enemyState) {
  if (!enemyState || enemyState.defeated) {
    return {
      hit: false,
      ricochet: false,
      defeated: false,
      points: 0,
      spawnSmallBugs: 0,
      enemyState
    };
  }

  if (enemyState.isBoss) {
    return {
      hit: false,
      ricochet: true,
      defeated: false,
      points: 0,
      spawnSmallBugs: 0,
      enemyState
    };
  }

  if (enemyState.type === 'caranguejo' && enemyState.clawsRaised) {
    return {
      hit: false,
      ricochet: true,
      defeated: false,
      points: 0,
      spawnSmallBugs: 0,
      enemyState
    };
  }

  const nextHp = Math.max(0, (enemyState.hp ?? 1) - 1);
  const defeated = nextHp <= 0;
  const nextEnemy = {
    ...enemyState,
    hp: nextHp,
    defeated
  };

  return {
    hit: true,
    ricochet: false,
    defeated,
    points: defeated ? ENEMY_DEFEAT_POINTS : 0,
    spawnSmallBugs: defeated && enemyState.type === 'bug-mae' ? 2 : 0,
    enemyState: nextEnemy
  };
}
