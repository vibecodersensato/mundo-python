import { describe, expect, it } from 'vitest';
import {
  addPauseReason,
  canResumeFromButton,
  createPauseState,
  getPrimaryPauseReason,
  isPaused,
  resumeFromUser,
  stepStageTimer,
  toggleManualPause
} from '../src/logic/pause-state.js';

describe('pause and orientation state logic', () => {
  it('congela o cronômetro na pausa manual e retoma quando liberado', () => {
    let state = createPauseState();
    state = stepStageTimer(state, 1.5);
    expect(state.elapsedSeconds).toBeCloseTo(1.5);
    expect(isPaused(state)).toBe(false);

    state = toggleManualPause(state);
    expect(isPaused(state)).toBe(true);
    expect(getPrimaryPauseReason(state)).toBe('manual');

    state = stepStageTimer(state, 5);
    expect(state.elapsedSeconds).toBeCloseTo(1.5);

    state = toggleManualPause(state);
    expect(isPaused(state)).toBe(false);

    state = stepStageTimer(state, 2);
    expect(state.elapsedSeconds).toBeCloseTo(3.5);
  });

  it('pausa automaticamente e silencia o som ao perder o foco', () => {
    let state = createPauseState();
    state = addPauseReason(state, 'blur');

    expect(isPaused(state)).toBe(true);
    expect(state.mutedByFocus).toBe(true);
    expect(getPrimaryPauseReason(state)).toBe('blur');

    state = resumeFromUser(state);
    expect(isPaused(state)).toBe(false);
    expect(state.mutedByFocus).toBe(false);
  });

  it('ignora motivo portrait e permite retomar livremente sem bloqueio por orientação', () => {
    let state = createPauseState();
    state = addPauseReason(state, 'portrait');

    expect(isPaused(state)).toBe(false);
    expect(getPrimaryPauseReason(state)).toBe(null);
    expect(canResumeFromButton(state)).toBe(true);

    // Desconexão de joystick continua pausando e pode ser retomada normalmente
    state = addPauseReason(state, 'gamepad-disconnect');
    expect(isPaused(state)).toBe(true);
    expect(getPrimaryPauseReason(state)).toBe('gamepad-disconnect');
    expect(canResumeFromButton(state)).toBe(true);

    state = resumeFromUser(state);
    expect(isPaused(state)).toBe(false);
  });
});
