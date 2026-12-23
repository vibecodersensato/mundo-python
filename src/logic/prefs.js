export const PREFS_STORAGE_KEY = 'mundo-python:prefs';
export const PREFS_SCHEMA_VERSION = 1;

export const DEFAULT_PREFS = Object.freeze({
  versaoEsquema: PREFS_SCHEMA_VERSION,
  confortoVisual: false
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
    confortoVisual: typeof parsed.confortoVisual === 'boolean' ? parsed.confortoVisual : false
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
          : false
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
