import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFS,
  loadPrefs,
  PREFS_SCHEMA_VERSION,
  PREFS_STORAGE_KEY,
  savePrefs
} from '../src/logic/prefs.js';

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => data.set(key, String(val))
  };
}

describe('preferences storage logic', () => {
  it('persiste e recupera conforto visual com fallback seguro', () => {
    const storage = createMemoryStorage();

    // Padrão inicial quando chave não existe
    expect(loadPrefs(storage)).toEqual(DEFAULT_PREFS);

    // Salva conforto visual ligado e preserva chave sob prefixo mundo-python:
    const saved = savePrefs(storage, { confortoVisual: true });
    expect(saved.ok).toBe(true);
    expect(saved.prefs.versaoEsquema).toBe(PREFS_SCHEMA_VERSION);
    expect(saved.prefs.confortoVisual).toBe(true);
    expect(loadPrefs(storage).confortoVisual).toBe(true);

    // Preserva outras chaves futuras na mesma entrada ao salvar novamente
    storage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({ versaoEsquema: 1, confortoVisual: true, volumeMusica: 0.7 })
    );
    savePrefs(storage, { confortoVisual: false });
    const raw = JSON.parse(storage.getItem(PREFS_STORAGE_KEY));
    expect(raw.confortoVisual).toBe(false);
    expect(raw.volumeMusica).toBe(0.7);

    // JSON corrompido cai em fallback seguro sem travar
    storage.setItem(PREFS_STORAGE_KEY, '{invalido');
    expect(loadPrefs(storage)).toEqual(DEFAULT_PREFS);

    // Storage bloqueado/indisponível não lança exceção
    const brokenStorage = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('Blocked');
      }
    };
    expect(loadPrefs(brokenStorage)).toEqual(DEFAULT_PREFS);
    expect(savePrefs(brokenStorage, { confortoVisual: true }).ok).toBe(false);
  });
});
