export const ABYSS_PHYSICS = Object.freeze({
  suctionHeightPx: 62,
  horizontalMarginPx: 6,
  minPullAccelY: 110,
  maxPullAccelY: 430,
  maxPullFallSpeed: 185,
  centerPullSpeed: 24,
  lethalDepthBelowFloorPx: 26
});

export function buildFloorSegments(worldWidth, abysses = []) {
  const sorted = [...abysses]
    .filter((a) => Number.isFinite(a?.x) && Number.isFinite(a?.width) && a.width > 0)
    .sort((a, b) => a.x - b.x);

  const segments = [];
  let cursor = 0;
  for (const ab of sorted) {
    const start = Math.max(0, Math.min(worldWidth, ab.x));
    const end = Math.max(start, Math.min(worldWidth, ab.x + ab.width));
    if (start > cursor) {
      segments.push({ x: cursor, width: start - cursor });
    }
    cursor = Math.max(cursor, end);
  }
  if (cursor < worldWidth) {
    segments.push({ x: cursor, width: worldWidth - cursor });
  }
  return segments;
}

export function computeAbyssCurrentPull(
  playerX,
  playerY,
  abysses = [],
  floorY = 150
) {
  let pullAccelY = 0;
  let pullVx = 0;
  let intensity = 0;
  let isLethal = false;
  let activeAbyss = null;

  for (const ab of abysses) {
    const left = ab.x - ABYSS_PHYSICS.horizontalMarginPx;
    const right = ab.x + ab.width + ABYSS_PHYSICS.horizontalMarginPx;
    if (playerX < left || playerX > right) {
      continue;
    }

    const suctionTopY = floorY - ABYSS_PHYSICS.suctionHeightPx;
    if (playerY < suctionTopY) {
      continue;
    }

    const centerX = ab.x + ab.width / 2;
    const halfSpan = ab.width / 2 + ABYSS_PHYSICS.horizontalMarginPx;
    const horizFactor = Math.max(
      0.2,
      1 - Math.abs(playerX - centerX) / Math.max(1, halfSpan)
    );
    const vertProgress = Math.max(
      0,
      Math.min(1, (playerY - suctionTopY) / ABYSS_PHYSICS.suctionHeightPx)
    );
    const localIntensity = vertProgress * horizFactor;

    if (localIntensity > intensity) {
      intensity = localIntensity;
      pullAccelY =
        ABYSS_PHYSICS.minPullAccelY +
        (ABYSS_PHYSICS.maxPullAccelY - ABYSS_PHYSICS.minPullAccelY) * localIntensity;
      const dxCenter = centerX - playerX;
      pullVx =
        Math.abs(dxCenter) > 2
          ? Math.sign(dxCenter) * ABYSS_PHYSICS.centerPullSpeed * localIntensity
          : 0;
      activeAbyss = ab;
    }

    if (
      playerX >= ab.x &&
      playerX <= ab.x + ab.width &&
      playerY >= floorY + ABYSS_PHYSICS.lethalDepthBelowFloorPx
    ) {
      isLethal = true;
      activeAbyss = ab;
    }
  }

  return {
    pullAccelY,
    pullVx,
    intensity,
    isLethal,
    activeAbyss
  };
}
