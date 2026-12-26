export const PAUSE_VIEWS = Object.freeze({
  main: 'main',
  audioVisual: 'audio-visual',
  controlsHelp: 'controls-help',
  progress: 'progress'
});

export const SUBMENU_TITLES = Object.freeze({
  'audio-visual': 'Áudio e Visual',
  'controls-help': 'Controles e Ajuda',
  progress: 'Progresso'
});

export function createPauseMenuState() {
  return {
    view: PAUSE_VIEWS.main,
    lastSubmenuTrigger: null
  };
}

export function resetPauseMenuState() {
  return createPauseMenuState();
}

export function openPauseSubmenu(state, view, triggerId = null) {
  if (!Object.values(PAUSE_VIEWS).includes(view) || view === PAUSE_VIEWS.main) {
    return state;
  }
  return {
    view,
    lastSubmenuTrigger: triggerId || view
  };
}

export function closePauseSubmenu(state) {
  if (!state || state.view === PAUSE_VIEWS.main) {
    return {
      state: createPauseMenuState(),
      shouldResume: true,
      focusTarget: null
    };
  }
  return {
    state: {
      view: PAUSE_VIEWS.main,
      lastSubmenuTrigger: null
    },
    shouldResume: false,
    focusTarget: state.lastSubmenuTrigger
  };
}

export function getMainMenuItems({
  canRestart = false,
  canOpenMap = false,
  canResetStage = false,
  canResetAll = false,
  canOpenCredits = false
} = {}) {
  const items = [{ id: 'resume', label: 'Retomar', kind: 'primary' }];

  if (canRestart) {
    items.push({ id: 'restart', label: 'Reiniciar fase', kind: 'action' });
  }
  if (canOpenMap) {
    items.push({ id: 'map', label: 'Voltar ao mapa', kind: 'action' });
  }

  items.push({ id: 'audio-visual', label: 'Áudio e Visual', kind: 'submenu' });
  items.push({ id: 'controls-help', label: 'Controles e Ajuda', kind: 'submenu' });

  if (canResetStage || canResetAll) {
    items.push({ id: 'progress', label: 'Progresso', kind: 'submenu' });
  }
  if (canOpenCredits) {
    items.push({ id: 'credits', label: 'Créditos', kind: 'action' });
  }

  return items;
}

export function getProgressMenuItems({
  canResetStage = false,
  canResetAll = false
} = {}) {
  const items = [];
  if (canResetStage) {
    items.push({ id: 'reset-stage', label: 'Zerar fase', kind: 'danger' });
  }
  if (canResetAll) {
    items.push({ id: 'reset-all', label: 'Zerar tudo', kind: 'danger' });
  }
  return items;
}
