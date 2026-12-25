export const ENEMY_AI_CONFIG = Object.freeze({
  detectRangeX: 120,
  loseRangeX: 170,
  detectRangeY: 40,
  chaseSpeedMultiplier: 1.85,
  chaseDeadzoneX: 6,
  facingToleranceX: 4
});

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
  playerY = 0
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

  return absDx <= ENEMY_AI_CONFIG.detectRangeX && dy <= ENEMY_AI_CONFIG.detectRangeY;
}

/**
 * Decide a direção horizontal, velocidade e estado de perseguição de um inimigo.
 * Em patrulha, vira ao encontrar parede, limite ou borda sem chão; em perseguição (!), pode cair de bordas.
 */
export function stepEnemyAi({
  enemyType = 'comum',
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

  if (canEnemyChase(enemyType)) {
    const dx = playerX - enemyX;
    const dy = Math.abs(playerY - enemyY);
    const absDx = Math.abs(dx);

    if (chasing) {
      nextChasing =
        absDx <= ENEMY_AI_CONFIG.loseRangeX && dy <= ENEMY_AI_CONFIG.detectRangeY * 1.35;
    } else {
      nextChasing = isPlayerInEnemyFov({
        enemyX,
        enemyY,
        dir: nextDir,
        playerX,
        playerY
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

  const speed = nextChasing
    ? Math.round(baseSpeed * ENEMY_AI_CONFIG.chaseSpeedMultiplier)
    : baseSpeed;

  return {
    dir: nextDir,
    chasing: nextChasing,
    speed,
    velocityX: nextDir * speed
  };
}
