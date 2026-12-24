import { describe, expect, it } from 'vitest';
import { createDefaultSave } from '../src/logic/save-storage.js';
import {
  getPythonTipForStage,
  getStageById,
  isStageUnlocked,
  WORLDS
} from '../src/logic/world-catalog.js';

describe('world catalog and python tips logic', () => {
  it('define os 4 mundos com badges próprios e libera a primeira fase', () => {
    expect(WORLDS.length).toBe(4);
    expect(WORLDS[0].available).toBe(true);
    expect(WORLDS[0].badgeVar).toBe('--color-mundo-1');
    expect(WORLDS[3].badgeVar).toBe('--color-mundo-4');

    const save = createDefaultSave();
    expect(isStageUnlocked(save, 'fase-teste')).toBe(true);
    expect(isStageUnlocked(save, '1-2')).toBe(false);
    expect(getStageById('fase-teste')?.worldId).toBe(1);
  });

  it('fornece uma dica curta de Python para a fase concluída', () => {
    const tip = getPythonTipForStage('fase-teste');
    expect(tip.title.length).toBeGreaterThan(0);
    expect(tip.snippet).toContain('print');
    expect(tip.explanation.length).toBeGreaterThan(0);

    const fallback = getPythonTipForStage('fase-inexistente');
    expect(fallback.snippet).toContain('print');
  });
});
