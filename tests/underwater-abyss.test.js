import { describe, expect, it } from 'vitest';
import {
  ABYSS_PHYSICS,
  buildFloorSegments,
  computeAbyssCurrentPull
} from '../src/logic/underwater-abyss.js';

describe('underwater-abyss — abismos escuros com correnteza descendente', () => {
  const abysses = [
    { x: 344, width: 56 },
    { x: 856, width: 64 }
  ];

  it('divide o chão em segmentos sólidos respeitando os vãos dos abismos', () => {
    const segments = buildFloorSegments(1280, abysses);
    expect(segments).toEqual([
      { x: 0, width: 344 },
      { x: 400, width: 456 },
      { x: 920, width: 360 }
    ]);
  });

  it('não puxa o jogador quando está longe ou muito acima da zona de sucção', () => {
    const far = computeAbyssCurrentPull(150, 145, abysses, 150);
    expect(far.pullAccelY).toBe(0);
    expect(far.isLethal).toBe(false);

    const high = computeAbyssCurrentPull(370, 50, abysses, 150);
    expect(high.pullAccelY).toBe(0);
    expect(high.isLethal).toBe(false);
  });

  it('aumenta o puxão de correnteza conforme o jogador se aproxima do abismo e mata ao cair fundo', () => {
    const upper = computeAbyssCurrentPull(372, 110, abysses, 150);
    const mouth = computeAbyssCurrentPull(372, 148, abysses, 150);

    expect(upper.pullAccelY).toBeGreaterThan(0);
    expect(mouth.pullAccelY).toBeGreaterThan(upper.pullAccelY);
    expect(mouth.isLethal).toBe(false);

    const deep = computeAbyssCurrentPull(
      372,
      150 + ABYSS_PHYSICS.lethalDepthBelowFloorPx,
      abysses,
      150
    );
    expect(deep.isLethal).toBe(true);
  });
});
