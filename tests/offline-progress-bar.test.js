import { describe, expect, it, vi } from 'vitest';
import {
  createOfflineBarState,
  createOfflineProgressBar,
  reduceOfflineBarState
} from '../src/ui/offline-progress-bar.js';

describe('offline-progress-bar', () => {
  it('barra inferior exibe percentual discreto sem bloquear interacoes e respeita conforto visual', () => {
    let state = createOfflineBarState({ visible: true, comfortMode: true });
    expect(state.visible).toBe(true);
    expect(state.comfortMode).toBe(true);

    state = reduceOfflineBarState(state, { type: 'progress', percent: 68.4 });
    expect(state.status).toBe('loading');
    expect(state.percent).toBe(68);
    expect(state.text).toBe('Preparando modo offline… 68%');

    state = reduceOfflineBarState(state, { type: 'comfort-mode', enabled: false });
    expect(state.comfortMode).toBe(false);
  });

  it('ao atingir 100% exibe confirmacao offline e oculta automaticamente sem reaparecer em visitas ja em cache', () => {
    vi.useFakeTimers();
    const bar = createOfflineProgressBar({ container: null, initialVisible: true, hideDelayMs: 2500 });
    bar.updateProgress(50);
    expect(bar.getState().text).toBe('Preparando modo offline… 50%');

    bar.markComplete();
    expect(bar.getState().status).toBe('ready');
    expect(bar.getState().percent).toBe(100);
    expect(bar.getState().text).toBe('Pronto para jogar offline ✓');
    expect(bar.getState().visible).toBe(true);

    vi.advanceTimersByTime(2500);
    expect(bar.getState().visible).toBe(false);
    expect(bar.getState().status).toBe('hidden');
    vi.useRealTimers();

    const cachedVisitBar = createOfflineProgressBar({ container: null, initialVisible: false });
    expect(cachedVisitBar.getState().visible).toBe(false);
    expect(cachedVisitBar.getState().status).toBe('hidden');
  });

  it('queda de conexao pausa carregamento sem travar e retoma ao voltar online', () => {
    let state = createOfflineBarState({ visible: true });
    state = reduceOfflineBarState(state, { type: 'progress', percent: 42 });
    state = reduceOfflineBarState(state, { type: 'paused-offline' });
    expect(state.status).toBe('paused-offline');
    expect(state.text).toContain('Sem conexão');

    state = reduceOfflineBarState(state, { type: 'resumed-online' });
    expect(state.status).toBe('loading');
    expect(state.text).toBe('Preparando modo offline… 42%');
  });
});
