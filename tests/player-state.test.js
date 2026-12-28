import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MAX_HP } from '../src/logic/combat.js';
import { MAX_KEYBOARD_AMMO } from '../src/logic/items.js';
import {
  addCollectedSpecialItem,
  addRevealedTrail,
  countAllGlobalPendrives,
  createDefaultPlayerState,
  getGlobalStagePendrives,
  hasCollectedSpecialItem,
  isTrailRevealed,
  loadGlobalPlayerState,
  PLAYER_STATE_STORAGE_KEY,
  recordGlobalStagePendrive,
  resetGlobalPlayerState,
  sanitizePlayerState,
  saveGlobalPlayerState,
  setGlobalDevMode
} from '../src/logic/player-state.js';
import { INITIAL_LIVES, LINES_PER_LIFE, MAX_LIVES } from '../src/logic/stage-flow.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key)
  };
}

describe('global player state', () => {
  it('inicia com 4 vidas, barra vermelha cheia, barra azul vazia e sem itens', () => {
    const state = createDefaultPlayerState();
    expect(state).toEqual({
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
    });
  });

  it('sanitiza valores inválidos mantendo limites globais', () => {
    expect(
      sanitizePlayerState({
        lives: MAX_LIVES + 5,
        hp: -20,
        codeLines: LINES_PER_LIFE + 2,
        score: -100,
        hasBadge: 1,
        keyboardAmmo: MAX_KEYBOARD_AMMO + 3,
        collectedItemsCount: -1,
        pendrivesByStage: { '0': [1], '1-1': [2, 1, 2, 9] },
        collectedSpecialItems: ['1-1:framboesa', '1-1:framboesa', ''],
        houseTrailRevealed: 1
      })
    ).toEqual({
      lives: INITIAL_LIVES,
      hp: MAX_HP,
      maxHp: MAX_HP,
      codeLines: 0,
      score: 0,
      hasBadge: true,
      keyboardAmmo: 0,
      collectedItemsCount: 0,
      pendrivesByStage: { '1-1': [1, 2] },
      collectedSpecialItems: ['1-1:framboesa'],
      houseTrailRevealed: true,
      revealedTrails: ['0-1'],
      mapFirstExitDialogueSeen: false,
      devMode: false,
      computerInternetDown: false,
      computerStillDownIndex: 0
    });
  });

  it('salva, recarrega e zera o estado global do jogador no storage', () => {
    const storage = createMemoryStorage();
    const saved = saveGlobalPlayerState(storage, {
      lives: 5,
      hp: 75,
      codeLines: 6,
      score: 1250,
      hasBadge: true,
      keyboardAmmo: 7,
      collectedItemsCount: 12,
      pendrivesByStage: { '1-1': [1, 3] },
      collectedSpecialItems: ['1-1:framboesa'],
      houseTrailRevealed: true,
      revealedTrails: ['0-1']
    });
    expect(saved.ok).toBe(true);
    expect(storage.getItem(PLAYER_STATE_STORAGE_KEY)).not.toBeNull();

    const loaded = loadGlobalPlayerState(storage);
    expect(loaded).toEqual({
      lives: 5,
      hp: 75,
      maxHp: MAX_HP,
      codeLines: 6,
      score: 1250,
      hasBadge: true,
      keyboardAmmo: 7,
      collectedItemsCount: 12,
      pendrivesByStage: { '1-1': [1, 3] },
      collectedSpecialItems: ['1-1:framboesa'],
      houseTrailRevealed: true,
      revealedTrails: ['0-1'],
      mapFirstExitDialogueSeen: false,
      devMode: false,
      computerInternetDown: false,
      computerStillDownIndex: 0
    });

    const withSpecial = addCollectedSpecialItem(loaded, '1-2:item-secreto');
    expect(hasCollectedSpecialItem(withSpecial, '1-1:framboesa')).toBe(true);
    expect(hasCollectedSpecialItem(withSpecial, '1-2:item-secreto')).toBe(true);

    const withPendrive = recordGlobalStagePendrive(loaded, '1-2', 2);
    expect(getGlobalStagePendrives(withPendrive, '1-2')).toEqual([2]);
    expect(getGlobalStagePendrives(recordGlobalStagePendrive(withPendrive, '0', 1), '0')).toEqual([]);
    expect(countAllGlobalPendrives(withPendrive)).toBe(3);

    const withNext = addRevealedTrail(loaded, 1, 2);
    expect(isTrailRevealed(withNext, 0, 1)).toBe(true);
    expect(isTrailRevealed(withNext, 1, 2)).toBe(true);
    expect(isTrailRevealed(withNext, 2, 3)).toBe(false);

    const reset = resetGlobalPlayerState(storage);
    expect(reset).toEqual(createDefaultPlayerState());
    expect(storage.getItem(PLAYER_STATE_STORAGE_KEY)).toBeNull();
  });

  it('persiste o modo desenvolvedor globalmente e o mantém após reset', () => {
    const storage = createMemoryStorage();
    const initial = loadGlobalPlayerState(storage);
    expect(initial.devMode).toBe(false);

    const enabled = setGlobalDevMode(storage, initial, true);
    expect(enabled.ok).toBe(true);
    expect(enabled.state.devMode).toBe(true);
    expect(loadGlobalPlayerState(storage).devMode).toBe(true);

    const afterReset = resetGlobalPlayerState(storage);
    expect(afterReset.score).toBe(0);
    expect(afterReset.devMode).toBe(true);
    expect(loadGlobalPlayerState(storage).devMode).toBe(true);

    const disabled = setGlobalDevMode(storage, afterReset, false);
    expect(disabled.state.devMode).toBe(false);
    expect(loadGlobalPlayerState(storage).devMode).toBe(false);
  });

  it('persiste e reseta mapFirstExitDialogueSeen e define as 4 falas da primeira saída da casa', () => {
    const storage = createMemoryStorage();
    const initial = loadGlobalPlayerState(storage);
    expect(initial.mapFirstExitDialogueSeen).toBe(false);

    const saved = saveGlobalPlayerState(storage, {
      ...initial,
      mapFirstExitDialogueSeen: true
    });
    expect(saved.state.mapFirstExitDialogueSeen).toBe(true);
    expect(loadGlobalPlayerState(storage).mapFirstExitDialogueSeen).toBe(true);

    const afterReset = resetGlobalPlayerState(storage);
    expect(afterReset.mapFirstExitDialogueSeen).toBe(false);

    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const worldMapCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/world-map-scene.js'),
      'utf8'
    );
    expect(worldMapCode).toContain('Esse não é meu bairro! Onde estou?');
    expect(worldMapCode).toContain('Parecem quatro mundos diferentes...');
    expect(worldMapCode).toContain('Campo... Cachoeira... Neve... Floresta...');
    expect(worldMapCode).toContain('Onde eu já vi essas coisas?');

    const roomZeroCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/room-zero-scene.js'),
      'utf8'
    );
    expect(roomZeroCode).toContain('fromRoomZero: true');
  });
});
