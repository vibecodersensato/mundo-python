import { MAX_HP } from './combat.js';
import { MAX_KEYBOARD_AMMO } from './items.js';
import { INITIAL_LIVES, LINES_PER_LIFE, MAX_LIVES } from './stage-flow.js';

export const PLAYER_STATE_STORAGE_KEY = 'mundo-python:player-state';
export const PENDRIVES_PER_STAGE_GLOBAL = 3;

export function createDefaultPlayerState() {
  return {
    lives: INITIAL_LIVES,
    hp: MAX_HP,
    maxHp: MAX_HP,
    codeLines: 0,
    score: 0,
    hasBadge: false,
    keyboardAmmo: 0,
    collectedItemsCount: 0,
    pendrivesByStage: {},
    collectedSpecialItems: [],
    houseTrailRevealed: false,
    revealedTrails: [],
    mapFirstExitDialogueSeen: false,
    devMode: false,
    computerInternetDown: false,
    computerStillDownIndex: 0
  };
}

function sanitizeSpecialItems(rawList) {
  if (!Array.isArray(rawList)) {
    return [];
  }
  const unique = new Set();
  for (const key of rawList) {
    if (typeof key === 'string' && key.trim().length > 0) {
      unique.add(key.trim());
    }
  }
  return Array.from(unique).sort();
}

export function hasCollectedSpecialItem(playerState, itemKey) {
  if (!itemKey || !Array.isArray(playerState?.collectedSpecialItems)) {
    return false;
  }
  return playerState.collectedSpecialItems.includes(itemKey);
}

export function addCollectedSpecialItem(playerState, itemKey) {
  const base = sanitizePlayerState(playerState);
  if (!itemKey || typeof itemKey !== 'string' || !itemKey.trim()) {
    return base;
  }
  const nextList = sanitizeSpecialItems([...base.collectedSpecialItems, itemKey.trim()]);
  return {
    ...base,
    collectedSpecialItems: nextList
  };
}

