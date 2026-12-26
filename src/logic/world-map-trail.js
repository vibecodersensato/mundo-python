export const TRAIL_NODE_COUNT = 9;

export const TRAIL_NODE_LABELS = Object.freeze([
  '0 · Casa',
  '1 · Fase 1-1',
  '2 · Fase 1-2',
  '3 · Fase 2-1',
  '4 · Fase 2-2',
  '5 · Fase 3-1',
  '6 · Fase 3-2',
  '7 · Fase 4-1',
  '8 · Fase 4-2'
]);

/**
 * Polilinha normalizada (0..1) extraída de trilha-mundo.png (2688×1512),
 * exatamente sobre a mesma grade de mapa-mundo.jpeg (2688×1512).
 */
export const TRAIL_POINTS = Object.freeze([
  Object.freeze({ x: 0.1973, y: 0.7804 }), // nó 0
  Object.freeze({ x: 0.2054, y: 0.7672 }),
  Object.freeze({ x: 0.2083, y: 0.7698 }),
  Object.freeze({ x: 0.2336, y: 0.7513 }),
  Object.freeze({ x: 0.2366, y: 0.7328 }),
  Object.freeze({ x: 0.2659, y: 0.6978 }), // nó 1
  Object.freeze({ x: 0.3036, y: 0.664 }),
  Object.freeze({ x: 0.3021, y: 0.6429 }),
  Object.freeze({ x: 0.3264, y: 0.6033 }), // nó 2
  Object.freeze({ x: 0.4152, y: 0.5212 }),
  Object.freeze({ x: 0.4196, y: 0.5132 }),
  Object.freeze({ x: 0.4226, y: 0.455 }),
  Object.freeze({ x: 0.4182, y: 0.4339 }),
  Object.freeze({ x: 0.4122, y: 0.4101 }),
  Object.freeze({ x: 0.3893, y: 0.381 }), // nó 3
  Object.freeze({ x: 0.4494, y: 0.3254 }),
  Object.freeze({ x: 0.4598, y: 0.2619 }),
  Object.freeze({ x: 0.467, y: 0.2479 }), // nó 4
  Object.freeze({ x: 0.4955, y: 0.2778 }),
  Object.freeze({ x: 0.4985, y: 0.3571 }),
  Object.freeze({ x: 0.4807, y: 0.4524 }),
  Object.freeze({ x: 0.4896, y: 0.4762 }),
  Object.freeze({ x: 0.4926, y: 0.5026 }),
  Object.freeze({ x: 0.5015, y: 0.5212 }),
  Object.freeze({ x: 0.4033, y: 0.6243 }),
  Object.freeze({ x: 0.3884, y: 0.6508 }),
  Object.freeze({ x: 0.3854, y: 0.6931 }),
  Object.freeze({ x: 0.3929, y: 0.7063 }),
  Object.freeze({ x: 0.4509, y: 0.7725 }),
  Object.freeze({ x: 0.4628, y: 0.7937 }),
  Object.freeze({ x: 0.4702, y: 0.8386 }),
  Object.freeze({ x: 0.4777, y: 0.8545 }),
  Object.freeze({ x: 0.5565, y: 0.9259 }),
  Object.freeze({ x: 0.6994, y: 0.9524 }),
  Object.freeze({ x: 0.7202, y: 0.9392 }),
  Object.freeze({ x: 0.7232, y: 0.9339 }),
  Object.freeze({ x: 0.7232, y: 0.8386 }),
  Object.freeze({ x: 0.7209, y: 0.7944 }), // nó 5
  Object.freeze({ x: 0.6935, y: 0.7725 }),
  Object.freeze({ x: 0.5595, y: 0.6587 }),
  Object.freeze({ x: 0.5455, y: 0.6507 }), // nó 6
  Object.freeze({ x: 0.5655, y: 0.619 }),
  Object.freeze({ x: 0.6176, y: 0.5661 }),
  Object.freeze({ x: 0.5997, y: 0.5238 }),
  Object.freeze({ x: 0.6131, y: 0.5 }),
  Object.freeze({ x: 0.7068, y: 0.4153 }),
  Object.freeze({ x: 0.7216, y: 0.4056 }), // nó 7
  Object.freeze({ x: 0.7708, y: 0.3545 }),
  Object.freeze({ x: 0.7321, y: 0.2857 }),
  Object.freeze({ x: 0.7513, y: 0.2536 }) // nó 8
]);

export const TRAIL_NODE_INDICES = Object.freeze([0, 5, 8, 14, 17, 37, 40, 46, 49]);

export function clampNodeIndex(index) {
  if (!Number.isFinite(index)) {
    return 0;
  }
  return Math.max(0, Math.min(TRAIL_NODE_COUNT - 1, Math.round(index)));
}

export function getNextNodeIndex(currentIndex, direction) {
  const safeCurrent = clampNodeIndex(currentIndex);
  if (direction > 0) {
    return clampNodeIndex(safeCurrent + 1);
  }
  if (direction < 0) {
    return clampNodeIndex(safeCurrent - 1);
  }
  return safeCurrent;
}

export function getTrailNodePosition(nodeIndex) {
  const safeIndex = clampNodeIndex(nodeIndex);
  return TRAIL_POINTS[TRAIL_NODE_INDICES[safeIndex]];
}

export function getTrailNodeLabel(nodeIndex) {
  const safeIndex = clampNodeIndex(nodeIndex);
  return TRAIL_NODE_LABELS[safeIndex];
}

