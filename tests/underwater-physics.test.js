import { describe, expect, it } from 'vitest';
import {
  MAX_FALL_SPEED,
  simulateJumpArc,
  WALK_SPEED
} from '../src/logic/physics.js';
import {
  simulateUnderwaterJumpArc,
  stepUnderwaterHorizontal,
  UNDERWATER_PHYSICS
} from '../src/logic/underwater-physics.js';

describe('underwater-physics — dinâmica subaquática da fase 2-2', () => {
  it('mantém velocidade horizontal menor e aceleração/freio graduais na água', () => {
    expect(UNDERWATER_PHYSICS.walkSpeed).toBeLessThan(WALK_SPEED);

    // Começando parado, não atinge velocidade máxima instantaneamente (sensação mais travada)
    const afterOneFrame = stepUnderwaterHorizontal(0, { moveDir: 1, onGround: true }, 1 / 60);
    expect(afterOneFrame).toBeGreaterThan(0);
    expect(afterOneFrame).toBeLessThan(UNDERWATER_PHYSICS.walkSpeed * 0.25);

    // Ao soltar o botão, desacelera gradualmente pelo arrasto da água
    const afterRelease = stepUnderwaterHorizontal(
      UNDERWATER_PHYSICS.walkSpeed,
      { moveDir: 0, onGround: true },
      1 / 60
    );
    expect(afterRelease).toBeGreaterThan(0);
    expect(afterRelease).toBeLessThan(UNDERWATER_PHYSICS.walkSpeed);
  });

  it('produz saltos mais altos e queda mais lenta do que em terra firme', () => {
    const landArc = simulateJumpArc({ holdFrames: 60 });
    const waterArc = simulateUnderwaterJumpArc({ holdFrames: 90 });

    expect(waterArc.maxHeightPx).toBeGreaterThan(landArc.maxHeightPx);
    expect(waterArc.maxFallObserved).toBeLessThan(MAX_FALL_SPEED * 0.5);
    expect(waterArc.airtimeS).toBeGreaterThan(landArc.airtimeS);
  });

  it('permite apertar o pulo várias vezes na água para nadar cada vez mais alto', () => {
    const singleJump = simulateUnderwaterJumpArc({ holdFrames: 90 });
    const multiSwim = simulateUnderwaterJumpArc({
      holdFrames: 90,
      extraSwimFrames: [20, 40, 60]
    });

    expect(multiSwim.maxHeightPx).toBeGreaterThan(singleJump.maxHeightPx * 1.4);
    expect(multiSwim.airtimeS).toBeGreaterThan(singleJump.airtimeS);
  });

  it('mantém pulo variável na água (toque curto mais baixo que segurando)', () => {
    const shortHop = simulateUnderwaterJumpArc({ holdFrames: 4 });
    const fullJump = simulateUnderwaterJumpArc({ holdFrames: 90 });

    expect(shortHop.maxHeightPx).toBeLessThan(fullJump.maxHeightPx * 0.75);
  });
});
