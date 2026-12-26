import { describe, expect, it } from 'vitest';
import {
  createWaterfallState,
  stepWaterfallState,
  WATERFALL_ASSET_PATHS,
  WATERFALL_DEFAULTS,
  WATERFALL_TEXTURE_KEYS
} from '../src/logic/waterfall-anim.js';

describe('waterfall animation logic', () => {
  it('usa as velocidades padrão aprovadas para o cenário aquático', () => {
    expect(WATERFALL_DEFAULTS.baseSpeed).toBe(95);
    expect(WATERFALL_DEFAULTS.streaksSpeed).toBe(132);
    expect(WATERFALL_DEFAULTS.columnSpeed).toBe(150);
    expect(WATERFALL_DEFAULTS.foamSpeed).toBe(37);
    expect(WATERFALL_TEXTURE_KEYS.base).toBe('fase2-agua-base');
    expect(WATERFALL_ASSET_PATHS.column).toContain('cachoeira-coluna-tile.png');
  });

  it('avança as camadas em velocidades distintas e alterna os quadros da crista', () => {
    const state = createWaterfallState();
    for (let i = 0; i < 10; i += 1) {
      stepWaterfallState(state, 0.05);
    }
    expect(state.elapsed).toBeCloseTo(0.5, 5);
    expect(state.baseY).toBeCloseTo(47.5, 5);
    expect(state.streaksY).toBeCloseTo(66, 5);
    expect(state.columnY).toBeCloseTo(75, 5);
    expect(state.foamBackX).toBeGreaterThan(0);
    expect(state.foamFrontX).toBeLessThan(0);
    expect(state.crestFrame).toBeGreaterThanOrEqual(0);
    expect(state.crestFrame).toBeLessThan(WATERFALL_DEFAULTS.crestFrames);
  });

  it('remove a oscilação vertical da espuma quando o conforto visual está ligado', () => {
    const state = createWaterfallState();
    stepWaterfallState(state, 0.05, { comfortMode: true });
    expect(state.backBobY).toBe(0);
    expect(state.frontBobY).toBe(0);
  });
});
