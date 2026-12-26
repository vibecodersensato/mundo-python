import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  APP_CACHE_VERSION,
  ASSET_BUNDLES,
  BACKGROUND_BUNDLE_ORDER,
  clearOfflineCacheState,
  computeOverallProgress,
  createPreloadQueueState,
  getNextPendingBundle,
  getRequiredBundlesForStage,
  isAllBundlesReady,
  markBundleCompleted,
  markBundleProgress,
  markOfflineCacheReady,
  OFFLINE_CACHE_STORAGE_KEY,
  prioritizeBundles,
  readOfflineCacheRecord,
  setOfflinePaused,
  shouldShowOfflineBar
} from '../src/logic/asset-bundles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => {
      data.set(k, String(v));
    },
    removeItem: (k) => {
      data.delete(k);
    }
  };
}

describe('asset-bundles', () => {
  it('pacote critical inclui apenas recursos da abertura e do mapa sem fases jogaveis', () => {
    const criticalPaths = ASSET_BUNDLES.critical.assets.map((a) => a.path);
    expect(criticalPaths).toContain('assets/images/titulo-mundo-python.png');
    expect(criticalPaths).toContain('assets/images/professor.png');
    expect(criticalPaths.some((p) => p.includes('assets/maps/'))).toBe(false);
    expect(criticalPaths.some((p) => p.includes('fase1/'))).toBe(false);
    expect(criticalPaths.some((p) => p.includes('fase2'))).toBe(false);
  });

  it('imagem do mapa e icones pertencem ao pacote critical', () => {
    const criticalKeys = ASSET_BUNDLES.critical.assets.map((a) => a.key);
    expect(criticalKeys).toContain('mapa-mundo');
    expect(criticalKeys).toContain('mapa-professor-pequeno');
    expect(criticalKeys).toContain('mapa-icones');
  });

  it('todos os arquivos declarados nos pacotes existem em app/public/', () => {
    for (const bundle of Object.values(ASSET_BUNDLES)) {
      for (const item of bundle.assets) {
        const fullPath = path.join(PUBLIC_DIR, item.path);
        expect(fs.existsSync(fullPath), `Arquivo ausente: ${item.path}`).toBe(true);
      }
      for (const url of bundle.cacheOnlyUrls || []) {
        const fullPath = path.join(PUBLIC_DIR, url);
        expect(fs.existsSync(fullPath), `Arquivo cacheOnly ausente: ${url}`).toBe(true);
      }
    }
  });

  it('fila de segundo plano segue ordem de prioridade room-zero -> world-1 -> world-2', () => {
    const state = createPreloadQueueState(['critical']);
    expect(state.pending).toEqual(['room-zero', 'world-1', 'world-2']);
    expect(BACKGROUND_BUNDLE_ORDER).toEqual(['room-zero', 'world-1', 'world-2']);
    expect(getNextPendingBundle(state)).toBe('room-zero');
    expect(computeOverallProgress(state)).toBe(0);
    expect(isAllBundlesReady(state)).toBe(false);
  });

  it('prioritizeBundles move pacotes da fase escolhida para o topo da fila', () => {
    let state = createPreloadQueueState(['critical']);
    const req22 = getRequiredBundlesForStage('2-2');
    expect(req22).toEqual(['critical', 'world-1', 'world-2']);

    state = prioritizeBundles(state, req22);
    expect(state.pending).toEqual(['world-1', 'world-2', 'room-zero']);
    expect(getNextPendingBundle(state)).toBe('world-1');
  });

  it('calcula progresso monotônico de 0 a 100 e respeita pausa offline', () => {
    let state = createPreloadQueueState(['critical']);
    state = markBundleProgress(state, 'room-zero', 2, 5);
    const p1 = computeOverallProgress(state);
    expect(p1).toBeGreaterThan(0);
    expect(p1).toBeLessThan(100);

    state = setOfflinePaused(state, true);
    expect(getNextPendingBundle(state)).toBeNull();
    state = setOfflinePaused(state, false);
    expect(getNextPendingBundle(state)).toBe('room-zero');

    state = markBundleCompleted(state, 'room-zero');
    const p2 = computeOverallProgress(state);
    expect(p2).toBeGreaterThanOrEqual(p1);

    state = markBundleCompleted(state, 'world-1');
    state = markBundleCompleted(state, 'world-2');
    expect(computeOverallProgress(state)).toBe(100);
    expect(isAllBundlesReady(state)).toBe(true);
  });

  it('controla supressao da barra por versao no localStorage com fallback seguro', () => {
    const storage = createMemoryStorage();
    expect(shouldShowOfflineBar(storage, APP_CACHE_VERSION)).toBe(true);

    expect(markOfflineCacheReady(storage, APP_CACHE_VERSION, '2026-12-26T15:00:00Z')).toBe(true);
    expect(readOfflineCacheRecord(storage)?.appVersion).toBe(APP_CACHE_VERSION);
    expect(shouldShowOfflineBar(storage, APP_CACHE_VERSION)).toBe(false);
    expect(shouldShowOfflineBar(storage, '9.9.9')).toBe(true);

    storage.setItem(OFFLINE_CACHE_STORAGE_KEY, '{invalido');
    expect(readOfflineCacheRecord(storage)).toBeNull();
    expect(shouldShowOfflineBar(storage, APP_CACHE_VERSION)).toBe(true);

    markOfflineCacheReady(storage, APP_CACHE_VERSION);
    expect(clearOfflineCacheState(storage)).toBe(true);
    expect(readOfflineCacheRecord(storage)).toBeNull();

    const emptyQueue = createPreloadQueueState([]);
    expect(emptyQueue.ready).toEqual([]);
    expect(computeOverallProgress(emptyQueue)).toBe(0);

    expect(shouldShowOfflineBar(null, APP_CACHE_VERSION)).toBe(true);
    expect(markOfflineCacheReady(null, APP_CACHE_VERSION)).toBe(false);
  });
});