const STAGE_TO_NODE_INDEX = Object.freeze({
  '1-1': 1,
  '1-2': 2,
  '2-1': 3,
  '2-2': 4,
  '3-1': 5,
  '3-2': 6,
  '4-1': 7,
  '4-2': 8
});

export function getTrailNodeIndexForStage(stageId) {
  return STAGE_TO_NODE_INDEX[stageId] ?? 0;
}

const NODE_INDEX_TO_STAGE = Object.freeze({
  1: '1-1',
  2: '1-2',
  3: '2-1',
  4: '2-2',
  5: '3-1',
  6: '3-2',
  7: '4-1',
  8: '4-2'
});

export function getStageIdForTrailNode(nodeIndex) {
  return NODE_INDEX_TO_STAGE[nodeIndex] ?? null;
}

export const NODE_STATES = Object.freeze({
  AVAILABLE: 'available',
  COMPLETED: 'completed',
  LOCKED: 'locked'
});

/**
 * Estado de cada bolinha do mapa:
 * - Bolinha 0 (Casa): sempre disponível
 * - Bolinha 1 (Fase 1-1): disponível inicialmente
 * - Bolinhas 2..8: só ficam disponíveis quando todas as fases anteriores estiverem concluídas
 */
export function getTrailNodeState(nodeIndex, completedStages = {}, options = {}) {
  const safeIndex = clampNodeIndex(nodeIndex);
  if (safeIndex === 0) {
    return NODE_STATES.AVAILABLE;
  }

  const stageId = getStageIdForTrailNode(safeIndex);
  if (stageId && completedStages?.[stageId]) {
    return NODE_STATES.COMPLETED;
  }

  if (options?.devMode) {
    return NODE_STATES.AVAILABLE;
  }

  for (let prev = 1; prev < safeIndex; prev += 1) {
    const prevStageId = getStageIdForTrailNode(prev);
    if (!prevStageId || !completedStages?.[prevStageId]) {
      return NODE_STATES.LOCKED;
    }
  }

  return NODE_STATES.AVAILABLE;
}

export function isTrailNodeUnlocked(nodeIndex, completedStages = {}, options = {}) {
  return getTrailNodeState(nodeIndex, completedStages, options) !== NODE_STATES.LOCKED;
}

export function getNextUnlockedNodeIndex(
  currentIndex,
  direction,
  completedStages = {},
  options = {}
) {
  const safeCurrent = clampNodeIndex(currentIndex);
  const candidate = getNextNodeIndex(safeCurrent, direction);
  if (candidate === safeCurrent) {
    return safeCurrent;
  }
  return isTrailNodeUnlocked(candidate, completedStages, options) ? candidate : safeCurrent;
}

/**
 * Indica se o deslocamento entre dois nós adjacentes está sobre água
 * (travessia de rio/mar entre a bolinha 4 e a bolinha 5).
 */
export function isTrailSegmentInWater(fromIndex, toIndex, t = 0.5) {
  const a = clampNodeIndex(fromIndex);
  const b = clampNodeIndex(toIndex);
  const isCrossing = (a === 4 && b === 5) || (a === 5 && b === 4);
  if (!isCrossing) {
    return false;
  }
  return t >= 0.04 && t <= 0.96;
}

export function getTrailSegmentPoints(fromIndex, toIndex) {
  const startNode = clampNodeIndex(fromIndex);
  const endNode = clampNodeIndex(toIndex);
  const startPtIdx = TRAIL_NODE_INDICES[startNode];
  const endPtIdx = TRAIL_NODE_INDICES[endNode];

  if (startPtIdx === endPtIdx) {
    return [TRAIL_POINTS[startPtIdx]];
  }
  if (startPtIdx < endPtIdx) {
    return TRAIL_POINTS.slice(startPtIdx, endPtIdx + 1);
  }
  return TRAIL_POINTS.slice(endPtIdx, startPtIdx + 1).reverse();
}

export function computePolylineLength(points) {
  if (!Array.isArray(points) || points.length < 2) {
    return 0;
  }
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

export function samplePolyline(points, t) {
  if (!Array.isArray(points) || points.length === 0) {
    return { x: 0, y: 0 };
  }
  if (points.length === 1 || t <= 0) {
    return { x: points[0].x, y: points[0].y };
  }
  if (t >= 1) {
    const last = points[points.length - 1];
    return { x: last.x, y: last.y };
  }

  const totalLength = computePolylineLength(points);
  if (totalLength === 0) {
    return { x: points[0].x, y: points[0].y };
  }

  const targetDist = t * totalLength;
  let accumulated = 0;

  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen === 0) {
      continue;
    }
    if (accumulated + segLen >= targetDist) {
      const localT = (targetDist - accumulated) / segLen;
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT
      };
    }
    accumulated += segLen;
  }

  const last = points[points.length - 1];
  return { x: last.x, y: last.y };
}

export function reverseTrailTravel({
  currentNode,
  targetNode,
  activeSegment = [],
  moveElapsed = 0,
  moveDuration = 1
} = {}) {
  const safeDuration = Math.max(0.001, Number(moveDuration) || 1);
  const t = Math.max(0, Math.min(1, (Number(moveElapsed) || 0) / safeDuration));
  return {
    currentNode: targetNode,
    targetNode: currentNode,
    activeSegment: [...activeSegment].reverse(),
    moveElapsed: (1 - t) * safeDuration
  };
}
