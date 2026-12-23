export const PAUSE_REASONS = Object.freeze([
  'manual',
  'blur',
  'portrait',
  'gamepad-disconnect'
]);

export function createPauseState() {
  return {
    reasons: [],
    mutedByFocus: false,
    elapsedSeconds: 0
  };
}

export function isPaused(state) {
  return Boolean(state && Array.isArray(state.reasons) && state.reasons.length > 0);
}

export function addPauseReason(state, reason) {
  if (!PAUSE_REASONS.includes(reason)) {
    return state;
  }
  const hasReason = state.reasons.includes(reason);
  const nextReasons = hasReason ? state.reasons : [...state.reasons, reason];
  return {
    ...state,
    reasons: nextReasons,
    mutedByFocus: reason === 'blur' ? true : state.mutedByFocus
  };
}

export function removePauseReason(state, reason) {
  const nextReasons = state.reasons.filter((item) => item !== reason);
  return {
    ...state,
    reasons: nextReasons,
    mutedByFocus: reason === 'blur' ? false : state.mutedByFocus
  };
}

export function toggleManualPause(state) {
  if (state.reasons.includes('manual')) {
    return removePauseReason(state, 'manual');
  }
  if (isPaused(state)) {
    return state;
  }
  return addPauseReason(state, 'manual');
}

export function canResumeFromButton(state) {
  if (!state) {
    return false;
  }
  return !state.reasons.includes('portrait');
}

export function resumeFromUser(state) {
  if (!canResumeFromButton(state)) {
    return state;
  }
  return {
    ...state,
    reasons: state.reasons.filter((item) => item === 'portrait'),
    mutedByFocus: false
  };
}

export function getPrimaryPauseReason(state) {
  if (!isPaused(state)) {
    return null;
  }
  if (state.reasons.includes('portrait')) {
    return 'portrait';
  }
  if (state.reasons.includes('gamepad-disconnect')) {
    return 'gamepad-disconnect';
  }
  if (state.reasons.includes('blur')) {
    return 'blur';
  }
  return state.reasons[0];
}

export function stepStageTimer(state, dtSeconds) {
  if (isPaused(state) || typeof dtSeconds !== 'number' || dtSeconds <= 0) {
    return state;
  }
  return {
    ...state,
    elapsedSeconds: state.elapsedSeconds + dtSeconds
  };
}
