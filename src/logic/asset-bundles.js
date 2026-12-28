import { WATERFALL_ASSET_PATHS, WATERFALL_TEXTURE_KEYS } from './waterfall-anim.js';

export const OFFLINE_CACHE_STORAGE_KEY = 'mundo-python:offline-cache';
export const OFFLINE_CACHE_SCHEMA_VERSION = 1;
export const APP_CACHE_VERSION = '1.12.0';

export const BACKGROUND_LAYERS = Object.freeze([
  ['bg-ceu', 'assets/images/fase1/fundo/fundo-0-ceu.png'],
  ['bg-nuvens', 'assets/images/fase1/fundo/fundo-1-nuvens.png'],
  ['bg-montanha', 'assets/images/fase1/fundo/fundo-2-montanha.png'],
  ['bg-floresta', 'assets/images/fase1/fundo/fundo-3-floresta.png'],
  ['bg-arvores', 'assets/images/fase1/fundo/fundo-4-arvores.png']
]);

export const TERRAIN_AND_BLOCKS = Object.freeze([
  ['tileset-chao', 'assets/images/fase1/terreno/tileset-chao-16x16.png'],
  ['plataforma-bloco', 'assets/images/fase1/terreno/plataforma-bloco.png'],
  ['plataforma-grande', 'assets/images/fase1/terreno/plataforma-grande.png'],
  ['plataforma-media-dir', 'assets/images/fase1/terreno/plataforma-media-dir.png'],
  ['plataforma-media-esq', 'assets/images/fase1/terreno/plataforma-media-esq.png'],
  ['bloco-comum', 'assets/images/blocos/fase1/bloco-pedra.png'],
  ['bloco-entrada', 'assets/images/blocos/fase1/bloco-item-cheio.png'],
  ['bloco-fixo', 'assets/images/blocos/fase1/bloco-item-vazio.png']
]);

export const CHARACTER_SHEETS = Object.freeze([
  { key: 'personagem-bug-software', habitat: 'terrestre' },
  { key: 'personagem-elefante-php', habitat: 'terrestre' },
  { key: 'personagem-carangueijo-rust', habitat: 'terrestre' },
  { key: 'personagem-gopher-go', habitat: 'terrestre' },
  { key: 'personagem-cobra-amarela-python', habitat: 'terrestre' },
  { key: 'personagem-cobra-azul-python', habitat: 'terrestre' },
  { key: 'personagem-gato-github', habitat: 'terrestre' },
  { key: 'personagem-pato-borracha', habitat: 'anfibio' },
  { key: 'personagem-baleia-docker', habitat: 'aquatico' },
  { key: 'personagem-golfinho-mysql', habitat: 'aquatico' }
]);

