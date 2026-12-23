import { describe, expect, it } from 'vitest';
import {
  countActiveParticles,
  createParticlePool,
  emitParticles,
  MAX_PARTICLES,
  stepParticles
} from '../src/logic/particles.js';

describe('particles pool and visual comfort logic', () => {
  it('emite partículas nas 5 ações respeitando teto de 150 reaproveitadas', () => {
    const pool = createParticlePool(MAX_PARTICLES);
    const actions = ['run', 'land', 'block-break', 'enemy-defeat', 'item-collect'];

    for (const action of actions) {
      const res = emitParticles(pool, action, { x: 100, y: 80 }, { visualComfort: false });
      expect(res.emitted).toBeGreaterThan(0);
    }

    // Dispara muitas emissões seguidas para confirmar reaproveitamento e teto de 150
    for (let i = 0; i < 40; i += 1) {
      emitParticles(pool, 'enemy-defeat', { x: 50 + i, y: 50 }, { visualComfort: false });
    }
    expect(countActiveParticles(pool)).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(pool.slots.length).toBe(MAX_PARTICLES);

    // Após avançar o tempo, partículas expiram e liberam slots
    for (let f = 0; f < 60; f += 1) {
      stepParticles(pool, 1 / 60);
    }
    expect(countActiveParticles(pool)).toBe(0);
  });

  it('suprime partículas, tremores e clarões no modo de conforto visual', () => {
    const pool = createParticlePool(MAX_PARTICLES);
    const actions = ['run', 'land', 'block-break', 'enemy-defeat', 'item-collect'];

    for (const action of actions) {
      const res = emitParticles(pool, action, { x: 120, y: 90 }, { visualComfort: true });
      expect(res.emitted).toBe(0);
      expect(res.shakeIntensity).toBe(0);
      expect(res.flashAlpha).toBe(0);
    }

    expect(countActiveParticles(pool)).toBe(0);
  });
});
