export const CHUNK_WIDTH_PX = 640;

export function getChunkIndexForX(x = 0, chunkWidthPx = CHUNK_WIDTH_PX) {
  if (!Number.isFinite(x) || x <= 0) {
    return 0;
  }
  return Math.floor(x / chunkWidthPx);
}

export function getMaxChunkIndex(totalWidthPx = 0, chunkWidthPx = CHUNK_WIDTH_PX) {
  if (!Number.isFinite(totalWidthPx) || totalWidthPx <= 0) {
    return 0;
  }
  return Math.max(0, Math.ceil(totalWidthPx / chunkWidthPx) - 1);
}

export function getActiveChunkRange(
  focusX = 0,
  totalWidthPx = 0,
  { chunkWidthPx = CHUNK_WIDTH_PX, radius = 1 } = {}
) {
  const maxChunk = getMaxChunkIndex(totalWidthPx, chunkWidthPx);
  const center = Math.min(maxChunk, Math.max(0, getChunkIndexForX(focusX, chunkWidthPx)));
  return {
    minChunk: Math.max(0, center - radius),
    maxChunk: Math.min(maxChunk, center + radius)
  };
}

export function isChunkActive(chunkIndex, range) {
  if (!range) {
    return true;
  }
  return chunkIndex >= range.minChunk && chunkIndex <= range.maxChunk;
}

export function diffLoadedChunks(loadedSet, activeRange) {
  const loaded = loadedSet instanceof Set ? loadedSet : new Set(loadedSet || []);
  const toLoad = [];
  const toUnload = [];

  for (let idx = activeRange.minChunk; idx <= activeRange.maxChunk; idx += 1) {
    if (!loaded.has(idx)) {
      toLoad.push(idx);
    }
  }

  for (const idx of loaded) {
    if (!isChunkActive(idx, activeRange)) {
      toUnload.push(idx);
    }
  }

  return { toLoad, toUnload };
}
