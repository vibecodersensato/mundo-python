import { describe, expect, it } from 'vitest';
import { createDefaultSave } from '../src/logic/save-storage.js';
import {
  getPythonTipForStage,
  getStageById,
  isStageUnlocked,
  WORLDS
} from '../src/logic/world-catalog.js';

describe('world catalog and python tips logic', () => {
  it('define os 4 mundos com 2 fases cada (8 fases) e libera Mundo 1 em sequência', () => {
    expect(WORLDS.length).toBe(4);
    expect(WORLDS.every((w) => w.stages.length === 2)).toBe(true);
    expect(WORLDS[0].available).toBe(true);
    expect(WORLDS[0].stages.every((s) => s.available)).toBe(true);

    const save = createDefaultSave();
    expect(isStageUnlocked(save, '1-1')).toBe(true);
    expect(isStageUnlocked(save, '1-2')).toBe(false);
    expect(getStageById('1-1')?.worldId).toBe(1);
    expect(getStageById('4-2')?.worldId).toBe(4);

    const with11 = {
      ...save,
      completedStages: { '1-1': { bestScore: 1000, pendrives: [1] } }
    };
    expect(isStageUnlocked(with11, '1-2')).toBe(true);
    expect(isStageUnlocked(with11, '2-1')).toBe(false);
    expect(isStageUnlocked(save, '1-2', { devMode: true })).toBe(true);
    expect(isStageUnlocked(save, '2-1', { devMode: true })).toBe(true);
    expect(isStageUnlocked(save, '2-2', { devMode: true })).toBe(true);
    expect(isStageUnlocked(save, '3-1', { devMode: true })).toBe(false);
  });

  it('fornece uma dica curta de Python para cada fase do Mundo 1', () => {
    for (const id of ['1-1', '1-2']) {
      const tip = getPythonTipForStage(id);
      expect(tip.title.length).toBeGreaterThan(0);
      expect(tip.snippet.length).toBeGreaterThan(0);
      expect(tip.explanation.length).toBeGreaterThan(0);
    }
  });
});
