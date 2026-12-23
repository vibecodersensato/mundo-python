export const BLOCK_TYPES = Object.freeze({
  COMMON: 'common',
  PROMPT: 'prompt',
  FIXED: 'fixed'
});

export const COMMON_BLOCK_POINTS = 10;

export function createBlockState({
  id,
  type = BLOCK_TYPES.COMMON,
  centerX = 0,
  centerY = 0,
  content = null
} = {}) {
  return {
    id,
    type,
    centerX,
    centerY,
    content,
    broken: false,
    activated: false
  };
}

export function selectHitBlock(headCenterX, candidateBlocks = []) {
  if (!Array.isArray(candidateBlocks) || candidateBlocks.length === 0) {
    return null;
  }

  let best = null;
  let bestDist = Infinity;

  for (const block of candidateBlocks) {
    if (!block || block.broken) {
      continue;
    }
    const dist = Math.abs(block.centerX - headCenterX);
    if (
      dist < bestDist ||
      (dist === bestDist && best !== null && block.centerX < best.centerX)
    ) {
      best = block;
      bestDist = dist;
    }
  }

  return best;
}

export function resolveBlockHit(blockState) {
  if (!blockState || blockState.broken || blockState.type === BLOCK_TYPES.FIXED) {
    return {
      block: blockState,
      action: 'none',
      content: null,
      points: 0
    };
  }

  if (blockState.type === BLOCK_TYPES.COMMON) {
    return {
      block: {
        ...blockState,
        broken: true
      },
      action: 'break',
      content: null,
      points: COMMON_BLOCK_POINTS
    };
  }

  if (blockState.type === BLOCK_TYPES.PROMPT) {
    return {
      block: {
        ...blockState,
        type: BLOCK_TYPES.FIXED,
        activated: true
      },
      action: 'spawn',
      content: blockState.content || 'linha',
      points: 0
    };
  }

  return {
    block: blockState,
    action: 'none',
    content: null,
    points: 0
  };
}
