import { describe, expect, it } from 'vitest';
import {
  createIdleState,
  IDLE_TIMEOUT_S,
  pickRandomIdleAction,
  stepIdleState
} from '../src/logic/idle-actions.js';

describe('idle actions state logic (20s inactivity)', () => {
  it('dispara uma ação aleatória após 20 segundos sem comandos no chão', () => {
    let state = createIdleState();

    const mid = stepIdleState(state, { dt: 10, hasInput: false, onGround: true });
    expect(mid.startedAction).toBeNull();
    expect(mid.state.idleSeconds).toBe(10);
    state = mid.state;

    const triggered = stepIdleState(state, {
      dt: IDLE_TIMEOUT_S - 10,
      hasInput: false,
      onGround: true,
      randomValue: 0.5
    });
    expect(triggered.startedAction).toBe('dance');
    expect(triggered.state.activeIdleAction).toBe('dance');
  });

  it('cancela imediatamente a ação de ócio e zera o tempo ao apertar qualquer comando', () => {
    const sleeping = { idleSeconds: 25, activeIdleAction: 'sleep' };
    const result = stepIdleState(sleeping, {
      dt: 0.016,
      hasInput: true,
      onGround: true
    });
    expect(result.cancelled).toBe(true);
    expect(result.state.activeIdleAction).toBeNull();
    expect(result.state.idleSeconds).toBe(0);
  });

  it('seleciona entre notebook, dancinha e dormir conforme valor aleatório', () => {
    expect(pickRandomIdleAction(0.05)).toBe('laptop');
    expect(pickRandomIdleAction(0.5)).toBe('dance');
    expect(pickRandomIdleAction(0.95)).toBe('sleep');
  });
});
