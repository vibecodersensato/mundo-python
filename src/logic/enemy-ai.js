export const ENEMY_AI_CONFIG = Object.freeze({
  detectRangeX: 120,
  loseRangeX: 170,
  detectRangeY: 40,
  chaseSpeedMultiplier: 1.85,
  chaseDeadzoneX: 6,
  facingToleranceX: 4
});

/**
 * Padrão único e global de ataque de cada inimigo comum (não chefes nem aquáticos da 2-2).
 * Cada inimigo possui EXATAMENTE UM tipo de ataque: 'dash' (aceleração), 'jump' (salto) ou 'shoot' (tiro).
 */
export const ENEMY_ATTACK_PATTERNS = Object.freeze({
  bug: Object.freeze({
    kind: 'dash',
    detectRangeX: 120,
    speedMultiplier: 1.85,
    cooldownS: 0
  }),
  'bug-mae': Object.freeze({
    kind: 'dash',
    detectRangeX: 120,
    speedMultiplier: 1.65,
    cooldownS: 0
  }),
  elefante: Object.freeze({
    kind: 'dash',
    detectRangeX: 130,
    speedMultiplier: 1.75,
    cooldownS: 0
  }),
  gopher: Object.freeze({
    kind: 'jump',
    detectRangeX: 115,
    jumpVelocity: 210,
    cooldownS: 2.2
  }),
  'cobra-azul': Object.freeze({
    kind: 'jump',
    detectRangeX: 120,
    jumpVelocity: 190,
    cooldownS: 2.3
  }),
  'pato-borracha': Object.freeze({
    kind: 'jump',
    detectRangeX: 115,
    jumpVelocity: 175,
    cooldownS: 2.0
  }),
  'cobra-amarela': Object.freeze({
    kind: 'shoot',
    detectRangeX: 145,
    projectileSpeed: 120,
    cooldownS: 2.4
  })
});

export function resolveEnemyPatternKey({ enemyType = 'comum', textureKey = '' } = {}) {
  const key = String(textureKey || '').toLowerCase();
  if (key.includes('elefante')) return 'elefante';
  if (key.includes('gopher')) return 'gopher';
  if (key.includes('cobra-amarela')) return 'cobra-amarela';
  if (key.includes('cobra-azul')) return 'cobra-azul';
  if (key.includes('pato-borracha')) return 'pato-borracha';
  if (key.includes('bug')) return enemyType === 'bug-mae' ? 'bug-mae' : 'bug';

  if (enemyType === 'elefante') return 'elefante';
  if (enemyType === 'bug-mae') return 'bug-mae';
  if (enemyType === 'gopher') return 'gopher';
  if (enemyType === 'cobra-amarela') return 'cobra-amarela';
  if (enemyType === 'cobra-azul') return 'cobra-azul';
  if (enemyType === 'pato-borracha') return 'pato-borracha';
  if (enemyType === 'comum') return 'bug';
  return null;
}

export function getEnemyAttackPattern({ enemyType = 'comum', textureKey = '' } = {}) {
  const patternKey = resolveEnemyPatternKey({ enemyType, textureKey });
  return patternKey ? ENEMY_ATTACK_PATTERNS[patternKey] || null : null;
}

export function canEnemyChase(enemyType) {
  return enemyType !== 'chefe-teste' && enemyType !== 'popup';
}

/**
 * Confere se o jogador está dentro do campo de visão frontal do inimigo.
 * Inimigos de costas ou com o jogador muito acima/abaixo (ex.: em plataforma) não iniciam ataque.
 */
export function isPlayerInEnemyFov({
  enemyX = 0,
  enemyY = 0,
  dir = -1,
  playerX = 0,
  playerY = 0,
  detectRangeX = ENEMY_AI_CONFIG.detectRangeX,
  detectRangeY = ENEMY_AI_CONFIG.detectRangeY
} = {}) {
  const dx = playerX - enemyX;
  const absDx = Math.abs(dx);
  const dy = Math.abs(playerY - enemyY);
  const facingRight = dir >= 0;

  const isInFront = facingRight
    ? dx >= -ENEMY_AI_CONFIG.facingToleranceX
    : dx <= ENEMY_AI_CONFIG.facingToleranceX;

  if (!isInFront) {
    return false;
  }

  return absDx <= detectRangeX && dy <= detectRangeY;
}

/**
 * Avalia o ataque especial único ('jump' ou 'shoot') quando o inimigo enxerga o jogador à frente.
 * Inimigos 'dash' aceleram diretamente em stepEnemyAi().
 */
