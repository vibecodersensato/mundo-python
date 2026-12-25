import { MAX_HP } from './combat.js';
import { INITIAL_LIVES, LINES_PER_LIFE, MAX_LIVES } from './stage-flow.js';

export const SAVE_STORAGE_KEY = 'mundo-python:save';
export const SAVE_PROBE_KEY = 'mundo-python:probe';
export const SAVE_SCHEMA_VERSION = 1;
export const PENDRIVES_PER_STAGE = 3;
export const TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT = 24;

export const STORAGE_UNAVAILABLE_WARNING =
  'O armazenamento local está bloqueado neste navegador. Seu progresso não poderá ser guardado.';

export function createDefaultSave() {
  return {
    versaoEsquema: SAVE_SCHEMA_VERSION,
    lives: INITIAL_LIVES,
    hp: MAX_HP,
    codeLines: 0,
    completedStages: {}
  };
}

export function isStorageAvailable(storage) {
  if (
    !storage ||
    typeof storage.getItem !== 'function' ||
    typeof storage.setItem !== 'function' ||
    typeof storage.removeItem !== 'function'
  ) {
    return false;
  }

  try {
    storage.setItem(SAVE_PROBE_KEY, '1');
    const read = storage.getItem(SAVE_PROBE_KEY);
    storage.removeItem(SAVE_PROBE_KEY);
    return read === '1';
  } catch {
    return false;
  }
}

function sanitizeSlots(rawSlots) {
  if (!Array.isArray(rawSlots)) {
    return [];
  }
  const unique = new Set();
  for (const slot of rawSlots) {
    if (Number.isInteger(slot) && slot >= 1 && slot <= PENDRIVES_PER_STAGE) {
      unique.add(slot);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

function sanitizeCompletedStages(rawCompleted) {
  if (!rawCompleted || typeof rawCompleted !== 'object' || Array.isArray(rawCompleted)) {
    return {};
  }

  const sanitized = {};
  for (const [stageId, entry] of Object.entries(rawCompleted)) {
    if (!stageId || !entry || typeof entry !== 'object' || Array.isArray(entry)) {
      continue;
    }
    const bestScore =
      Number.isFinite(entry.bestScore) && entry.bestScore >= 0
        ? Math.floor(entry.bestScore)
        : 0;
    sanitized[stageId] = {
      bestScore,
      pendrives: sanitizeSlots(entry.pendrives)
    };
  }
  return sanitized;
}

export function loadSave(storage) {
  if (!isStorageAvailable(storage)) {
    return {
      save: createDefaultSave(),
      available: false,
      corrupted: false
    };
  }

  let raw;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return {
      save: createDefaultSave(),
      available: false,
      corrupted: false
    };
  }

  if (raw === null || raw === undefined || raw === '') {
    return {
      save: createDefaultSave(),
      available: true,
      corrupted: false
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      save: createDefaultSave(),
      available: true,
      corrupted: true
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      save: createDefaultSave(),
      available: true,
      corrupted: true
    };
  }

  const lives =
    Number.isInteger(parsed.lives) && parsed.lives >= 1 && parsed.lives <= MAX_LIVES
      ? parsed.lives
      : INITIAL_LIVES;

  const hp =
    Number.isFinite(parsed.hp) && parsed.hp >= 1 && parsed.hp <= MAX_HP
      ? Math.round(parsed.hp)
      : MAX_HP;

  const codeLines =
    Number.isInteger(parsed.codeLines) &&
    parsed.codeLines >= 0 &&
    parsed.codeLines < LINES_PER_LIFE
      ? parsed.codeLines
      : 0;

  return {
    save: {
      versaoEsquema: SAVE_SCHEMA_VERSION,
      lives,
      hp,
      codeLines,
      completedStages: sanitizeCompletedStages(parsed.completedStages)
    },
    available: true,
    corrupted: false
  };
}

export function getStageProgress(save, stageId) {
  const entry = save?.completedStages?.[stageId] || null;
  if (!entry) {
    return {
      completed: false,
      bestScore: 0,
      pendrives: [],
      missingCount: PENDRIVES_PER_STAGE
    };
  }
  const pendrives = sanitizeSlots(entry.pendrives);
  return {
    completed: true,
    bestScore: entry.bestScore || 0,
    pendrives,
    missingCount: Math.max(0, PENDRIVES_PER_STAGE - pendrives.length)
  };
}

export function countTotalPendrives(save) {
  if (!save || !save.completedStages) {
    return 0;
  }
  let total = 0;
  for (const entry of Object.values(save.completedStages)) {
    total += sanitizeSlots(entry?.pendrives).length;
  }
  return total;
}

export function isGoldenOutfitUnlocked(save) {
  return countTotalPendrives(save) >= TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT;
}

export function commitStageCompletion(
  storage,
  currentSave,
  {
    stageId,
    score = 0,
    collectedSlots = [],
    lives = INITIAL_LIVES,
    hp,
    codeLines = 0
  } = {}
) {
  const base = currentSave || createDefaultSave();
  const prev = getStageProgress(base, stageId);
  const mergedSlots = sanitizeSlots([...prev.pendrives, ...collectedSlots]);
  const safeScore = Number.isFinite(score) && score >= 0 ? Math.floor(score) : 0;
  const bestScore = Math.max(prev.bestScore, safeScore);
  const isNewBest = safeScore > prev.bestScore;

  const safeLives =
    Number.isInteger(lives) && lives >= 1 && lives <= MAX_LIVES ? lives : INITIAL_LIVES;
  const rawHp = Number.isFinite(hp) ? hp : base.hp ?? MAX_HP;
  const safeHp = Math.max(1, Math.min(MAX_HP, Math.round(rawHp)));
  const safeLines =
    Number.isInteger(codeLines) && codeLines >= 0 && codeLines < LINES_PER_LIFE
      ? codeLines
      : 0;

  const nextSave = {
    versaoEsquema: SAVE_SCHEMA_VERSION,
    lives: safeLives,
    hp: safeHp,
    codeLines: safeLines,
    completedStages: {
      ...base.completedStages,
      [stageId]: {
        bestScore,
        pendrives: mergedSlots
      }
    }
  };

  if (!isStorageAvailable(storage)) {
    return { ok: false, save: nextSave, isNewBest, bestScore };
  }

  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(nextSave));
    return { ok: true, save: nextSave, isNewBest, bestScore };
  } catch {
    return { ok: false, save: nextSave, isNewBest, bestScore };
  }
}