export const ITEM_SHEETS = Object.freeze([
  { key: 'item-caneca', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-codigo', frameWidth: 24, frameHeight: 24, frameRate: 14, endFrame: 11 },
  { key: 'item-cracha', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-estrela', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-framboesa', frameWidth: 24, frameHeight: 24, frameRate: 12, endFrame: 11 },
  { key: 'item-pendrive', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-teclado', frameWidth: 24, frameHeight: 24, frameRate: 10 },
  { key: 'item-tecla-teclado', frameWidth: 16, frameHeight: 16, frameRate: 16 }
]);

export const SCENERY_SPRITES = Object.freeze([
  'arbusto',
  'arvore-grande',
  'cipo-arco',
  'cipo-esq',
  'cipo-topo',
  'cogumelos',
  'pedra-grande',
  'pedra-media',
  'pedra-pequena',
  'placa-seta',
  'samambaia',
  'toco-arvore',
  'tronco-caido'
]);

const WATERFALL_IMAGE_ENTRIES = Object.entries(WATERFALL_TEXTURE_KEYS)
  .filter(([name]) => name !== 'crest')
  .map(([name, key]) => ({
    type: 'image',
    key,
    path: WATERFALL_ASSET_PATHS[name]
  }));

export const ASSET_BUNDLES = Object.freeze({
  critical: Object.freeze({
    id: 'critical',
    label: 'Abertura e Mapa',
    assets: Object.freeze([
      { type: 'image', key: 'logo-portrait', path: 'assets/logo.png' },
      {
        type: 'spritesheet',
        key: 'logo-urdume',
        path: 'assets/images/logo-urdume.png',
        frameConfig: { frameWidth: 128, frameHeight: 128 }
      },
      { type: 'image', key: 'titulo-mundo-python', path: 'assets/images/titulo-mundo-python.png' },
      { type: 'image', key: 'mapa-mundo', path: 'assets/images/mapa/mapa-mundo.webp' },
      {
        type: 'image',
        key: 'mapa-professor-pequeno',
        path: 'assets/images/mapa/professor-pequeno.png'
      },
      { type: 'image', key: 'mapa-icones', path: 'assets/images/mapa/mapa-icones.png' },
      {
        type: 'spritesheet',
        key: 'professor',
        path: 'assets/images/professor.png',
        frameConfig: { frameWidth: 24, frameHeight: 32 }
      },
      {
        type: 'spritesheet',
        key: 'professor-acoes',
        path: 'assets/images/professor-acoes.png',
        frameConfig: { frameWidth: 32, frameHeight: 32 }
      },
      {
        type: 'spritesheet',
        key: 'professor-acoes-extra',
        path: 'assets/images/professor-acoes-extra.png',
        frameConfig: { frameWidth: 32, frameHeight: 32 }
      },
      {
        type: 'spritesheet',
        key: 'professor-fantasma',
        path: 'assets/images/professor-fantasma.png',
        frameConfig: { frameWidth: 32, frameHeight: 48 }
      },
      ...CHARACTER_SHEETS.map(({ key }) => ({
        type: 'spritesheet',
        key,
        path: `assets/images/personagens/${key}.png`,
        frameConfig: { frameWidth: 32, frameHeight: 32 }
      })),
      { type: 'audio', key: 'bgm-abertura', path: 'assets/audio/abertura.mp3' },
      { type: 'audio', key: 'sfx-guanabara-queda', path: 'assets/audio/guanabara-queda.mp3' }
    ]),
    cacheOnlyUrls: Object.freeze([
      'assets/favicon.png',
      'assets/audio/mapa.mp3',
      'assets/audio/guanabara-chao.mp3',
      'assets/audio/guanabara-dano.mp3',
      'assets/audio/guanabara-encher-vida.mp3',
      'assets/audio/guanabara-morrer.mp3',
      'assets/audio/guanabara-pulo.mp3',
      'assets/audio/guanabara-surpresa.mp3',
      'assets/audio/guanabara-tiro.mp3',
      'assets/audio/item-bandeira-fase.mp3',
      'assets/audio/item-cafe.mp3',
      'assets/audio/item-codigo.mp3',
      'assets/audio/item-cracha.mp3',
      'assets/audio/item-estrela-surge.mp3',
      'assets/audio/item-impacto-bloco1.mp3',
      'assets/audio/item-impacto-bloco2.mp3',
      'assets/audio/item-pendrive.mp3',
      'assets/audio/item-teclado.mp3',
      'assets/audio/inimigo-morte.mp3',
      'assets/audio/chorus-fim-fase.mp3'
    ])
  }),

  'room-zero': Object.freeze({
    id: 'room-zero',
    label: 'Casa do Professor',
    assets: Object.freeze([
      { type: 'image', key: 'fase-0-cenario', path: 'assets/images/fase0/fase-0-cenario.jpeg' },
      {
        type: 'image',
        key: 'fase-0-cenario-apagado',
        path: 'assets/images/fase0/fase-0-cenario-apagado.jpeg'
      }
    ]),
    cacheOnlyUrls: Object.freeze([
      'assets/images/fase0/youtube/youtube-tela.webp',
      'assets/images/fase0/youtube/youtube-cenario.webp',
      'assets/images/fase0/youtube/youtube-professor.webp',
      'assets/audio/fase0-casa.mp3'
    ])
  }),

  'world-1': Object.freeze({
    id: 'world-1',
    label: 'Mundo 1',
    assets: Object.freeze([
      ...BACKGROUND_LAYERS.map(([key, path]) => ({ type: 'image', key, path })),
      ...TERRAIN_AND_BLOCKS.map(([key, path]) => ({ type: 'image', key, path })),
      ...ITEM_SHEETS.map(({ key, frameWidth, frameHeight }) => ({
        type: 'spritesheet',
        key,
        path: `assets/images/itens/${key}.png`,
        frameConfig: { frameWidth, frameHeight }
      })),
      {
        type: 'spritesheet',
        key: 'mundo-1-chefe-erro-sintaxe',
        path: 'assets/images/mundo-1-chefe-erro-sintaxe.png',
        frameConfig: { frameWidth: 48, frameHeight: 48 }
      },
      {
        type: 'spritesheet',
        key: 'item-bandeira-checkpoint',
        path: 'assets/images/itens/item-bandeira-checkpoint.png',
        frameConfig: { frameWidth: 32, frameHeight: 48 }
      },
      { type: 'image', key: 'item-bloqueio', path: 'assets/images/itens/item-bloqueio.png' },
      { type: 'image', key: 'canteiro-obras', path: 'assets/images/obras/canteiro-obras.jpeg' },
      { type: 'image', key: 'tamagotchi-python', path: 'assets/images/obras/tamagotchi-python.png' },
      ...SCENERY_SPRITES.map((name) => ({
        type: 'image',
        key: name,
        path: `assets/images/fase1/cenario/${name}.png`
      })),
      { type: 'json', key: 'mundo-1-fase-1-raw', path: 'assets/maps/mundo-1-fase-1.json' },
      { type: 'tilemapTiledJSON', key: 'mundo-1-fase-1', path: 'assets/maps/mundo-1-fase-1.json' },
      { type: 'json', key: 'mundo-1-fase-2-raw', path: 'assets/maps/mundo-1-fase-2.json' },
      { type: 'tilemapTiledJSON', key: 'mundo-1-fase-2', path: 'assets/maps/mundo-1-fase-2.json' },
      { type: 'json', key: 'fase-teste-raw', path: 'assets/maps/fase-teste.json' },
      { type: 'tilemapTiledJSON', key: 'fase-teste', path: 'assets/maps/fase-teste.json' }
    ]),
    cacheOnlyUrls: Object.freeze([
      'assets/audio/fase1-1.mp3',
      'assets/audio/fase1-2.mp3'
    ])
  }),

  'world-2': Object.freeze({
    id: 'world-2',
    label: 'Mundo 2',
    assets: Object.freeze([
      {
        type: 'spritesheet',
        key: 'professor-nadando',
        path: 'assets/images/professor-nadando.png',
        frameConfig: { frameWidth: 32, frameHeight: 32 }
      },
      ...WATERFALL_IMAGE_ENTRIES,
      {
        type: 'spritesheet',
        key: WATERFALL_TEXTURE_KEYS.crest,
        path: WATERFALL_ASSET_PATHS.crest,
        frameConfig: { frameWidth: 24, frameHeight: 16 }
      },
      { type: 'json', key: 'mundo-2-fase-1-raw', path: 'assets/maps/mundo-2-fase-1.json' },
      { type: 'tilemapTiledJSON', key: 'mundo-2-fase-1', path: 'assets/maps/mundo-2-fase-1.json' },
      { type: 'image', key: 'sub-oceano', path: 'assets/images/fase2-sub/oceano.png' },
      { type: 'image', key: 'sub-ruinas', path: 'assets/images/fase2-sub/ruinas.png' },
      { type: 'image', key: 'sub-corais', path: 'assets/images/fase2-sub/corais.png' },
      { type: 'image', key: 'sub-chao', path: 'assets/images/fase2-sub/chao.png' },
      { type: 'image', key: 'sub-plataforma-1', path: 'assets/images/fase2-sub/plataforma-1.png' },
      { type: 'image', key: 'sub-plataforma-2', path: 'assets/images/fase2-sub/plataforma-2.png' },
      { type: 'image', key: 'sub-plataforma-3', path: 'assets/images/fase2-sub/plataforma-3.png' },
      { type: 'image', key: 'sub-plataforma-4', path: 'assets/images/fase2-sub/plataforma-4.png' },
      {
        type: 'spritesheet',
        key: 'alavanca-break',
        path: 'assets/images/fase2-sub/alavanca-break.png',
        frameConfig: { frameWidth: 32, frameHeight: 32 }
      },
      {
        type: 'spritesheet',
        key: 'mundo-2-chefe-laco-infinito',
        path: 'assets/images/mundo-2-chefe-laco-infinito.png',
        frameConfig: { frameWidth: 48, frameHeight: 48 }
      }
    ]),
    cacheOnlyUrls: Object.freeze([])
  })
});

export const BACKGROUND_BUNDLE_ORDER = Object.freeze(['room-zero', 'world-1', 'world-2']);

export function getBundleItemCount(bundleId) {
  const bundle = ASSET_BUNDLES[bundleId];
  if (!bundle) {
    return 0;
  }
  const uniquePaths = new Set();
  for (const item of bundle.assets) {
    uniquePaths.add(item.path);
  }
  for (const url of bundle.cacheOnlyUrls || []) {
    uniquePaths.add(url);
  }
  return uniquePaths.size;
}

export function getRequiredBundlesForStage(stageOrScene) {
  const id = String(stageOrScene || '').trim();
  if (!id || id === 'StartScreenScene' || id === 'WorldMapScene' || id === 'GameOverScene') {
    return ['critical'];
  }
  if (id === 'RoomZeroScene' || id === 'room-zero' || id === '0') {
    return ['critical', 'room-zero'];
  }
  if (id === '1-1' || id === '1-2' || id === 'fase-teste') {
    return ['critical', 'world-1'];
  }
  if (
    id === '2-1' ||
    id === '2-2' ||
    id === 'Stage22IntroScene' ||
    id === 'Stage22UnderwaterScene'
  ) {
    return ['critical', 'world-1', 'world-2'];
  }
  return ['critical', 'world-1'];
}

export function createPreloadQueueState(initialReadyBundles = ['critical']) {
  const readySet = new Set(initialReadyBundles.filter((id) => Boolean(ASSET_BUNDLES[id])));
  const pending = BACKGROUND_BUNDLE_ORDER.filter((id) => !readySet.has(id));
  const progressByBundle = {};
  for (const id of BACKGROUND_BUNDLE_ORDER) {
    const total = Math.max(1, getBundleItemCount(id));
    progressByBundle[id] = {
      loaded: readySet.has(id) ? total : 0,
      total
    };
  }
  return {
    ready: Array.from(readySet),
    pending,
    activeBundle: null,
    pausedOffline: false,
    progressByBundle
  };
}

export function prioritizeBundles(state, bundleIds = []) {
  const readySet = new Set(state.ready);
  const requested = [];
  for (const id of bundleIds) {
    if (ASSET_BUNDLES[id] && !readySet.has(id) && !requested.includes(id)) {
      requested.push(id);
    }
  }
  if (requested.length === 0) {
    return state;
  }
  const rest = state.pending.filter((id) => !requested.includes(id));
  return {
    ...state,
    pending: [...requested, ...rest]
  };
}

export function getNextPendingBundle(state) {
  if (state.pausedOffline || state.pending.length === 0) {
    return null;
  }
  return state.pending[0];
}

export function markBundleProgress(state, bundleId, loaded, total) {
  if (!state.progressByBundle[bundleId]) {
    return state;
  }
  const safeTotal = Math.max(1, Number(total) || state.progressByBundle[bundleId].total);
  const safeLoaded = Math.max(0, Math.min(safeTotal, Number(loaded) || 0));
  return {
    ...state,
    activeBundle: bundleId,
    progressByBundle: {
      ...state.progressByBundle,
      [bundleId]: { loaded: safeLoaded, total: safeTotal }
    }
  };
}

export function markBundleCompleted(state, bundleId) {
  if (!ASSET_BUNDLES[bundleId]) {
    return state;
  }
  const ready = state.ready.includes(bundleId) ? state.ready : [...state.ready, bundleId];
  const pending = state.pending.filter((id) => id !== bundleId);
  const prev = state.progressByBundle[bundleId];
  const progressByBundle = prev
    ? {
        ...state.progressByBundle,
        [bundleId]: { loaded: prev.total, total: prev.total }
      }
    : state.progressByBundle;
  return {
    ...state,
    ready,
    pending,
    activeBundle: state.activeBundle === bundleId ? null : state.activeBundle,
    progressByBundle
  };
}

export function setOfflinePaused(state, paused) {
  return {
    ...state,
    pausedOffline: Boolean(paused)
  };
}

export function isAllBundlesReady(state) {
  return state.pending.length === 0;
}

export function computeOverallProgress(state) {
  const entries = Object.values(state.progressByBundle);
  if (entries.length === 0) {
    return 100;
  }
  let loaded = 0;
  let total = 0;
  for (const item of entries) {
    loaded += item.loaded;
    total += item.total;
  }
  if (total <= 0) {
    return 100;
  }
  return Math.max(0, Math.min(100, Math.round((loaded / total) * 100)));
}

export function readOfflineCacheRecord(storage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return null;
  }
  try {
    const raw = storage.getItem(OFFLINE_CACHE_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.versaoEsquema !== OFFLINE_CACHE_SCHEMA_VERSION ||
      typeof parsed.appVersion !== 'string'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function shouldShowOfflineBar(storage, currentVersion = APP_CACHE_VERSION) {
  const record = readOfflineCacheRecord(storage);
  if (!record) {
    return true;
  }
  return record.appVersion !== currentVersion;
}

export function markOfflineCacheReady(
  storage,
  currentVersion = APP_CACHE_VERSION,
  nowIso = new Date().toISOString()
) {
  if (!storage || typeof storage.setItem !== 'function') {
    return false;
  }
  try {
    storage.setItem(
      OFFLINE_CACHE_STORAGE_KEY,
      JSON.stringify({
        versaoEsquema: OFFLINE_CACHE_SCHEMA_VERSION,
        appVersion: currentVersion,
        completedAt: nowIso
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function clearOfflineCacheState(storage) {
  if (!storage || typeof storage.removeItem !== 'function') {
    return false;
  }
  try {
    storage.removeItem(OFFLINE_CACHE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
