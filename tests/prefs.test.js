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

  it('retorna padrões Grande e Média quando não há preferências salvas', () => {
    const storage = createMemoryStorage();
    const loaded = loadPrefs(storage);
    expect(loaded.toqueTamanho).toBe('grande');
    expect(loaded.toquePosicao).toBe('media');
  });

  it('aceita e persiste o tamanho gigante dos botões de toque', () => {
    const storage = createMemoryStorage();
    const saved = savePrefs(storage, { toqueTamanho: 'gigante' });
    expect(saved.ok).toBe(true);
    expect(saved.prefs.toqueTamanho).toBe('gigante');
    expect(saved.prefs.toquePosicao).toBe('media');
    expect(loadPrefs(storage).toqueTamanho).toBe('gigante');
  });

  it('preserva preferências válidas salvas e faz fallback seguro para grande e media', () => {
    const storage = createMemoryStorage();

    const saved = savePrefs(storage, {
      toqueTamanho: 'medio',
      toquePosicao: 'baixa'
    });
    expect(saved.ok).toBe(true);
    expect(saved.prefs.toqueTamanho).toBe('medio');
    expect(saved.prefs.toquePosicao).toBe('baixa');

    const loaded = loadPrefs(storage);
    expect(loaded.toqueTamanho).toBe('medio');
    expect(loaded.toquePosicao).toBe('baixa');

    // Atualização parcial preserva valores existentes
    const partial = savePrefs(storage, { toqueTamanho: 'pequeno' });
    expect(partial.prefs.toqueTamanho).toBe('pequeno');
    expect(partial.prefs.toquePosicao).toBe('baixa');

    // Valores inválidos caem no padrão (grande/alta) sem apagar outros campos
    storage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({
        versaoEsquema: 1,
        confortoVisual: true,
        toqueTamanho: 'enorme',
        toquePosicao: 'topo'
      })
    );
    expect(loadPrefs(storage)).toEqual({
      versaoEsquema: PREFS_SCHEMA_VERSION,
      confortoVisual: true,
      toqueTamanho: 'grande',
      toquePosicao: 'media',
      volumeMusica: DEFAULT_PREFS.volumeMusica,
      volumeEfeitos: DEFAULT_PREFS.volumeEfeitos
    });
  });

  it('salva e limita volumes de música e efeitos entre 0 e 1', () => {
    const storage = createMemoryStorage();
    const saved = savePrefs(storage, { volumeMusica: 1.5, volumeEfeitos: -0.2 });
    expect(saved.ok).toBe(true);
    expect(saved.prefs.volumeMusica).toBe(1);
    expect(saved.prefs.volumeEfeitos).toBe(0);
    expect(loadPrefs(storage).volumeMusica).toBe(1);
    expect(loadPrefs(storage).volumeEfeitos).toBe(0);
  });
});
