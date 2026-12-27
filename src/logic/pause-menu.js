export const PAUSE_VIEWS = Object.freeze({
  main: 'main',
  match: 'match',
  settings: 'settings',
  audioVisual: 'audio-visual',
  controls: 'controls',
  help: 'help',
  loading: 'loading'
});

export const SUBMENU_TITLES = Object.freeze({
  match: 'Partida',
  settings: 'Configurações',
  'audio-visual': 'Áudio e Visual',
  controls: 'Controles',
  help: 'Ajuda',
  loading: 'Carregamento'
});

const SUBMENU_PARENT = Object.freeze({
  match: PAUSE_VIEWS.main,
  settings: PAUSE_VIEWS.main,
  'audio-visual': PAUSE_VIEWS.settings,
  controls: PAUSE_VIEWS.settings,
  help: PAUSE_VIEWS.settings,
  loading: PAUSE_VIEWS.settings
});

export function createPauseMenuState() {
  return {
    view: PAUSE_VIEWS.main,
    history: []
  };
}

export function resetPauseMenuState() {
  return createPauseMenuState();
}

export function openPauseSubmenu(state, view, triggerId = null) {
  if (!Object.values(PAUSE_VIEWS).includes(view) || view === PAUSE_VIEWS.main) {
    return state;
  }
  const currentView = state?.view || PAUSE_VIEWS.main;
  const prevHistory = Array.isArray(state?.history) ? state.history : [];
  return {
    view,
    history: [...prevHistory, { view: currentView, triggerId: triggerId || view }]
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

  const prevHistory = Array.isArray(state.history) ? state.history : [];
  if (prevHistory.length > 0) {
    const last = prevHistory[prevHistory.length - 1];
    return {
      state: {
        view: last.view,
        history: prevHistory.slice(0, -1)
      },
      shouldResume: false,
      focusTarget: last.triggerId || null
    };
  }

  const parentView = SUBMENU_PARENT[state.view] || PAUSE_VIEWS.main;
  return {
    state: {
      view: parentView,
      history: []
    },
    shouldResume: false,
    focusTarget: state.view
  };
}

export const MUSIC_VOLUME_PRESETS = Object.freeze([
  { id: 'mute', label: 'Mudo', value: 0 },
  { id: 'low', label: 'Baixo', value: 0.15 },
  { id: 'medium', label: 'Médio', value: 0.35 },
  { id: 'high', label: 'Alto', value: 1 }
]);

export const SFX_VOLUME_PRESETS = Object.freeze([
  { id: 'mute', label: 'Mudo', value: 0 },
  { id: 'low', label: 'Baixo', value: 0.3 },
  { id: 'medium', label: 'Médio', value: 0.65 },
  { id: 'high', label: 'Alto', value: 1 }
]);

export const AUDIO_VOLUME_PRESETS = SFX_VOLUME_PRESETS;

export function resolveAudioPresetId(volume, kind = 'sfx') {
  const fallback = kind === 'music' ? 0.35 : 1;
  const safe = typeof volume === 'number' && Number.isFinite(volume) ? volume : fallback;
  if (safe <= 0.001) {
    return 'mute';
  }
  if (kind === 'music') {
    if (safe <= 0.25) {
      return 'low';
    }
    if (safe <= 0.65) {
      return 'medium';
    }
    return 'high';
  }
  if (safe <= 0.45) {
    return 'low';
  }
  if (safe <= 0.82) {
    return 'medium';
  }
  return 'high';
}

export function getMainMenuItems({
  canRestart = false,
  canOpenMap = false,
  canResetStage = false,
  canResetAll = false
} = {}) {
  const items = [];

  if (canOpenMap) {
    items.push({ id: 'map', label: 'Voltar ao Mapa', kind: 'action' });
  }

  if (canRestart || canResetStage || canResetAll) {
    items.push({ id: PAUSE_VIEWS.match, label: 'Partida', kind: 'submenu' });
  }

  items.push({
    id: PAUSE_VIEWS.settings,
    label: 'Configurações',
    kind: 'submenu'
  });

  items.push({ id: 'resume', label: 'Retomar', kind: 'primary' });

  return items;
}

export function getMatchMenuItems({
  canRestart = false,
  canResetStage = false,
  canResetAll = false
} = {}) {
  const items = [];
  if (canRestart) {
    items.push({ id: 'restart', label: 'Reiniciar fase', kind: 'action' });
  }
  if (canResetStage) {
    items.push({ id: 'reset-stage', label: 'Zerar fase', kind: 'danger' });
  }
  if (canResetAll) {
    items.push({ id: 'reset-all', label: 'Zerar tudo', kind: 'danger' });
  }
  return items;
}

export function getSettingsMenuItems({ canOpenCredits = false } = {}) {
  const items = [
    { id: PAUSE_VIEWS.audioVisual, label: 'Áudio e Visual', kind: 'submenu' },
    { id: PAUSE_VIEWS.controls, label: 'Controles', kind: 'submenu' },
    { id: PAUSE_VIEWS.loading, label: 'Carregamento', kind: 'submenu' },
    { id: PAUSE_VIEWS.help, label: 'Ajuda', kind: 'submenu' }
  ];
  if (canOpenCredits) {
    items.push({ id: 'credits', label: 'Créditos', kind: 'action' });
  }
  return items;
}
