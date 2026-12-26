import { describe, expect, it } from 'vitest';
import {
  createOceanAnimState,
  OCEAN_ANIM_DEFAULTS,
  stepOceanAnimState
} from '../src/logic/underwater-ocean-anim.js';

describe('underwater-ocean-anim — animação suave de ondas e raios de luz', () => {
  it('anima ondas horizontais e oscilação suave dos raios de luz ao longo do tempo', () => {
    const state = createOceanAnimState();
    const initialBottomX = state.rayStates[0].bottomX;
    const initialAlpha = state.rayStates[0].alpha;

    for (let i = 0; i < 60; i += 1) {
      stepOceanAnimState(state, 1 / 60, { comfortMode: false });
    }

    expect(state.waveFrontX).toBeGreaterThan(0);
    expect(state.waveBackX).toBeLessThan(0);
    expect(state.rayStates.length).toBe(OCEAN_ANIM_DEFAULTS.rays.length);
    expect(state.rayStates[0].bottomX).not.toBe(initialBottomX);
    expect(state.rayStates[0].alpha).not.toBe(initialAlpha);
    expect(state.rayStates.every((r) => r.alpha > 0 && r.alpha <= 0.25)).toBe(true);
  });

  it('congela a oscilação quando o modo de conforto visual está ativo', () => {
    const state = createOceanAnimState();
    stepOceanAnimState(state, 0.05, { comfortMode: true });

    expect(state.waveBobY).toBe(0);
    expect(state.waveFrontX).toBe(0);
    expect(state.rayStates[0].topX).toBe(OCEAN_ANIM_DEFAULTS.rays[0].topX);
  });
});
