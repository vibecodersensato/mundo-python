import { describe, expect, it } from 'vitest';
import {
  TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT
} from '../src/logic/save-storage.js';
import { WORLDS } from '../src/logic/world-catalog.js';
import {
  clampNodeIndex,
  computePolylineLength,
  getNextNodeIndex,
  getNextUnlockedNodeIndex,
  getStageIdForTrailNode,
  getTrailNodeIndexForStage,
  getTrailNodeLabel,
  getTrailNodePosition,
  getTrailNodeState,
  getTrailSegmentPoints,
  isTrailNodeUnlocked,
  isTrailSegmentInWater,
  NODE_STATES,
  reverseTrailTravel,
  samplePolyline,
  TRAIL_NODE_COUNT,
  TRAIL_NODE_INDICES,
  TRAIL_POINTS
} from '../src/logic/world-map-trail.js';

describe('world map trail navigation logic', () => {
  it('mantém 9 nós (0 a 8) com coordenadas normalizadas dentro do mapa', () => {
    expect(TRAIL_NODE_COUNT).toBe(9);
    expect(TRAIL_NODE_INDICES.length).toBe(9);
    for (const pt of TRAIL_POINTS) {
      expect(pt.x).toBeGreaterThanOrEqual(0);
      expect(pt.x).toBeLessThanOrEqual(1);
      expect(pt.y).toBeGreaterThanOrEqual(0);
      expect(pt.y).toBeLessThanOrEqual(1);
    }
    expect(getTrailNodeLabel(0)).toBe('0 · Casa');
    expect(getTrailNodeLabel(1)).toBe('1 · Fase 1-1');
    expect(getTrailNodeLabel(8)).toBe('8 · Fase 4-2');
    expect(getTrailNodeIndexForStage('1-1')).toBe(1);
    expect(getTrailNodeIndexForStage('4-2')).toBe(8);
    expect(getTrailNodeIndexForStage('desconhecida')).toBe(0);
    expect(getStageIdForTrailNode(0)).toBeNull();
    expect(getStageIdForTrailNode(1)).toBe('1-1');
    expect(getStageIdForTrailNode(8)).toBe('4-2');
    expect(isTrailSegmentInWater(0, 1, 0.5)).toBe(false);
    expect(isTrailSegmentInWater(4, 5, 0.0)).toBe(false);
    expect(isTrailSegmentInWater(4, 5, 0.5)).toBe(true);
    expect(isTrailSegmentInWater(5, 4, 0.5)).toBe(true);
    expect(isTrailSegmentInWater(4, 5, 1.0)).toBe(false);
    expect(clampNodeIndex(-5)).toBe(0);
    expect(clampNodeIndex(99)).toBe(8);
  });

  it('avança em sequência de 0 até 8 e para em 8', () => {
    let current = 0;
    for (let expected = 1; expected <= 8; expected += 1) {
      current = getNextNodeIndex(current, 1);
      expect(current).toBe(expected);
    }
    expect(getNextNodeIndex(8, 1)).toBe(8);
  });

  it('recua em sequência de 8 até 0 e para em 0', () => {
    let current = 8;
    for (let expected = 7; expected >= 0; expected -= 1) {
      current = getNextNodeIndex(current, -1);
      expect(current).toBe(expected);
    }
    expect(getNextNodeIndex(0, -1)).toBe(0);
  });

  it('interpola corretamente ida e volta entre nós adjacentes', () => {
    const forward = getTrailSegmentPoints(0, 1);
    const backward = getTrailSegmentPoints(1, 0);

    expect(forward[0]).toEqual(getTrailNodePosition(0));
    expect(forward[forward.length - 1]).toEqual(getTrailNodePosition(1));
    expect(backward).toEqual([...forward].reverse());
    expect(computePolylineLength(forward)).toBeGreaterThan(0);

    expect(samplePolyline(forward, 0)).toEqual(getTrailNodePosition(0));
    expect(samplePolyline(forward, 1)).toEqual(getTrailNodePosition(1));

    const mid = samplePolyline(forward, 0.5);
    expect(mid.x).toBeGreaterThan(0);
    expect(mid.y).toBeGreaterThan(0);
  });

  it('define 4 mundos com 2 fases cada (8 fases) e meta de 24 pendrives', () => {
    expect(WORLDS.length).toBe(4);
    const totalStages = WORLDS.reduce((acc, w) => acc + w.stages.length, 0);
    expect(totalStages).toBe(8);
    expect(TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT).toBe(24);
  });

  it('libera inicialmente apenas 0 e 1 e desbloqueia a próxima fase somente com todas as anteriores completas', () => {
    const empty = {};
    expect(getTrailNodeState(0, empty)).toBe(NODE_STATES.AVAILABLE);
    expect(getTrailNodeState(1, empty)).toBe(NODE_STATES.AVAILABLE);
    for (let n = 2; n <= 8; n += 1) {
      expect(getTrailNodeState(n, empty)).toBe(NODE_STATES.LOCKED);
      expect(isTrailNodeUnlocked(n, empty)).toBe(false);
    }
    expect(getNextUnlockedNodeIndex(0, 1, empty)).toBe(1);
    expect(getNextUnlockedNodeIndex(1, 1, empty)).toBe(1);

    const after11 = { '1-1': { bestScore: 1000, pendrives: [] } };
    expect(getTrailNodeState(1, after11)).toBe(NODE_STATES.COMPLETED);
    expect(getTrailNodeState(2, after11)).toBe(NODE_STATES.AVAILABLE);
    expect(getTrailNodeState(3, after11)).toBe(NODE_STATES.LOCKED);
    expect(getNextUnlockedNodeIndex(1, 1, after11)).toBe(2);
    expect(getNextUnlockedNodeIndex(2, 1, after11)).toBe(2);

    // Pular fase anterior não libera fases à frente
    const skipped = { '1-2': { bestScore: 1000, pendrives: [] } };
    expect(getTrailNodeState(3, skipped)).toBe(NODE_STATES.LOCKED);
  });

  it('destrava todos os nós de fase (1 a 8) quando o modo desenvolvedor está ativo', () => {
    const empty = {};
    for (let n = 1; n <= 8; n += 1) {
      expect(getTrailNodeState(n, empty, { devMode: true })).toBe(NODE_STATES.AVAILABLE);
      expect(isTrailNodeUnlocked(n, empty, { devMode: true })).toBe(true);
    }
    expect(getNextUnlockedNodeIndex(1, 1, empty, { devMode: true })).toBe(2);
    expect(getNextUnlockedNodeIndex(7, 1, empty, { devMode: true })).toBe(8);

    const with11 = { '1-1': { bestScore: 500, pendrives: [] } };
    expect(getTrailNodeState(1, with11, { devMode: true })).toBe(NODE_STATES.COMPLETED);
  });

  it('inverte imediatamente o deslocamento no meio do trajeto mantendo a posicao exata', () => {
    const seg = getTrailSegmentPoints(1, 2);
    const posBefore = samplePolyline(seg, 0.35);
    const reversed = reverseTrailTravel({
      currentNode: 1,
      targetNode: 2,
      activeSegment: seg,
      moveElapsed: 0.35,
      moveDuration: 1.0
    });

    expect(reversed.currentNode).toBe(2);
    expect(reversed.targetNode).toBe(1);
    expect(reversed.moveElapsed).toBeCloseTo(0.65, 5);
    const posAfter = samplePolyline(reversed.activeSegment, reversed.moveElapsed / 1.0);
    expect(posAfter.x).toBeCloseTo(posBefore.x, 4);
    expect(posAfter.y).toBeCloseTo(posBefore.y, 4);
  });
});
