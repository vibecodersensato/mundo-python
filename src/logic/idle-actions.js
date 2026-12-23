export const IDLE_TIMEOUT_S = 20;
export const IDLE_ACTIONS = Object.freeze(['laptop', 'dance', 'sleep']);

export function createIdleState() {
  return {
    idleSeconds: 0,
    activeIdleAction: null
  };
}

export function pickRandomIdleAction(randomValue = Math.random()) {
  const safe = Number.isFinite(randomValue) ? Math.min(0.999999, Math.max(0, randomValue)) : 0;
  const idx = Math.floor(safe * IDLE_ACTIONS.length);
  return IDLE_ACTIONS[idx];
}

export function stepIdleState(
  state,
  { dt = 0, hasInput = false, onGround = false, canTrigger = true, randomValue } = {}
) {
  const current = state || createIdleState();

  if (hasInput) {
    return {
      state: {
        idleSeconds: 0,
        activeIdleAction: null
      },
      startedAction: null,
      cancelled: current.activeIdleAction !== null
    };
  }

  if (!onGround || !canTrigger) {
    return {
      state: current,
      startedAction: null,
      cancelled: false
    };
  }

  if (current.activeIdleAction !== null) {
    return {
      state: current,
      startedAction: null,
      cancelled: false
    };
  }

  const nextSeconds = current.idleSeconds + (dt > 0 ? dt : 0);
  if (nextSeconds >= IDLE_TIMEOUT_S) {
    const chosen = pickRandomIdleAction(randomValue);
    return {
      state: {
        idleSeconds: nextSeconds,
        activeIdleAction: chosen
      },
      startedAction: chosen,
      cancelled: false
    };
  }

  return {
    state: {
      ...current,
      idleSeconds: nextSeconds
    },
    startedAction: null,
    cancelled: false
  };
}