export function savePlayerVitals(storage, currentSave, { hp, lives, codeLines } = {}) {
  const base = currentSave || createDefaultSave();
  const safeLives =
    Number.isInteger(lives) && lives >= 1 && lives <= MAX_LIVES
      ? lives
      : base.lives ?? INITIAL_LIVES;
  const rawHp = Number.isFinite(hp) ? hp : base.hp ?? MAX_HP;
  const safeHp = Math.max(1, Math.min(MAX_HP, Math.round(rawHp)));
  const safeLines =
    Number.isInteger(codeLines) && codeLines >= 0 && codeLines < LINES_PER_LIFE
      ? codeLines
      : base.codeLines ?? 0;

  const nextSave = {
    versaoEsquema: SAVE_SCHEMA_VERSION,
    lives: safeLives,
    hp: safeHp,
    codeLines: safeLines,
    completedStages: { ...(base.completedStages || {}) }
  };

  if (!isStorageAvailable(storage)) {
    return { ok: false, save: nextSave };
  }

  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(nextSave));
    return { ok: true, save: nextSave };
  } catch {
    return { ok: false, save: nextSave };
  }
}

export function clearStageProgress(storage, currentSave, stageId) {
  const base = currentSave || createDefaultSave();
  const nextCompleted = { ...(base.completedStages || {}) };
  if (stageId && Object.prototype.hasOwnProperty.call(nextCompleted, stageId)) {
    delete nextCompleted[stageId];
  }
  const nextSave = {
    versaoEsquema: SAVE_SCHEMA_VERSION,
    lives: base.lives ?? INITIAL_LIVES,
    hp: base.hp ?? MAX_HP,
    codeLines: base.codeLines ?? 0,
    completedStages: nextCompleted
  };

  if (!isStorageAvailable(storage)) {
    return { ok: false, save: nextSave };
  }

  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(nextSave));
    return { ok: true, save: nextSave };
  } catch {
    return { ok: false, save: nextSave };
  }
}

export function clearSaveProgress(storage) {
  if (!storage || typeof storage.removeItem !== 'function') {
    return false;
  }
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
