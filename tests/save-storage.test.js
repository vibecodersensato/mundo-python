import { describe, expect, it } from 'vitest';
import {
  clearSaveProgress,
  clearStageProgress,
  commitStageCompletion,
  countTotalPendrives,
  createDefaultSave,
  getStageProgress,
  isGoldenOutfitUnlocked,
  isStorageAvailable,
  loadSave,
  SAVE_STORAGE_KEY,
  savePlayerVitals
} from '../src/logic/save-storage.js';
import { PREFS_STORAGE_KEY } from '../src/logic/prefs.js';

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => data.set(key, String(val)),
    removeItem: (key) => data.delete(key)
  };
}

describe('save storage and pendrive collection logic', () => {
  it('salva pendrives, vidas, linhas e recorde somente ao concluir a fase', () => {
    const storage = createMemoryStorage();
    const loadedInitial = loadSave(storage);
    expect(loadedInitial.available).toBe(true);
    expect(loadedInitial.save).toEqual(createDefaultSave());

    // Antes de concluir, nada foi gravado em mundo-python:save
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBeNull();

    const committed = commitStageCompletion(storage, loadedInitial.save, {
      stageId: '1-1',
      score: 2100,
      collectedSlots: [1, 3],
      lives: 6,
      codeLines: 5
    });
    expect(committed.ok).toBe(true);
    expect(committed.isNewBest).toBe(true);

    const reloaded = loadSave(storage);
    expect(reloaded.save.lives).toBe(6);
    expect(reloaded.save.codeLines).toBe(5);
    expect(getStageProgress(reloaded.save, '1-1')).toEqual({
      completed: true,
      bestScore: 2100,
      pendrives: [1, 3],
      missingCount: 1
    });

    // Repetir fase com pontuação menor preserva recorde e une pendrives
    const secondRun = commitStageCompletion(storage, reloaded.save, {
      stageId: '1-1',
      score: 1200,
      collectedSlots: [2],
      lives: 7,
      codeLines: 2
    });
    expect(secondRun.isNewBest).toBe(false);
    expect(getStageProgress(secondRun.save, '1-1')).toEqual({
      completed: true,
      bestScore: 2100,
      pendrives: [1, 2, 3],
      missingCount: 0
    });
  });

  it('desbloqueia a roupa dourada ao atingir 24 pendrives únicos', () => {
    const completedStages = {};
    for (let m = 1; m <= 4; m += 1) {
      for (let f = 1; f <= 2; f += 1) {
        completedStages[`${m}-${f}`] = {
          bestScore: 1000,
          pendrives: m === 4 && f === 2 ? [1, 2] : [1, 2, 3]
        };
      }
    }
    const save23 = { ...createDefaultSave(), completedStages };
    expect(countTotalPendrives(save23)).toBe(23);
    expect(isGoldenOutfitUnlocked(save23)).toBe(false);

    const save24 = {
      ...save23,
      completedStages: {
        ...completedStages,
        '4-2': { bestScore: 2000, pendrives: [1, 2, 3] }
      }
    };
    expect(countTotalPendrives(save24)).toBe(24);
    expect(isGoldenOutfitUnlocked(save24)).toBe(true);
  });

  it('detecta storage bloqueado ou corrompido sem apagar preferências', () => {
    const broken = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('Blocked');
      },
      removeItem: () => {
        throw new Error('Blocked');
      }
    };
    expect(isStorageAvailable(broken)).toBe(false);
    const blockedLoad = loadSave(broken);
    expect(blockedLoad.available).toBe(false);
    expect(blockedLoad.save).toEqual(createDefaultSave());

    const storage = createMemoryStorage();
    storage.setItem(PREFS_STORAGE_KEY, '{"confortoVisual":true}');
    storage.setItem(SAVE_STORAGE_KEY, '{corrompido');

    const corruptedLoad = loadSave(storage);
    expect(corruptedLoad.available).toBe(true);
    expect(corruptedLoad.corrupted).toBe(true);
    expect(corruptedLoad.save).toEqual(createDefaultSave());

    expect(clearSaveProgress(storage)).toBe(true);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBeNull();
    // Preferências permanecem intactas
    expect(storage.getItem(PREFS_STORAGE_KEY)).toBe('{"confortoVisual":true}');
  });

  it('limpa o progresso de uma única fase sem apagar as demais', () => {
    const storage = createMemoryStorage();
    let res = commitStageCompletion(storage, null, {
      stageId: '1-1',
      score: 1200,
      collectedSlots: [1, 2],
      lives: 4,
      codeLines: 3
    });
    res = commitStageCompletion(storage, res.save, {
      stageId: '1-2',
      score: 900,
      collectedSlots: [3],
      lives: 4,
      codeLines: 3
    });

    const cleared = clearStageProgress(storage, res.save, '1-1');
    expect(cleared.ok).toBe(true);
    expect(getStageProgress(cleared.save, '1-1').completed).toBe(false);
    expect(getStageProgress(cleared.save, '1-2').completed).toBe(true);
  });

  it('preserva o HP entre fases e permite recuperar vida com savePlayerVitals', () => {
    const storage = createMemoryStorage();
    const committed = commitStageCompletion(storage, null, {
      stageId: '1-1',
      score: 1500,
      collectedSlots: [1],
      lives: 5,
      hp: 50,
      codeLines: 2
    });
    expect(committed.save.hp).toBe(50);

    const reloaded = loadSave(storage);
    expect(reloaded.save.hp).toBe(50);

    const healed = savePlayerVitals(storage, reloaded.save, { hp: 75 });
    expect(healed.ok).toBe(true);
    expect(loadSave(storage).save.hp).toBe(75);
  });
});
