import { describe, expect, it } from 'vitest';
import { computePopupWaveY, POPUP_WAVE_AMPLITUDE_PX } from '../src/logic/popup-enemy.js';

describe('popup enemy wave flight logic', () => {
  it('oscila verticalmente em onda senoidal ao redor da altura base', () => {
    const baseY = 100;
    const y0 = computePopupWaveY({ baseY, elapsedS: 0 });
    const yPeak = computePopupWaveY({ baseY, elapsedS: 1 / (4 * 0.65) });
    const yTrough = computePopupWaveY({ baseY, elapsedS: 3 / (4 * 0.65) });

    expect(y0).toBeCloseTo(baseY, 3);
    expect(yPeak).toBeCloseTo(baseY + POPUP_WAVE_AMPLITUDE_PX, 2);
    expect(yTrough).toBeCloseTo(baseY - POPUP_WAVE_AMPLITUDE_PX, 2);
  });
});
