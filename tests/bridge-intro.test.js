import { describe, expect, it } from 'vitest';
import {
  BRIDGE_INTRO_LAYOUT,
  BRIDGE_INTRO_PHASES,
  createBridgeIntroState,
  stepBridgeIntro,
  triggerBridgeCollapse,
  triggerDirectWaterPlunge
} from '../src/logic/bridge-intro.js';

function advance(state, totalSeconds, options = {}) {
  const stepDt = 0.02;
  const steps = Math.ceil(totalSeconds / stepDt);
  let cur = state;
  const allEvents = [];
  for (let i = 0; i < steps; i += 1) {
    const res = stepBridgeIntro(cur, stepDt, options);
    cur = res.state;
    allEvents.push(...res.events);
  }
  return { state: cur, events: allEvents };
}

describe('bridge-intro — início jogável da fase 2-2 com ponte que quebra ao pisar', () => {
  it('inicia no estado jogável com pontes no tamanho da 2-1 (64px) separadas sobre o abismo', () => {
    const initial = createBridgeIntroState();
    expect(initial.phase).toBe(BRIDGE_INTRO_PHASES.PLAYABLE);
    expect(initial.died).toBe(false);
    expect(BRIDGE_INTRO_LAYOUT.bridgeWidth).toBe(64);
    expect(
      BRIDGE_INTRO_LAYOUT.bridgeLeftX + BRIDGE_INTRO_LAYOUT.bridgeWidth
    ).toBeLessThan(BRIDGE_INTRO_LAYOUT.bridgeRightX - BRIDGE_INTRO_LAYOUT.bridgeWidth);

    const idle = advance(initial, 1.5);
    expect(idle.state.phase).toBe(BRIDGE_INTRO_PHASES.PLAYABLE);
    expect(idle.events).toEqual([]);
  });

  it('quebra a ponte esquerda ao pisar, derruba o professor sem morrer e mergulha na água', () => {
    const initial = createBridgeIntroState();
    const triggered = triggerBridgeCollapse(initial, 'left', {
      playerX: 90,
      playerY: BRIDGE_INTRO_LAYOUT.groundY
    });
    expect(triggered.state.phase).toBe(BRIDGE_INTRO_PHASES.CREAK);
    expect(triggered.events).toEqual(['bridge_creak_start']);

    const { state, events } = advance(triggered.state, 3.0);
    expect(events).toEqual(['bridge_break', 'water_splash', 'submerged_ready']);
    expect(state.bridgeLeftBroken).toBe(true);
    expect(state.bridgeRightBroken).toBe(false);
    expect(state.bridgeLeftAngleDeg).toBeGreaterThan(45);
    expect(state.bridgeRightAngleDeg).toBe(0);
    expect(state.splashTriggered).toBe(true);
    expect(state.died).toBe(false);
    expect(state.phase).toBe(BRIDGE_INTRO_PHASES.SUBMERGED);
  });

  it('quebra também a ponte direita quando o jogador pisa nela', () => {
    const initial = createBridgeIntroState();
    const triggered = triggerBridgeCollapse(initial, 'right', {
      playerX: 224,
      playerY: BRIDGE_INTRO_LAYOUT.groundY
    });

    const { state } = advance(triggered.state, 3.0);
    expect(state.bridgeRightBroken).toBe(true);
    expect(state.bridgeLeftBroken).toBe(false);
    expect(state.bridgeRightAngleDeg).toBeLessThan(-45);
    expect(state.died).toBe(false);
    expect(state.phase).toBe(BRIDGE_INTRO_PHASES.SUBMERGED);
  });

  it('permite cair direto no vão entre as pontes sem morrer, mergulhando na água', () => {
    const initial = createBridgeIntroState();
    const plunged = triggerDirectWaterPlunge(initial, {
      playerX: 160,
      playerY: BRIDGE_INTRO_LAYOUT.waterSurfaceY,
      playerVy: 220
    });
    expect(plunged.events).toEqual(['water_splash']);
    expect(plunged.state.died).toBe(false);

    const { state, events } = advance(plunged.state, 1.2);
    expect(events).toEqual(['submerged_ready']);
    expect(state.phase).toBe(BRIDGE_INTRO_PHASES.SUBMERGED);
    expect(state.died).toBe(false);
  });

  it('suprime o tremor da ponte quando o modo de conforto visual está ativo', () => {
    const initial = createBridgeIntroState();
    const triggered = triggerBridgeCollapse(initial, 'left', {
      playerX: 90,
      playerY: BRIDGE_INTRO_LAYOUT.groundY
    });
    const stepped = stepBridgeIntro(triggered.state, 0.04, { visualComfort: true });
    expect(stepped.state.bridgeJitterX).toBe(0);
    expect(stepped.state.bridgeJitterY).toBe(0);
  });
});
