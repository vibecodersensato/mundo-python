export const POPUP_WAVE_AMPLITUDE_PX = 16;
export const POPUP_WAVE_FREQUENCY_HZ = 0.65;

export function computePopupWaveY({
  baseY = 0,
  elapsedS = 0,
  amplitude = POPUP_WAVE_AMPLITUDE_PX,
  frequencyHz = POPUP_WAVE_FREQUENCY_HZ
} = {}) {
  return baseY + Math.sin(elapsedS * Math.PI * 2 * frequencyHz) * amplitude;
}