export function evaluateEnemyAttackAction({
  enemyType = 'comum',
  textureKey = '',
  enemyX = 0,
  enemyY = 0,
  dir = -1,
  playerX = 0,
  playerY = 0,
  onGround = true,
  attackCooldown = 0,
  dt = 0
} = {}) {
  const pattern = getEnemyAttackPattern({ enemyType, textureKey });
  const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const nextCooldown = Math.max(0, (Number.isFinite(attackCooldown) ? attackCooldown : 0) - safeDt);

  if (!pattern || pattern.kind === 'dash') {
    return {
      pattern,
      inFov: false,
      shouldJump: false,
      jumpVelocity: 0,
      shouldShoot: false,
      projectileSpeed: 0,
      projectileDir: dir >= 0 ? 1 : -1,
      nextCooldown
    };
  }

  const inFov = isPlayerInEnemyFov({
    enemyX,
    enemyY,
    dir,
    playerX,
    playerY,
    detectRangeX: pattern.detectRangeX
  });

  if (!inFov || nextCooldown > 0) {
    return {
      pattern,
      inFov,
      shouldJump: false,
      jumpVelocity: 0,
      shouldShoot: false,
      projectileSpeed: 0,
      projectileDir: dir >= 0 ? 1 : -1,
      nextCooldown
    };
  }

  const facingDir = dir >= 0 ? 1 : -1;
  if (pattern.kind === 'jump' && onGround) {
    return {
      pattern,
      inFov: true,
      shouldJump: true,
      jumpVelocity: pattern.jumpVelocity,
      shouldShoot: false,
      projectileSpeed: 0,
      projectileDir: facingDir,
      nextCooldown: pattern.cooldownS
    };
  }

  if (pattern.kind === 'shoot') {
    return {
      pattern,
      inFov: true,
      shouldJump: false,
      jumpVelocity: 0,
      shouldShoot: true,
      projectileSpeed: pattern.projectileSpeed,
      projectileDir: facingDir,
      nextCooldown: pattern.cooldownS
    };
  }

  return {
    pattern,
    inFov,
    shouldJump: false,
    jumpVelocity: 0,
    shouldShoot: false,
    projectileSpeed: 0,
    projectileDir: facingDir,
    nextCooldown
  };
}

/**
 * Decide a direção horizontal, velocidade e estado de perseguição de um inimigo.
 * Em patrulha, vira ao encontrar parede, limite ou borda sem chão; em perseguição (!), pode cair de bordas.
 */
export function stepEnemyAi({
  enemyType = 'comum',
  textureKey = '',
  enemyX = 0,
  enemyY = 0,
  originX = 0,
  patrolRange = 48,
  baseSpeed = 34,
  dir = -1,
  chasing = false,
  blockedLeft = false,
  blockedRight = false,
  hasFloorAhead = true,
  playerX = 0,
  playerY = 0
} = {}) {
  let nextDir = dir >= 0 ? 1 : -1;
  let nextChasing = false;
  const pattern = getEnemyAttackPattern({ enemyType, textureKey });
  const usesDash = !pattern || pattern.kind === 'dash';
  const detectRangeX = pattern?.detectRangeX ?? ENEMY_AI_CONFIG.detectRangeX;
  const speedMult = pattern?.speedMultiplier ?? ENEMY_AI_CONFIG.chaseSpeedMultiplier;

  if (canEnemyChase(enemyType)) {
    const dx = playerX - enemyX;
    const dy = Math.abs(playerY - enemyY);
    const absDx = Math.abs(dx);

    if (chasing) {
      nextChasing =
        absDx <= Math.max(ENEMY_AI_CONFIG.loseRangeX, detectRangeX + 35) &&
        dy <= ENEMY_AI_CONFIG.detectRangeY * 1.35;
    } else {
      nextChasing = isPlayerInEnemyFov({
        enemyX,
        enemyY,
        dir: nextDir,
        playerX,
        playerY,
        detectRangeX
      });
    }

    if (nextChasing && absDx > ENEMY_AI_CONFIG.chaseDeadzoneX) {
      nextDir = dx > 0 ? 1 : -1;
    }
  }

  if (blockedLeft) {
    nextDir = 1;
  } else if (blockedRight) {
    nextDir = -1;
  } else if (!nextChasing) {
    if (!hasFloorAhead) {
      nextDir = -nextDir;
    } else if (enemyX <= originX - patrolRange) {
      nextDir = 1;
    } else if (enemyX >= originX + patrolRange) {
      nextDir = -1;
    }
  }

  const speed =
    nextChasing && usesDash ? Math.round(baseSpeed * speedMult) : baseSpeed;

  return {
    dir: nextDir,
    chasing: nextChasing,
    speed,
    velocityX: nextDir * speed
  };
}
