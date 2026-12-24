import { describe, expect, it } from 'vitest';
import {
  TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT
} from '../src/logic/save-storage.js';
import { WORLDS } from '../src/logic/world-catalog.js';
import {
  clampNodeIndex,
  computePolylineLength,
  getNextNodeIndex,
  getStageIdForTrailNode,
  getTrailNodeIndexForStage,
  getTrailNodeLabel,
  getTrailNodePosition,
  getTrailSegmentPoints,
  isTrailSegmentInWater,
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
});
