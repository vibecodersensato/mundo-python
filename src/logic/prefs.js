export const PREFS_STORAGE_KEY = 'mundo-python:prefs';
export const PREFS_SCHEMA_VERSION = 1;

export const TOUCH_SIZES = Object.freeze(['pequeno', 'medio', 'grande', 'gigante']);
export const TOUCH_POSITIONS = Object.freeze(['baixa', 'media', 'alta']);

export const DEFAULT_PREFS = Object.freeze({
  versaoEsquema: PREFS_SCHEMA_VERSION,
  confortoVisual: false,
  toqueTamanho: 'grande',
  toquePosicao: 'media',
  volumeMusica: 0.5,
  volumeEfeitos: 0.7
});

function parseRawPrefs(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function normalizeTouchSize(value, fallback = DEFAULT_PREFS.toqueTamanho) {
  return TOUCH_SIZES.includes(value) ? value : fallback;
}

function normalizeTouchPosition(value, fallback = DEFAULT_PREFS.toquePosicao) {
  return TOUCH_POSITIONS.includes(value) ? value : fallback;
}

function normalizeVolume(value, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, Number(value.toFixed(2))));
}

export function loadPrefs(storage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { ...DEFAULT_PREFS };
  }

  let raw;
  try {
    raw = storage.getItem(PREFS_STORAGE_KEY);
  } catch {
    return { ...DEFAULT_PREFS };
  }

  const parsed = parseRawPrefs(raw);
  if (!parsed) {
    return { ...DEFAULT_PREFS };
  }

  return {
    versaoEsquema: PREFS_SCHEMA_VERSION,
    confortoVisual: typeof parsed.confortoVisual === 'boolean' ? parsed.confortoVisual : false,
    toqueTamanho: normalizeTouchSize(parsed.toqueTamanho),
    toquePosicao: normalizeTouchPosition(parsed.toquePosicao),
    volumeMusica: normalizeVolume(parsed.volumeMusica, DEFAULT_PREFS.volumeMusica),
    volumeEfeitos: normalizeVolume(parsed.volumeEfeitos, DEFAULT_PREFS.volumeEfeitos)
  };
}

export function savePrefs(storage, partialPrefs = {}) {
  let existing = {};
  if (storage && typeof storage.getItem === 'function') {
    try {
      existing = parseRawPrefs(storage.getItem(PREFS_STORAGE_KEY)) || {};
    } catch {
      existing = {};
    }
  }

  const nextPrefs = {
    ...existing,
    versaoEsquema: PREFS_SCHEMA_VERSION,
    confortoVisual:
      typeof partialPrefs.confortoVisual === 'boolean'
        ? partialPrefs.confortoVisual
        : typeof existing.confortoVisual === 'boolean'
          ? existing.confortoVisual
          : false,
    toqueTamanho: normalizeTouchSize(
      partialPrefs.toqueTamanho,
      normalizeTouchSize(existing.toqueTamanho)
    ),
    toquePosicao: normalizeTouchPosition(
      partialPrefs.toquePosicao,
      normalizeTouchPosition(existing.toquePosicao)
    ),
    volumeMusica: normalizeVolume(
      partialPrefs.volumeMusica,
      normalizeVolume(existing.volumeMusica, DEFAULT_PREFS.volumeMusica)
    ),
    volumeEfeitos: normalizeVolume(
      partialPrefs.volumeEfeitos,
      normalizeVolume(existing.volumeEfeitos, DEFAULT_PREFS.volumeEfeitos)
    )
  };

  if (!storage || typeof storage.setItem !== 'function') {
    return { ok: false, prefs: nextPrefs };
  }

  try {
    storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(nextPrefs));
    return { ok: true, prefs: nextPrefs };
  } catch {
    return { ok: false, prefs: nextPrefs };
  }
}
