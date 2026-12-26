export const OCEAN_ANIM_DEFAULTS = Object.freeze({
  waveFrontSpeed: 6.5,
  waveBackSpeed: -4.2,
  waveBobAmp: 0.9,
  waveBobFreq: 1.8,
  rays: Object.freeze([
    { topX: 118, topW: 18, bottomX: 54, bottomW: 36, baseAlpha: 0.09, ampAlpha: 0.045, freq: 0.72, phase: 0.0, swayPx: 5.5 },
    { topX: 142, topW: 22, bottomX: 102, bottomW: 42, baseAlpha: 0.11, ampAlpha: 0.05, freq: 0.58, phase: 1.3, swayPx: 6.0 },
    { topX: 164, topW: 24, bottomX: 152, bottomW: 46, baseAlpha: 0.12, ampAlpha: 0.05, freq: 0.65, phase: 2.4, swayPx: 5.0 },
    { topX: 186, topW: 20, bottomX: 204, bottomW: 40, baseAlpha: 0.1, ampAlpha: 0.045, freq: 0.81, phase: 3.7, swayPx: 6.5 },
    { topX: 208, topW: 16, bottomX: 256, bottomW: 34, baseAlpha: 0.08, ampAlpha: 0.04, freq: 0.69, phase: 4.9, swayPx: 5.0 }
  ])
});

export function createOceanAnimState() {
  return {
    elapsed: 0,
    waveFrontX: 0,
    waveBackX: 0,
    waveBobY: 0,
    rayStates: OCEAN_ANIM_DEFAULTS.rays.map((ray) => ({
      topX: ray.topX,
      topW: ray.topW,
      bottomX: ray.bottomX,
      bottomW: ray.bottomW,
      alpha: ray.baseAlpha
    }))
  };
}

export function stepOceanAnimState(state, dt = 0, { comfortMode = false } = {}) {
  const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
  if (comfortMode) {
    state.waveBobY = 0;
    for (let i = 0; i < OCEAN_ANIM_DEFAULTS.rays.length; i += 1) {
      const ray = OCEAN_ANIM_DEFAULTS.rays[i];
      const target = state.rayStates[i];
      target.topX = ray.topX;
      target.bottomX = ray.bottomX;
      target.alpha = ray.baseAlpha * 0.7;
    }
    return state;
  }

  state.elapsed += safeDt;
  state.waveFrontX += OCEAN_ANIM_DEFAULTS.waveFrontSpeed * safeDt;
  state.waveBackX += OCEAN_ANIM_DEFAULTS.waveBackSpeed * safeDt;
  state.waveBobY = Math.sin(state.elapsed * OCEAN_ANIM_DEFAULTS.waveBobFreq) * OCEAN_ANIM_DEFAULTS.waveBobAmp;

  for (let i = 0; i < OCEAN_ANIM_DEFAULTS.rays.length; i += 1) {
    const ray = OCEAN_ANIM_DEFAULTS.rays[i];
    const target = state.rayStates[i];
    const wave = Math.sin(state.elapsed * ray.freq + ray.phase);
    const sway = Math.cos(state.elapsed * (ray.freq * 0.65) + ray.phase) * ray.swayPx;
    target.topX = ray.topX + sway * 0.35;
    target.bottomX = ray.bottomX + sway;
    target.alpha = Math.max(0.02, ray.baseAlpha + wave * ray.ampAlpha);
  }

  return state;
}