function sanitizeStagePendriveSlots(rawSlots) {
  if (!Array.isArray(rawSlots)) {
    return [];
  }
  const unique = new Set();
  for (const slot of rawSlots) {
    if (Number.isInteger(slot) && slot >= 1 && slot <= PENDRIVES_PER_STAGE_GLOBAL) {
      unique.add(slot);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

function sanitizePendrivesByStage(rawMap) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    return {};
  }
  const cleaned = {};
  for (const [stageId, slots] of Object.entries(rawMap)) {
    // A fase 0 não possui pendrives escondidas
    if (!stageId || stageId === '0') {
      continue;
    }
    const sanitized = sanitizeStagePendriveSlots(slots);
    if (sanitized.length > 0) {
      cleaned[stageId] = sanitized;
    }
  }
  return cleaned;
}

export function getGlobalStagePendrives(playerState, stageId) {
  if (!stageId || stageId === '0') {
    return [];
  }
  return sanitizeStagePendriveSlots(playerState?.pendrivesByStage?.[stageId]);
}

export function recordGlobalStagePendrive(playerState, stageId, slot) {
  const base = sanitizePlayerState(playerState);
  if (!stageId || stageId === '0') {
    return base;
  }
  if (!Number.isInteger(slot) || slot < 1 || slot > PENDRIVES_PER_STAGE_GLOBAL) {
    return base;
  }
  const current = getGlobalStagePendrives(base, stageId);
  const nextSlots = sanitizeStagePendriveSlots([...current, slot]);
  return {
    ...base,
    pendrivesByStage: {
      ...base.pendrivesByStage,
      [stageId]: nextSlots
    }
  };
}

export function countAllGlobalPendrives(playerState) {
  const map = sanitizePendrivesByStage(playerState?.pendrivesByStage);
  let total = 0;
  for (const slots of Object.values(map)) {
    total += slots.length;
  }
  return total;
}

function sanitizeRevealedTrails(rawTrails, houseTrailRevealed) {
  const unique = new Set();
  if (Array.isArray(rawTrails)) {
    for (const key of rawTrails) {
      if (typeof key === 'string' && /^\d+-\d+$/.test(key)) {
        unique.add(key);
      }
    }
  }
  if (houseTrailRevealed) {
    unique.add('0-1');
  }
  return Array.from(unique).sort();
}

export function getTrailSegmentKey(fromNode, toNode) {
  return `${fromNode}-${toNode}`;
}

export function isTrailRevealed(playerState, fromNode, toNode) {
  const key = getTrailSegmentKey(fromNode, toNode);
  if (Array.isArray(playerState?.revealedTrails) && playerState.revealedTrails.includes(key)) {
    return true;
  }
  return key === '0-1' && Boolean(playerState?.houseTrailRevealed);
}

export function addRevealedTrail(playerState, fromNode, toNode) {
  const base = sanitizePlayerState(playerState);
  const key = getTrailSegmentKey(fromNode, toNode);
  const nextTrails = Array.from(new Set([...base.revealedTrails, key])).sort();
  return {
    ...base,
    houseTrailRevealed: base.houseTrailRevealed || key === '0-1',
    revealedTrails: nextTrails
  };
}

export function sanitizePlayerState(raw) {
  const base = createDefaultPlayerState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }

  const lives =
    Number.isInteger(raw.lives) && raw.lives >= 1 && raw.lives <= MAX_LIVES
      ? raw.lives
      : base.lives;

  const hp =
    Number.isFinite(raw.hp) && raw.hp >= 1 && raw.hp <= MAX_HP
      ? Math.round(raw.hp)
      : base.hp;

  const codeLines =
    Number.isInteger(raw.codeLines) &&
    raw.codeLines >= 0 &&
    raw.codeLines < LINES_PER_LIFE
      ? raw.codeLines
      : base.codeLines;

  const score =
    Number.isFinite(raw.score) && raw.score >= 0 ? Math.floor(raw.score) : 0;

  const hasBadge = Boolean(raw.hasBadge);

  const keyboardAmmo =
    Number.isInteger(raw.keyboardAmmo) &&
    raw.keyboardAmmo >= 0 &&
    raw.keyboardAmmo <= MAX_KEYBOARD_AMMO
      ? raw.keyboardAmmo
      : 0;

  const collectedItemsCount =
    Number.isInteger(raw.collectedItemsCount) && raw.collectedItemsCount >= 0
      ? raw.collectedItemsCount
      : 0;

  const pendrivesByStage = sanitizePendrivesByStage(raw.pendrivesByStage);
  const collectedSpecialItems = sanitizeSpecialItems(raw.collectedSpecialItems);
  const houseTrailRevealed = Boolean(raw.houseTrailRevealed);
  const revealedTrails = sanitizeRevealedTrails(raw.revealedTrails, houseTrailRevealed);
  const mapFirstExitDialogueSeen = Boolean(raw.mapFirstExitDialogueSeen);
  const devMode = Boolean(raw.devMode);
  const computerInternetDown = Boolean(raw.computerInternetDown);
  const computerStillDownIndex =
    Number.isInteger(raw.computerStillDownIndex) && raw.computerStillDownIndex >= 0
      ? raw.computerStillDownIndex
      : 0;

  return {
    lives,
    hp,
    maxHp: MAX_HP,
    codeLines,
    score,
    hasBadge,
    keyboardAmmo,
    collectedItemsCount,
    pendrivesByStage,
    collectedSpecialItems,
    houseTrailRevealed: houseTrailRevealed || revealedTrails.includes('0-1'),
    revealedTrails,
    mapFirstExitDialogueSeen,
    devMode,
    computerInternetDown,
    computerStillDownIndex
  };
}

export function setGlobalDevMode(storage, currentState, enabled) {
  const base = sanitizePlayerState(currentState);
  return saveGlobalPlayerState(storage, {
    ...base,
    devMode: Boolean(enabled)
  });
}

export function loadGlobalPlayerState(storage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return createDefaultPlayerState();
  }
  try {
    const raw = storage.getItem(PLAYER_STATE_STORAGE_KEY);
    if (!raw) {
      return createDefaultPlayerState();
    }
    return sanitizePlayerState(JSON.parse(raw));
  } catch {
    return createDefaultPlayerState();
  }
}

export function saveGlobalPlayerState(storage, nextState) {
  const sanitized = sanitizePlayerState(nextState);
  if (!storage || typeof storage.setItem !== 'function') {
    return { ok: false, state: sanitized };
  }
  try {
    storage.setItem(PLAYER_STATE_STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true, state: sanitized };
  } catch {
    return { ok: false, state: sanitized };
  }
}

export function resetGlobalPlayerState(storage) {
  const current = loadGlobalPlayerState(storage);
  const defaults = {
    ...createDefaultPlayerState(),
    devMode: Boolean(current.devMode)
  };
  if (!storage || typeof storage.removeItem !== 'function') {
    return defaults;
  }
  try {
    if (defaults.devMode && typeof storage.setItem === 'function') {
      storage.setItem(PLAYER_STATE_STORAGE_KEY, JSON.stringify(defaults));
    } else {
      storage.removeItem(PLAYER_STATE_STORAGE_KEY);
    }
  } catch {
    // Ignora falha em storage bloqueado
  }
  return defaults;
}
