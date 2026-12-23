import { FIXED_STEP_S } from './physics.js';

export const PLAYER_ACTION_STATES = Object.freeze({
  NORMAL: 'normal',
  TRIP: 'trip',
  KNOCKBACK: 'knockback',
  TEETER: 'teeter',
  CELEBRATE: 'celebrate'
});

export const ACTION_DURATIONS = Object.freeze({
  trip: 0.72,
  knockback: 0.65,
  teeter: 0.55,
  celebrate: 2.6
});

export const KNOCKBACK_VX = 115;
export const KNOCKBACK_VY = -145;
export const TRIP_SLIDE_VX = 82;

export function createPlayerActionState() {
  return {
    action: PLAYER_ACTION_STATES.NORMAL,
    timer: 0,
    pushDir: 0,
    teeterUsedForEdge: false
  };
}

/**
 * Decide se o contato com um inimigo resulta em tropeço (passando pelo inimigo)
 * ou dano frontal com knockback para trás.
 */
export function classifyEnemyImpact({
  playerX = 0,
  enemyX = 0,
  playerVelocityX = 0,
  facingRight = true
} = {}) {
  const movingRight = playerVelocityX > 15;
  const movingLeft = playerVelocityX < -15;
  const passedEnemyCenter =
    (movingRight && playerX >= enemyX - 2) ||
    (movingLeft && playerX <= enemyX + 2);

  if (passedEnemyCenter) {
    const slideDir = movingRight ? 1 : -1;
    return {
      action: PLAYER_ACTION_STATES.TRIP,
      velocityX: slideDir * TRIP_SLIDE_VX,
      velocityY: -40
    };
  }

  // Contato frontal: joga para trás (oposto ao lado do inimigo ou à direção olhada)
  const awayDir = playerX !== enemyX ? (playerX < enemyX ? -1 : 1) : facingRight ? -1 : 1;
  return {
    action: PLAYER_ACTION_STATES.KNOCKBACK,
    velocityX: awayDir * KNOCKBACK_VX,
    velocityY: KNOCKBACK_VY
  };
}

export function startPlayerAction(actionState, action, pushDir = 0) {
  return {
    ...actionState,
    action,
    timer: ACTION_DURATIONS[action] || 0.5,
    pushDir
  };
}

export function evaluateEdgeTeeter(
  actionState,
  {
    onGround = false,
    moveDir = 0,
    hasFloorAhead = true,
    hasFloorUnder = true,
    isDangerousDrop = true
  } = {}
) {
  if (!onGround) {
    return {
      triggered: false,
      actionState: actionState.teeterUsedForEdge
        ? { ...actionState, teeterUsedForEdge: false }
        : actionState
    };
  }

  // Se voltou a ter piso sólido à frente, libera o desequilíbrio para a próxima borda
  if (hasFloorAhead) {
    return {
      triggered: false,
      actionState: actionState.teeterUsedForEdge
        ? { ...actionState, teeterUsedForEdge: false }
        : actionState
    };
  }

  // Não desequilibra se o chão está perto ou se há outro bloco logo à frente
  if (!isDangerousDrop) {
    return { triggered: false, actionState };
  }

  // Chegou na ponta andando em direção ao vazio perigoso pela primeira vez nesta borda
  if (
    actionState.action === PLAYER_ACTION_STATES.NORMAL &&
    moveDir !== 0 &&
    hasFloorUnder &&
    !hasFloorAhead &&
    !actionState.teeterUsedForEdge
  ) {
    return {
      triggered: true,
      actionState: {
        ...actionState,
        action: PLAYER_ACTION_STATES.TEETER,
        timer: ACTION_DURATIONS.teeter,
        pushDir: moveDir,
        teeterUsedForEdge: true
      }
    };
  }

  return { triggered: false, actionState };
}

export function stepPlayerAction(actionState, dt = FIXED_STEP_S) {
  if (actionState.action === PLAYER_ACTION_STATES.NORMAL) {
    return actionState;
  }

  const nextTimer = actionState.timer - dt;
  if (nextTimer <= 1e-6) {
    return {
      ...actionState,
      action: PLAYER_ACTION_STATES.NORMAL,
      timer: 0,
      pushDir: 0
    };
  }

  return {
    ...actionState,
    timer: nextTimer
  };
}
