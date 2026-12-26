const STYLE_ID = 'mundo-python-offline-bar-styles';

export function createOfflineBarState({ visible = true, comfortMode = false } = {}) {
  return {
    visible: Boolean(visible),
    comfortMode: Boolean(comfortMode),
    status: visible ? 'loading' : 'hidden',
    percent: 0,
    text: visible ? 'Preparando modo offline… 0%' : ''
  };
}

export function reduceOfflineBarState(state, event) {
  if (!event || !event.type) {
    return state;
  }
  switch (event.type) {
    case 'progress': {
      const pct = Math.max(0, Math.min(100, Math.round(Number(event.percent) || 0)));
      return {
        ...state,
        visible: true,
        status: 'loading',
        percent: pct,
        text: `Preparando modo offline… ${pct}%`
      };
    }
    case 'paused-offline':
      return {
        ...state,
        visible: true,
        status: 'paused-offline',
        text: 'Sem conexão — retomará automaticamente'
      };
    case 'resumed-online':
      return {
        ...state,
        visible: true,
        status: 'loading',
        text: `Preparando modo offline… ${state.percent}%`
      };
    case 'complete':
      return {
        ...state,
        visible: true,
        status: 'ready',
        percent: 100,
        text: 'Pronto para jogar offline ✓'
      };
    case 'comfort-mode':
      return {
        ...state,
        comfortMode: Boolean(event.enabled)
      };
    case 'hide':
      return {
        ...state,
        visible: false,
        status: 'hidden'
      };
    default:
      return state;
  }
}

function ensureOfflineBarStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .mp-offline-bar {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 40;
      pointer-events: none;
      user-select: none;
      padding-bottom: env(safe-area-inset-bottom, 0px);
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      transition: opacity 140ms cubic-bezier(0.3, 0, 1, 1);
    }

    .mp-offline-bar.is-comfort {
      transition: none;
    }

    .mp-offline-bar.is-hidden {
      opacity: 0;
      visibility: hidden;
    }

    .mp-offline-bar-label {
      margin: 0 10px 4px 10px;
      padding: 2px 7px;
      border-radius: 4px;
      background: rgba(24, 27, 39, 0.82);
      border: 1px solid #434654;
      color: #C4C5D6;
      font-family: "Varela Round", sans-serif;
      font-size: 11px;
      line-height: 1.3;
      letter-spacing: 0.01em;
    }

    .mp-offline-bar.is-ready .mp-offline-bar-label {
      color: #EFF0FF;
      border-color: #21C45D;
    }

    .mp-offline-bar-track {
      width: 100%;
      height: 3px;
      background: #202331;
      overflow: hidden;
    }

    .mp-offline-bar-fill {
      height: 100%;
      width: 0%;
      background: #F6B94E;
      transition: width 180ms ease-out, background-color 180ms ease-out;
    }

    .mp-offline-bar.is-comfort .mp-offline-bar-fill {
      transition: none;
    }

    .mp-offline-bar.is-ready .mp-offline-bar-fill {
      background: #21C45D;
    }
  `;
  document.head.appendChild(style);
}

export function createOfflineProgressBar({
  container = typeof document !== 'undefined' ? document.body : null,
  initialVisible = true,
  comfortMode = false,
  hideDelayMs = 2500
} = {}) {
  let state = createOfflineBarState({ visible: initialVisible, comfortMode });
  let hideTimer = null;
  let rootEl = null;
  let labelEl = null;
  let fillEl = null;

  function clearHideTimer() {
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function render() {
    if (!rootEl) {
      return;
    }
    rootEl.classList.toggle('is-hidden', !state.visible);
    rootEl.classList.toggle('is-ready', state.status === 'ready');
    rootEl.classList.toggle('is-comfort', state.comfortMode);
    if (labelEl) {
      labelEl.textContent = state.text;
    }
    if (fillEl) {
      fillEl.style.width = `${state.percent}%`;
    }
  }

  if (container && typeof document !== 'undefined') {
    ensureOfflineBarStyles();
    rootEl = document.createElement('div');
    rootEl.className = 'mp-offline-bar';
    rootEl.setAttribute('role', 'status');
    rootEl.setAttribute('aria-live', 'polite');

    labelEl = document.createElement('div');
    labelEl.className = 'mp-offline-bar-label';

    const trackEl = document.createElement('div');
    trackEl.className = 'mp-offline-bar-track';

    fillEl = document.createElement('div');
    fillEl.className = 'mp-offline-bar-fill';
    trackEl.appendChild(fillEl);

    rootEl.appendChild(labelEl);
    rootEl.appendChild(trackEl);
    container.appendChild(rootEl);
    render();
  }

  return {
    getState: () => state,
    updateProgress(percent) {
      clearHideTimer();
      state = reduceOfflineBarState(state, { type: 'progress', percent });
      render();
    },
    setPausedOffline() {
      clearHideTimer();
      state = reduceOfflineBarState(state, { type: 'paused-offline' });
      render();
    },
    setResumedOnline() {
      clearHideTimer();
      state = reduceOfflineBarState(state, { type: 'resumed-online' });
      render();
    },
    markComplete() {
      clearHideTimer();
      state = reduceOfflineBarState(state, { type: 'complete' });
      render();
      if (hideDelayMs >= 0) {
        hideTimer = setTimeout(() => {
          state = reduceOfflineBarState(state, { type: 'hide' });
          render();
        }, hideDelayMs);
      }
    },
    setComfortMode(enabled) {
      state = reduceOfflineBarState(state, { type: 'comfort-mode', enabled });
      render();
    },
    hide() {
      clearHideTimer();
      state = reduceOfflineBarState(state, { type: 'hide' });
      render();
    },
    destroy() {
      clearHideTimer();
      if (rootEl && rootEl.parentNode) {
        rootEl.parentNode.removeChild(rootEl);
      }
      rootEl = null;
      labelEl = null;
      fillEl = null;
    }
  };
}
