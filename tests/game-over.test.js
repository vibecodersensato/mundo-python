import { describe, expect, it } from 'vitest';
import { MAX_HP } from '../src/logic/combat.js';
import {
  buildContinuePlayerState,
  computeGhostOrbitState,
  GAME_OVER_OPTIONS,
  resolveGameOverContinueNode,
  stepGameOverSelection
} from '../src/logic/game-over.js';
import { INITIAL_LIVES } from '../src/logic/stage-flow.js';

describe('game-over logic', () => {
  it('expõe as duas opções padrão na ordem CONTINUAR e REINICIAR', () => {
    expect(GAME_OVER_OPTIONS).toEqual(['continue', 'restart']);
  });

  it('alterna corretamente a seleção com wrap-around', () => {
    expect(stepGameOverSelection(0, 1)).toBe(1);
    expect(stepGameOverSelection(1, 1)).toBe(0);
    expect(stepGameOverSelection(0, -1)).toBe(1);
    expect(stepGameOverSelection(1, -1)).toBe(0);
    expect(stepGameOverSelection(0, 0)).toBe(0);
  });

  it('restaura 4 vidas e 100% de HP no CONTINUAR preservando pontuação, barra azul e progresso', () => {
    const next = buildContinuePlayerState({
      lives: 1,
      hp: 20,
      codeLines: 47,
      score: 3850,
      hasBadge: true,
      keyboardAmmo: 6,
      collectedItemsCount: 12,
      pendrivesByStage: { '1-1': [1, 3], '2-1': [2] },
      collectedSpecialItems: ['1-1:framboesa'],
      houseTrailRevealed: true,
      revealedTrails: ['0-1', '1-2'],
      devMode: true
    });

    expect(next.lives).toBe(INITIAL_LIVES);
    expect(next.hp).toBe(MAX_HP);
    expect(next.maxHp).toBe(MAX_HP);
    expect(next.hasBadge).toBe(false);
    expect(next.keyboardAmmo).toBe(0);
    expect(next.score).toBe(3850);
    expect(next.codeLines).toBe(47);
    expect(next.pendrivesByStage).toEqual({ '1-1': [1, 3], '2-1': [2] });
    expect(next.collectedSpecialItems).toEqual(['1-1:framboesa']);
    expect(next.revealedTrails).toEqual(['0-1', '1-2']);
    expect(next.devMode).toBe(true);
  });

  it('resolve o nó correto do mapa para a última fase jogada', () => {
    expect(resolveGameOverContinueNode('1-1')).toBe(1);
    expect(resolveGameOverContinueNode('1-2')).toBe(2);
    expect(resolveGameOverContinueNode('2-1')).toBe(3);
    expect(resolveGameOverContinueNode('2-2')).toBe(4);
    expect(resolveGameOverContinueNode('desconhecida')).toBe(1);
    expect(resolveGameOverContinueNode(null)).toBe(1);
  });

  it('calcula órbita suave do fantasminha alternando frente e trás do professor', () => {
    const start = computeGhostOrbitState(0, 160, 114, { comfortMode: false });
    expect(start.x).toBeGreaterThan(160);
    expect(start.inFront).toBe(true);

    // Aproximadamente meia órbita à frente vs atrás
    const front = computeGhostOrbitState(Math.PI / (2 * 1.55), 160, 114, {
      comfortMode: false
    });
    const back = computeGhostOrbitState((3 * Math.PI) / (2 * 1.55), 160, 114, {
      comfortMode: false
    });

    expect(front.inFront).toBe(true);
    expect(back.inFront).toBe(false);
    expect(front.scale).toBeGreaterThan(back.scale);
    expect(front.alpha).toBeGreaterThan(back.alpha);
  });

  it('reduz amplitude e velocidade da órbita no modo conforto visual', () => {
    const normal = computeGhostOrbitState(0, 160, 114, { comfortMode: false });
    const comfort = computeGhostOrbitState(0, 160, 114, { comfortMode: true });
    expect(comfort.x - 160).toBeLessThan(normal.x - 160);
  });
});
