import {
  APP_CACHE_VERSION,
  ASSET_BUNDLES,
  CHARACTER_SHEETS,
  clearOfflineCacheState,
  computeOverallProgress,
  createPreloadQueueState,
  getBundleItemCount,
  getNextPendingBundle,
  getRequiredBundlesForStage,
  isAllBundlesReady,
  ITEM_SHEETS,
  markBundleCompleted,
  markBundleProgress,
  markOfflineCacheReady,
  prioritizeBundles,
  setOfflinePaused,
  shouldShowOfflineBar
} from '../logic/asset-bundles.js';
import { loadPrefs } from '../logic/prefs.js';
import { WATERFALL_DEFAULTS, WATERFALL_TEXTURE_KEYS } from '../logic/waterfall-anim.js';
import { showLoadError } from '../ui/error-overlay.js';
import { createOfflineProgressBar } from '../ui/offline-progress-bar.js';

const MINI_OVERLAY_ID = 'mundo-python-stage-loading-overlay';
const managersByGame = new WeakMap();
let activeBundleManager = null;

export function getActiveBundleManager() {
  return activeBundleManager;
}

export function enqueueBundleAssets(scene, bundleId) {
  const bundle = ASSET_BUNDLES[bundleId];
  if (!bundle || !scene?.load) {
    return 0;
  }
  let queued = 0;
  for (const item of bundle.assets) {
    if (item.type === 'image') {
      if (!scene.textures.exists(item.key)) {
        scene.load.image(item.key, item.path);
        queued += 1;
      }
    } else if (item.type === 'spritesheet') {
      if (!scene.textures.exists(item.key)) {
        scene.load.spritesheet(item.key, item.path, item.frameConfig);
        queued += 1;
      }
    } else if (item.type === 'json') {
      if (!scene.cache.json.exists(item.key)) {
        scene.load.json(item.key, item.path);
        queued += 1;
      }
    } else if (item.type === 'tilemapTiledJSON') {
      if (!scene.cache.tilemap.exists(item.key)) {
        scene.load.tilemapTiledJSON(item.key, item.path);
        queued += 1;
      }
    } else if (item.type === 'audio') {
      if (!scene.cache.audio.exists(item.key)) {
        scene.load.audio(item.key, item.path);
        queued += 1;
      }
    }
  }
  return queued;
}

