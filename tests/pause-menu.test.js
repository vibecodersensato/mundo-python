import { describe, expect, it } from 'vitest';
import {
  closePauseSubmenu,
  createPauseMenuState,
  getMainMenuItems,
  getProgressMenuItems,
  openPauseSubmenu,
  PAUSE_VIEWS
} from '../src/logic/pause-menu.js';

describe('pause-menu', () => {
  it('menu principal lista acoes rapidas no topo e submenus tematicos conforme capacidades da cena', () => {
    const fullStage = getMainMenuItems({
      canRestart: true,
      canOpenMap: true,
      canResetStage: true,
      canResetAll: true,
      canOpenCredits: true
    });
    expect(fullStage.map((i) => i.id)).toEqual([
      'resume',
      'restart',
      'map',
      'audio-visual',
      'controls-help',
      'progress',
      'credits'
    ]);

    const worldMap = getMainMenuItems({
      canRestart: false,
      canOpenMap: false,
      canResetStage: false,
      canResetAll: true,
      canOpenCredits: true
    });
    expect(worldMap.map((i) => i.id)).toEqual([
      'resume',
      'audio-visual',
      'controls-help',
      'progress',
      'credits'
    ]);

    const roomZero = getMainMenuItems({
      canRestart: false,
      canOpenMap: true,
      canResetStage: false,
      canResetAll: true,
      canOpenCredits: true
    });
    expect(roomZero.map((i) => i.id)).toEqual([
      'resume',
      'map',
      'audio-visual',
      'controls-help',
      'progress',
      'credits'
    ]);
  });

  it('abre e retorna do submenu audio-visual preservando o gatilho de foco', () => {
    let state = createPauseMenuState();
    expect(state.view).toBe(PAUSE_VIEWS.main);

    state = openPauseSubmenu(state, PAUSE_VIEWS.audioVisual, 'audio-visual');
    expect(state.view).toBe('audio-visual');

    const back = closePauseSubmenu(state);
    expect(back.shouldResume).toBe(false);
    expect(back.state.view).toBe('main');
    expect(back.focusTarget).toBe('audio-visual');
  });

  it('abre e retorna do submenu controls-help preservando o gatilho de foco', () => {
    const opened = openPauseSubmenu(
      createPauseMenuState(),
      PAUSE_VIEWS.controlsHelp,
      'controls-help'
    );
    expect(opened.view).toBe('controls-help');

    const back = closePauseSubmenu(opened);
    expect(back.shouldResume).toBe(false);
    expect(back.state.view).toBe('main');
    expect(back.focusTarget).toBe('controls-help');
  });

  it('submenu progresso isola zerar fase e zerar tudo conforme disponibilidade na cena', () => {
    expect(
      getProgressMenuItems({ canResetStage: true, canResetAll: true }).map((i) => i.id)
    ).toEqual(['reset-stage', 'reset-all']);

    expect(
      getProgressMenuItems({ canResetStage: false, canResetAll: true }).map((i) => i.id)
    ).toEqual(['reset-all']);

    expect(
      getProgressMenuItems({ canResetStage: false, canResetAll: false })
    ).toEqual([]);
  });

  it('voltar de qualquer submenu retorna ao menu principal e de main sinaliza retomar', () => {
    const fromMain = closePauseSubmenu(createPauseMenuState());
    expect(fromMain.shouldResume).toBe(true);
    expect(fromMain.state.view).toBe('main');

    const inProgress = openPauseSubmenu(createPauseMenuState(), PAUSE_VIEWS.progress, 'progress');
    const fromProgress = closePauseSubmenu(inProgress);
    expect(fromProgress.shouldResume).toBe(false);
    expect(fromProgress.state.view).toBe('main');
    expect(fromProgress.focusTarget).toBe('progress');
  });
});
