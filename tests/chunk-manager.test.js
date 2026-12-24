import { describe, expect, it } from 'vitest';
import {
  CHUNK_WIDTH_PX,
  diffLoadedChunks,
  getActiveChunkRange,
  getChunkIndexForX,
  getMaxChunkIndex,
  isChunkActive
} from '../src/logic/chunk-manager.js';

describe('chunk manager logic', () => {
  it('calcula índices e janela ativa inicial ao redor do começo da fase', () => {
    expect(getChunkIndexForX(48)).toBe(0);
    expect(getChunkIndexForX(CHUNK_WIDTH_PX)).toBe(1);
    expect(getMaxChunkIndex(3200)).toBe(4);

    const startRange = getActiveChunkRange(48, 3200);
    expect(startRange).toEqual({ minChunk: 0, maxChunk: 1 });
    expect(isChunkActive(0, startRange)).toBe(true);
    expect(isChunkActive(1, startRange)).toBe(true);
    expect(isChunkActive(2, startRange)).toBe(false);
  });

  it('calcula chunks a carregar e descarregar conforme o jogador avança ou volta ao checkpoint', () => {
    const loaded = new Set([0, 1]);
    const midRange = getActiveChunkRange(1552, 3200); // chunk 2 -> [1..3]
    expect(midRange).toEqual({ minChunk: 1, maxChunk: 3 });

    const diff = diffLoadedChunks(loaded, midRange);
    expect(diff.toLoad).toEqual([2, 3]);
    expect(diff.toUnload).toEqual([0]);

    // Respawn no início ativa [0..1] e desliga [2..3]
    const loadedMid = new Set([1, 2, 3]);
    const backDiff = diffLoadedChunks(loadedMid, { minChunk: 0, maxChunk: 1 });
    expect(backDiff.toLoad).toEqual([0]);
    expect(backDiff.toUnload).toEqual([2, 3]);
  });
});