export function registerBundleAnimations(anims, bundleId) {
  if (!anims) {
    return;
  }

  if (bundleId === 'critical') {
    if (!anims.exists('professor-idle')) {
      anims.create({
        key: 'professor-idle',
        frames: anims.generateFrameNumbers('professor', { start: 0, end: 3 }),
        frameRate: 6,
        repeat: -1
      });
    }
    if (!anims.exists('professor-walk')) {
      anims.create({
        key: 'professor-walk',
        frames: anims.generateFrameNumbers('professor', { start: 6, end: 11 }),
        frameRate: 10,
        repeat: -1
      });
    }
    if (!anims.exists('professor-run')) {
      anims.create({
        key: 'professor-run',
        frames: anims.generateFrameNumbers('professor', { start: 6, end: 11 }),
        frameRate: 16,
        repeat: -1
      });
    }
    if (!anims.exists('professor-jump')) {
      anims.create({
        key: 'professor-jump',
        frames: [{ key: 'professor', frame: 13 }],
        frameRate: 1,
        repeat: 0
      });
    }
    if (!anims.exists('professor-fall')) {
      anims.create({
        key: 'professor-fall',
        frames: [{ key: 'professor', frame: 14 }],
        frameRate: 1,
        repeat: 0
      });
    }

    const professorExtraAnims = [
      { key: 'professor-trip', start: 0, end: 5, frameRate: 10, repeat: 0 },
      { key: 'professor-knockback', start: 6, end: 11, frameRate: 10, repeat: 0 },
      { key: 'professor-teeter', start: 12, end: 17, frameRate: 11, repeat: 0 },
      { key: 'professor-celebrate', start: 18, end: 21, frameRate: 7, repeat: 0 }
    ];
    for (const cfg of professorExtraAnims) {
      if (!anims.exists(cfg.key)) {
        anims.create({
          key: cfg.key,
          frames: anims.generateFrameNumbers('professor-acoes', {
            start: cfg.start,
            end: cfg.end
          }),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    const professorExtra2Anims = [
      { key: 'professor-die', frames: [0, 1, 2, 3, 4, 5], frameRate: 6, repeat: 0 },
      { key: 'professor-laptop-enter', frames: [6, 7, 8, 10], frameRate: 6, repeat: 0 },
      { key: 'professor-laptop-loop', frames: [10, 9, 10, 11], frameRate: 5, repeat: -1 },
      { key: 'professor-dance', frames: [12, 13, 14, 15, 16, 17], frameRate: 8, repeat: -1 },
      { key: 'professor-sleep-enter', frames: [18, 19, 20], frameRate: 5, repeat: 0 },
      { key: 'professor-sleep-loop', frames: [21, 22, 23, 22], frameRate: 2.5, repeat: -1 }
    ];
    for (const cfg of professorExtra2Anims) {
      if (!anims.exists(cfg.key)) {
        anims.create({
          key: cfg.key,
          frames: cfg.frames.map((frame) => ({
            key: 'professor-acoes-extra',
            frame
          })),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    if (!anims.exists('professor-fantasma-subir')) {
      anims.create({
        key: 'professor-fantasma-subir',
        frames: anims.generateFrameNumbers('professor-fantasma', { start: 0, end: 5 }),
        frameRate: 9,
        repeat: -1
      });
    }

    for (const { key } of CHARACTER_SHEETS) {
      if (!anims.exists(`${key}-idle`)) {
        anims.create({
          key: `${key}-idle`,
          frames: anims.generateFrameNumbers(key, { start: 0, end: 3 }),
          frameRate: 6,
          repeat: -1
        });
      }
      if (!anims.exists(`${key}-walk`)) {
        anims.create({
          key: `${key}-walk`,
          frames: anims.generateFrameNumbers(key, { start: 6, end: 11 }),
          frameRate: 8,
          repeat: -1
        });
      }
    }

    if (!anims.exists('personagem-carangueijo-rust-guard')) {
      anims.create({
        key: 'personagem-carangueijo-rust-guard',
        frames: anims.generateFrameNumbers('personagem-carangueijo-rust', {
          start: 13,
          end: 14
        }),
        frameRate: 5,
        repeat: -1
      });
    }
    return;
  }

  if (bundleId === 'world-1') {
    const bossAnims = [
      { key: 'chefe-erro-sintaxe-fechado', start: 0, end: 5, frameRate: 8, repeat: -1 },
      { key: 'chefe-erro-sintaxe-abrindo', start: 6, end: 11, frameRate: 7, repeat: 0 },
      { key: 'chefe-erro-sintaxe-aberto', start: 12, end: 17, frameRate: 8, repeat: -1 },
      { key: 'chefe-erro-sintaxe-atingido', start: 18, end: 23, frameRate: 9, repeat: -1 }
    ];
    for (const cfg of bossAnims) {
      if (!anims.exists(cfg.key)) {
        anims.create({
          key: cfg.key,
          frames: anims.generateFrameNumbers('mundo-1-chefe-erro-sintaxe', {
            start: cfg.start,
            end: cfg.end
          }),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    for (const { key, frameRate, endFrame = 7 } of ITEM_SHEETS) {
      if (!anims.exists(`${key}-spin`)) {
        anims.create({
          key: `${key}-spin`,
          frames: anims.generateFrameNumbers(key, { start: 0, end: endFrame }),
          frameRate,
          repeat: -1
        });
      }
    }

    if (!anims.exists('bandeira-checkpoint-subir')) {
      anims.create({
        key: 'bandeira-checkpoint-subir',
        frames: anims.generateFrameNumbers('item-bandeira-checkpoint', {
          start: 0,
          end: 5
        }),
        frameRate: 10,
        repeat: 0
      });
    }
    if (!anims.exists('bandeira-checkpoint-balancar')) {
      anims.create({
        key: 'bandeira-checkpoint-balancar',
        frames: anims.generateFrameNumbers('item-bandeira-checkpoint', {
          start: 6,
          end: 17
        }),
        frameRate: 8,
        repeat: -1
      });
    }
    return;
  }

  if (bundleId === 'world-2') {
    if (!anims.exists('professor-swim')) {
      anims.create({
        key: 'professor-swim',
        frames: anims.generateFrameNumbers('professor-nadando', { start: 0, end: 5 }),
        frameRate: 8,
        repeat: -1
      });
    }

    const boss2Anims = [
      { key: 'chefe-laco-girando', start: 0, end: 5, frameRate: 10, repeat: -1 },
      { key: 'chefe-laco-ataque', start: 6, end: 11, frameRate: 10, repeat: 0 },
      { key: 'chefe-laco-tonto', start: 12, end: 17, frameRate: 8, repeat: -1 },
      { key: 'chefe-laco-atingido', start: 18, end: 23, frameRate: 10, repeat: 0 }
    ];
    for (const cfg of boss2Anims) {
      if (!anims.exists(cfg.key)) {
        anims.create({
          key: cfg.key,
          frames: anims.generateFrameNumbers('mundo-2-chefe-laco-infinito', {
            start: cfg.start,
            end: cfg.end
          }),
          frameRate: cfg.frameRate,
          repeat: cfg.repeat
        });
      }
    }

    if (!anims.exists('fase2-cachoeira-crista')) {
      anims.create({
        key: 'fase2-cachoeira-crista',
        frames: anims.generateFrameNumbers(WATERFALL_TEXTURE_KEYS.crest, {
          start: 0,
          end: WATERFALL_DEFAULTS.crestFrames - 1
        }),
        frameRate: WATERFALL_DEFAULTS.crestFps,
        repeat: -1
      });
    }
  }
}

function yieldIdle(ms = 30) {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => resolve(), { timeout: ms + 60 });
      return;
    }
    setTimeout(resolve, ms);
  });
}

function showMiniStageOverlay(message = 'Carregando fase…') {
  if (typeof document === 'undefined') {
    return;
  }
  let el = document.getElementById(MINI_OVERLAY_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = MINI_OVERLAY_ID;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText =
      'position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(24,27,39,0.88);color:#F6B94E;font-family:"Press Start 2P",monospace;' +
      'font-size:12px;text-align:center;padding:16px;';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.display = 'flex';
}

function hideMiniStageOverlay() {
  if (typeof document === 'undefined') {
    return;
  }
  const el = document.getElementById(MINI_OVERLAY_ID);
  if (el) {
    el.style.display = 'none';
  }
}

function createBundleManager(game) {
  const storage = typeof window !== 'undefined' ? window.localStorage : null;
  const prefs = loadPrefs(storage);
  const showBar = shouldShowOfflineBar(storage, APP_CACHE_VERSION);

  let state = createPreloadQueueState(['critical']);
  let criticalCacheWarmed = false;
  let isDraining = false;
  let activeLoadPromise = null;

  const bar = createOfflineProgressBar({
    initialVisible: showBar,
    comfortMode: Boolean(prefs?.confortoVisual)
  });

  function getLoaderScene() {
    if (!game?.scene) {
      return null;
    }
    return game.scene.getScene('BootScene') || game.scene.getScenes(true)[0] || null;
  }

  const warmedCacheImages = [];

  async function warmCacheOnlyUrls(bundleId, onStep) {
    const urls = ASSET_BUNDLES[bundleId]?.cacheOnlyUrls || [];
    if (urls.length === 0 || typeof fetch !== 'function') {
      return;
    }
    for (const url of urls) {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Falha ao baixar ${url}`);
      }
      if (typeof res.blob === 'function') {
        await res.blob();
      }
      if (
        typeof Image === 'function' &&
        /\.(?:webp|png|jpe?g|gif|avif)(?:\?|$)/i.test(url)
      ) {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => {});
        }
        warmedCacheImages.push(img);
      }
      onStep();
      await yieldIdle(20);
    }
  }

  function loadPhaserBundle(bundleId, onProgressFraction) {
    return new Promise((resolve, reject) => {
      const loaderScene = getLoaderScene();
      if (!loaderScene?.load) {
        reject(new Error('Cena de carregamento indisponível'));
        return;
      }

      const queued = enqueueBundleAssets(loaderScene, bundleId);
      if (queued === 0) {
        registerBundleAnimations(loaderScene.anims, bundleId);
        onProgressFraction(1);
        resolve();
        return;
      }

      let failedFile = null;
      const onProgress = (value) => {
        onProgressFraction(value);
      };
      const onLoadError = (file) => {
        failedFile = file?.key || file?.src || 'recurso';
      };
      const onComplete = () => {
        loaderScene.load.off('progress', onProgress);
        loaderScene.load.off('loaderror', onLoadError);
        loaderScene.load.off('complete', onComplete);
        if (failedFile) {
          reject(new Error(`Falha ao carregar "${failedFile}"`));
          return;
        }
        registerBundleAnimations(loaderScene.anims, bundleId);
        onProgressFraction(1);
        resolve();
      };

      loaderScene.load.on('progress', onProgress);
      loaderScene.load.on('loaderror', onLoadError);
      loaderScene.load.once('complete', onComplete);
      loaderScene.load.start();
    });
  }

  const listeners = new Set();
  let isClearingAndReloading = false;
  let overrideStatus = null;

  function buildOfflineStatus() {
    if (overrideStatus) {
      return { ...overrideStatus };
    }
    const percent = computeOverallProgress(state);
    const allIds = Object.keys(ASSET_BUNDLES);
    const totalBundles = allIds.length;
    const readyCount = state.ready.length;
    return {
      percent,
      readyCount,
      totalBundles,
      allReady: isAllBundlesReady(state),
      pausedOffline: Boolean(state.pausedOffline),
      reloading: isClearingAndReloading,
      phase: isAllBundlesReady(state) ? 'ready' : 'loading'
    };
  }

  function notifyListeners() {
    const snapshot = buildOfflineStatus();
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch {
        // Ignora erro de listener de UI
      }
    }
  }

  async function warmAllBundleFiles(bundleId, onItemDone) {
    const bundle = ASSET_BUNDLES[bundleId];
    if (!bundle || typeof fetch !== 'function') {
      return;
    }
    const urls = [
      ...(bundle.assets || []).map((a) => a.path),
      ...(bundle.cacheOnlyUrls || [])
    ];
    for (const url of urls) {
      try {
        await fetch(url, { cache: 'reload' });
      } catch {
        // Ignora falha individual se offline
      }
      if (typeof onItemDone === 'function') {
        onItemDone();
      }
    }
  }

  async function loadSingleBundle(bundleId, { forceRefetch = false } = {}) {
    if (!forceRefetch && state.ready.includes(bundleId)) {
      return true;
    }

    const totalItems = Math.max(1, getBundleItemCount(bundleId));
    const cacheOnlyCount = (ASSET_BUNDLES[bundleId]?.cacheOnlyUrls || []).length;
    const phaserCount = Math.max(1, totalItems - cacheOnlyCount);
    let cacheDone = 0;

    const updateProgress = (phaserFraction) => {
      const loaded = Math.min(totalItems, cacheDone + Math.round(phaserFraction * phaserCount));
      state = markBundleProgress(state, bundleId, loaded, totalItems);
      if (showBar) {
        bar.updateProgress(computeOverallProgress(state));
      }
      notifyListeners();
    };

    if (forceRefetch) {
      let fetchedCount = 0;
      await warmAllBundleFiles(bundleId, () => {
        fetchedCount += 1;
        state = markBundleProgress(state, bundleId, fetchedCount, totalItems);
        if (showBar) {
          bar.updateProgress(computeOverallProgress(state));
        }
        notifyListeners();
      });
    } else {
      await loadPhaserBundle(bundleId, updateProgress);
      await warmCacheOnlyUrls(bundleId, () => {
        cacheDone += 1;
        updateProgress(1);
      });
    }

    state = markBundleCompleted(state, bundleId);
    if (showBar) {
      bar.updateProgress(computeOverallProgress(state));
    }

    if (isAllBundlesReady(state)) {
      markOfflineCacheReady(storage, APP_CACHE_VERSION);
      if (showBar) {
        bar.markComplete();
      }
    }
    notifyListeners();
    return true;
  }

  async function drainQueue() {
    if (isDraining) {
      return;
    }
    isDraining = true;
    try {
      if (!criticalCacheWarmed) {
        try {
          await warmCacheOnlyUrls('critical', () => {});
          criticalCacheWarmed = true;
        } catch {
          const isOffline =
            typeof navigator !== 'undefined' && navigator.onLine === false;
          if (isOffline) {
            state = setOfflinePaused(state, true);
            if (showBar) {
              bar.setPausedOffline();
            }
            return;
          }
        }
      }
      while (!isAllBundlesReady(state)) {
        const nextId = getNextPendingBundle(state);
        if (!nextId) {
          break;
        }
        try {
          activeLoadPromise = loadSingleBundle(nextId);
          await activeLoadPromise;
        } catch {
          const isOffline =
            typeof navigator !== 'undefined' && navigator.onLine === false;
          if (isOffline) {
            state = setOfflinePaused(state, true);
            if (showBar) {
              bar.setPausedOffline();
            }
          }
          break;
        } finally {
          activeLoadPromise = null;
        }
        await yieldIdle(40);
      }
    } finally {
      isDraining = false;
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('offline', () => {
      if (!isAllBundlesReady(state)) {
        state = setOfflinePaused(state, true);
        if (showBar) {
          bar.setPausedOffline();
        }
        notifyListeners();
      }
    });
    window.addEventListener('online', () => {
      if (state.pausedOffline && !isAllBundlesReady(state)) {
        state = setOfflinePaused(state, false);
        if (showBar) {
          bar.setResumedOnline();
        }
        notifyListeners();
        drainQueue();
      }
    });
  }

  return {
    getState: () => state,
    getOfflineStatus: () => buildOfflineStatus(),
    subscribe(listener) {
      if (typeof listener !== 'function') {
        return () => {};
      }
      listeners.add(listener);
      listener(buildOfflineStatus());
      return () => {
        listeners.delete(listener);
      };
    },
    async clearAndReloadAll() {
      if (isClearingAndReloading) {
        return;
      }
      isClearingAndReloading = true;
      const allIds = Object.keys(ASSET_BUNDLES);
      const totalBundles = allIds.length;
      const startPercent = computeOverallProgress(state);

      try {
        if (activeLoadPromise) {
          await activeLoadPromise.catch(() => {});
        }

        // 1. Animação rápida esvaziando a barra do valor atual até 0%
        const drainSteps = startPercent > 0 ? 10 : 0;
        for (let step = 1; step <= drainSteps; step += 1) {
          const pct = Math.max(0, Math.round(startPercent * (1 - step / drainSteps)));
          overrideStatus = {
            percent: pct,
            readyCount: Math.round((pct / 100) * totalBundles),
            totalBundles,
            allReady: false,
            pausedOffline: false,
            reloading: true,
            phase: 'clearing'
          };
          bar.updateProgress(pct);
          notifyListeners();
          await yieldIdle(28);
        }

        // 2. Apaga o cache offline real
        clearOfflineCacheState(storage);
        if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }

        state = createPreloadQueueState([]);
        overrideStatus = {
          percent: 0,
          readyCount: 0,
          totalBundles,
          allReady: false,
          pausedOffline: false,
          reloading: true,
          phase: 'loading'
        };
        bar.updateProgress(0);
        notifyListeners();

        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          state = setOfflinePaused(state, true);
          overrideStatus = null;
          bar.setPausedOffline();
          notifyListeners();
          return;
        }

        // 3. Recarrega arquivo por arquivo reportando o progresso real de rede
        const bundleUrlLists = allIds.map((id) => {
          const b = ASSET_BUNDLES[id];
          return [
            ...(b?.assets || []).map((a) => a.path),
            ...(b?.cacheOnlyUrls || [])
          ];
        });
        const totalFiles = Math.max(
          1,
          bundleUrlLists.reduce((acc, list) => acc + list.length, 0)
        );
        let loadedFiles = 0;
        let completedBundles = 0;

        for (let i = 0; i < allIds.length; i += 1) {
          const bundleId = allIds[i];
          const urls = bundleUrlLists[i];
          let bundleLoaded = 0;
          for (const url of urls) {
            if (typeof fetch === 'function') {
              try {
                await fetch(url, { cache: 'reload' });
              } catch {
                // Ignora erro individual se offline
              }
            }
            loadedFiles += 1;
            bundleLoaded += 1;
            const realPct = Math.min(99, Math.round((loadedFiles / totalFiles) * 100));
            state = markBundleProgress(state, bundleId, bundleLoaded, Math.max(1, urls.length));
            overrideStatus = {
              percent: realPct,
              readyCount: completedBundles,
              totalBundles,
              allReady: false,
              pausedOffline: false,
              reloading: true,
              phase: 'loading'
            };
            bar.updateProgress(realPct);
            notifyListeners();
          }
          state = markBundleCompleted(state, bundleId);
          completedBundles += 1;
        }

        markOfflineCacheReady(storage, APP_CACHE_VERSION);
        criticalCacheWarmed = true;
        overrideStatus = null;
        bar.updateProgress(100);
        bar.markComplete();
      } finally {
        overrideStatus = null;
        isClearingAndReloading = false;
        notifyListeners();
      }
    },
    startBackground() {
      if (isAllBundlesReady(state)) {
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        state = setOfflinePaused(state, true);
        if (showBar) {
          bar.setPausedOffline();
        }
        return;
      }
      drainQueue();
    },
    async ensureStageReady(stageOrScene) {
      const required = getRequiredBundlesForStage(stageOrScene);
      const missing = required.filter((id) => !state.ready.includes(id));
      if (missing.length === 0) {
        return true;
      }

      state = prioritizeBundles(state, missing);
      state = setOfflinePaused(state, false);
      showMiniStageOverlay('Carregando fase…');

      try {
        if (activeLoadPromise) {
          await activeLoadPromise.catch(() => {});
        }
        for (const id of missing) {
          if (!state.ready.includes(id)) {
            await loadSingleBundle(id);
          }
        }
        hideMiniStageOverlay();
        if (!isAllBundlesReady(state)) {
          drainQueue();
        }
        return true;
      } catch {
        hideMiniStageOverlay();
        showLoadError(
          'Esta fase ainda não foi salva para jogar offline. Conecte-se à internet e clique em recarregar para continuar sem perder seu progresso.'
        );
        return false;
      }
    }
  };
}

export function getBundleManager(game) {
  if (!game) {
    return null;
  }
  let mgr = managersByGame.get(game);
  if (!mgr) {
    mgr = createBundleManager(game);
    managersByGame.set(game, mgr);
  }
  activeBundleManager = mgr;
  return mgr;
}
