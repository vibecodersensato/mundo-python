import { describe, expect, it } from 'vitest';
import {
  closePauseSubmenu,
  createPauseMenuState,
  getMainMenuItems,
  getMatchMenuItems,
  getSettingsMenuItems,
  openPauseSubmenu,
  PAUSE_VIEWS
} from '../src/logic/pause-menu.js';

describe('pause-menu', () => {
  it('mantém o menu principal enxuto com Retomar, Voltar ao mapa e submenus (sem rolagem)', () => {
    const fullStage = getMainMenuItems({
      canRestart: true,
      canOpenMap: true,
      canResetStage: true,
      canResetAll: true,
      canOpenCredits: true
    });
    expect(fullStage.map((i) => i.id)).toEqual(['resume', 'map', 'match', 'settings']);

    const minimal = getMainMenuItems({
      canRestart: false,
      canOpenMap: false,
      canResetStage: false,
      canResetAll: false
    });
    expect(minimal.map((i) => i.id)).toEqual(['resume', 'settings']);
  });

  it('agrupa ações da partida e progresso no submenu Partida conforme capacidades da cena', () => {
    expect(
      getMatchMenuItems({
        canRestart: true,
        canOpenMap: true,
        canResetStage: true,
        canResetAll: true
      }).map((i) => i.id)
    ).toEqual(['restart', 'reset-stage', 'reset-all']);

    expect(
      getMatchMenuItems({
        canRestart: false,
        canOpenMap: true,
        canResetStage: false,
        canResetAll: true
      }).map((i) => i.id)
    ).toEqual(['reset-all']);
  });

  it('organiza Configurações em subtelas temáticas curtas', () => {
    expect(getSettingsMenuItems({ canOpenCredits: true }).map((i) => i.id)).toEqual([
      'audio-visual',
      'controls',
      'loading',
      'help',
      'credits'
    ]);
    expect(getSettingsMenuItems({ canOpenCredits: false }).map((i) => i.id)).toEqual([
      'audio-visual',
      'controls',
      'loading',
      'help'
    ]);
  });

  it('navega em dois níveis de submenus e volta exatamente para o menu anterior até retomar', () => {
    let state = createPauseMenuState();
    expect(state.view).toBe(PAUSE_VIEWS.main);

    state = openPauseSubmenu(state, PAUSE_VIEWS.settings, 'settings');
    expect(state.view).toBe('settings');

    state = openPauseSubmenu(state, PAUSE_VIEWS.audioVisual, 'audio-visual');
    expect(state.view).toBe('audio-visual');

    const backToSettings = closePauseSubmenu(state);
    expect(backToSettings.shouldResume).toBe(false);
    expect(backToSettings.state.view).toBe('settings');
    expect(backToSettings.focusTarget).toBe('audio-visual');

    const backToMain = closePauseSubmenu(backToSettings.state);
    expect(backToMain.shouldResume).toBe(false);
    expect(backToMain.state.view).toBe('main');
    expect(backToMain.focusTarget).toBe('settings');

    const resume = closePauseSubmenu(backToMain.state);
    expect(resume.shouldResume).toBe(true);
    expect(resume.state.view).toBe('main');
  });
});
