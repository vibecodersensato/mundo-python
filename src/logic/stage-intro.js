export const STAGE_INTRO_PHASES = Object.freeze({
  WALK_IN: 'walk_in',
  SALUTE: 'salute',
  DONE: 'done'
});

export const INTRO_WALK_SPEED = 72;
export const INTRO_SALUTE_DURATION_S = 1.25;
export const INTRO_SPAWN_OFFSET_X = -72;

export const STAGE_11_INTRO_DIALOGUE_KEY = '1-1:intro-dialogue';
export const STAGE_11_FRAMBOESA_MUSIC_DELAY_MS = 500;
export const STAGE_11_INTRO_DIALOGUE_LINES = Object.freeze([
  'Estranho! Parece que já estive nesse lugar antes!',
  'Estou me sentindo dentro da aula de Python',
  'Só falta cair uma framboesa dessa árvore...'
]);

export function shouldDeferStage11IntroMusic({
  stageId,
  hasIntroDialogueSeen = false,
  hasFramboesaCollected = false
} = {}) {
  return (
    stageId === '1-1' &&
    !hasIntroDialogueSeen &&
    !hasFramboesaCollected
  );
}

export function createStageIntroState({
  targetX = 56,
  startX = null,
  walkSpeed = INTRO_WALK_SPEED,
  saluteDurationS = INTRO_SALUTE_DURATION_S,
  skipSalute = false
} = {}) {
  const safeTargetX = Number.isFinite(targetX) ? targetX : 56;
  const resolvedStartX =
    Number.isFinite(startX) ? startX : Math.min(-16, safeTargetX + INTRO_SPAWN_OFFSET_X);
  const needsWalk = resolvedStartX < safeTargetX;
  const initialPhase = needsWalk
    ? STAGE_INTRO_PHASES.WALK_IN
    : skipSalute
      ? STAGE_INTRO_PHASES.DONE
      : STAGE_INTRO_PHASES.SALUTE;

  return {
    phase: initialPhase,
    startX: resolvedStartX,
    targetX: safeTargetX,
    walkSpeed: Math.max(1, walkSpeed),
    saluteDurationS: Math.max(0.1, saluteDurationS),
    saluteTimer:
      initialPhase === STAGE_INTRO_PHASES.SALUTE
        ? Math.max(0.1, saluteDurationS)
        : 0,
    skipSalute: Boolean(skipSalute)
  };
}

export function isStageIntroActive(state) {
  return Boolean(state && state.phase !== STAGE_INTRO_PHASES.DONE);
}

export function stepStageIntro(state, dt = 0, { currentX = 0 } = {}) {
  if (!state || state.phase === STAGE_INTRO_PHASES.DONE) {
    return {
      state: state || { phase: STAGE_INTRO_PHASES.DONE },
      velocityX: 0,
      snapX: null,
      phaseChanged: false,
      finished: false
    };
  }

  const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);

  if (state.phase === STAGE_INTRO_PHASES.WALK_IN) {
    const nextX = currentX + state.walkSpeed * safeDt;
    if (nextX >= state.targetX || currentX >= state.targetX) {
      if (state.skipSalute) {
        return {
          state: {
            ...state,
            phase: STAGE_INTRO_PHASES.DONE,
            saluteTimer: 0
          },
          velocityX: 0,
          snapX: state.targetX,
          phaseChanged: true,
          finished: true
        };
      }
      return {
        state: {
          ...state,
          phase: STAGE_INTRO_PHASES.SALUTE,
          saluteTimer: state.saluteDurationS
        },
        velocityX: 0,
        snapX: state.targetX,
        phaseChanged: true,
        finished: false
      };
    }

    return {
      state,
      velocityX: state.walkSpeed,
      snapX: null,
      phaseChanged: false,
      finished: false
    };
  }

  if (state.phase === STAGE_INTRO_PHASES.SALUTE) {
    const nextTimer = state.saluteTimer - safeDt;
    if (nextTimer <= 1e-6) {
      return {
        state: {
          ...state,
          phase: STAGE_INTRO_PHASES.DONE,
          saluteTimer: 0
        },
        velocityX: 0,
        snapX: null,
        phaseChanged: true,
        finished: true
      };
    }

    return {
      state: {
        ...state,
        saluteTimer: nextTimer
      },
      velocityX: 0,
      snapX: null,
      phaseChanged: false,
      finished: false
    };
  }

  return {
    state,
    velocityX: 0,
    snapX: null,
    phaseChanged: false,
    finished: false
  };
}
