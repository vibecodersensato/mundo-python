import { formatAppVersion, getAppVersion } from '../logic/app-version.js';
import {
  closePauseSubmenu,
  createPauseMenuState,
  getMainMenuItems,
  getMatchMenuItems,
  getSettingsMenuItems,
  MUSIC_VOLUME_PRESETS,
  openPauseSubmenu,
  PAUSE_VIEWS,
  resetPauseMenuState,
  resolveAudioPresetId,
  SFX_VOLUME_PRESETS,
  SUBMENU_TITLES
} from '../logic/pause-menu.js';
import { getActiveBundleManager } from '../objects/bundle-loader.js';
import { isCompactMobileViewport } from './viewport-layout.js';

const REASON_COPY = Object.freeze({
  manual: {
    title: 'Jogo pausado',
    message: 'A ação e o cronômetro estão congelados.'
  },
  blur: {
    title: 'Pausado automaticamente',
    message: 'Você saiu da janela ou mudou de aba. O som foi silenciado até retomar.'
  },
  'gamepad-disconnect': {
    title: 'Joystick desconectado',
    message: 'Reconecte o controle ou retome usando teclado ou toque.'
  }
});

const TOUCH_SIZE_OPTIONS = Object.freeze([
  { value: 'pequeno', label: 'Pequeno' },
  { value: 'medio', label: 'Médio' },
  { value: 'grande', label: 'Grande' },
  { value: 'gigante', label: 'Gigante' }
]);

const TOUCH_POS_OPTIONS = Object.freeze([
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' }
]);

const MUSIC_ICON_SVG =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" shape-rendering="crispEdges">' +
  '<path d="M6 2H14V5H8V11H6V2Z" fill="#f6b94e"/>' +
  '<rect x="12" y="4" width="2" height="6" fill="#f6b94e"/>' +
  '<rect x="3" y="10" width="4" height="4" rx="1" fill="#f6b94e"/>' +
  '<rect x="10" y="9" width="4" height="4" rx="1" fill="#f6b94e"/>' +
  '</svg>';

const SFX_ICON_SVG =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" shape-rendering="crispEdges">' +
  '<path d="M2 6H5L9 2V14L5 10H2V6Z" fill="#f6b94e"/>' +
  '<rect x="11" y="5" width="1.5" height="6" fill="#f6b94e"/>' +
  '<rect x="13.5" y="3" width="1.5" height="10" fill="#f6b94e"/>' +
  '</svg>';

export class PauseOverlay {
  constructor({
    onResume,
    onRestart,
    onResetStageProgress,
    onResetAllProgress,
    onToggleComfort,
    onChangeTouchLayout,
    onChangeVolumes,
    onOpenCredits,
    onOpenMap
  } = {}) {
    const existing = document.getElementById('pause-overlay');
    if (existing) {
      existing.remove();
    }
    const existingConfirm = document.getElementById('pause-confirm-overlay');
    if (existingConfirm) {
      existingConfirm.remove();
    }

    this.onResume = onResume;
    this.onRestart = onRestart;
    this.onResetStageProgress = onResetStageProgress;
    this.onResetAllProgress = onResetAllProgress;
    this.onToggleComfort = onToggleComfort;
    this.onChangeTouchLayout = onChangeTouchLayout;
    this.onChangeVolumes = onChangeVolumes;
    this.onOpenCredits = onOpenCredits;
    this.onOpenMap = onOpenMap;

    this.capabilities = {
      canRestart: typeof onRestart === 'function',
      canOpenMap: typeof onOpenMap === 'function',
      canResetStage: typeof onResetStageProgress === 'function',
      canResetAll: typeof onResetAllProgress === 'function',
      canOpenCredits: typeof onOpenCredits === 'function'
    };

    this.menuState = createPauseMenuState();
    this.currentReason = 'manual';
    this.sizeButtons = [];
    this.posButtons = [];
    this.musicPresetButtons = [];
    this.sfxPresetButtons = [];
    this.mainButtonsById = new Map();
    this.pendingConfirm = null;
    this.isMenuVisible = false;
    this.unsubscribeOffline = null;
    this.navRafId = null;
    this.prevPadNav = { up: false, down: false, left: false, right: false, a: false, b: false };
    this.onKeyNav = (event) => this.handleKeyNav(event);

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'pause-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog pause-dialog';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.setAttribute('aria-modal', 'true');
    this.dialog.setAttribute('aria-labelledby', 'pause-overlay-title');

    const header = document.createElement('div');
    header.className = 'pause-dialog__header';

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'pause-overlay-title';
    this.titleEl.className = 'modal-dialog__title';

    this.messageEl = document.createElement('p');
    this.messageEl.className = 'pause-dialog__subtitle';

    header.append(this.titleEl, this.messageEl);

    this.mainViewEl = this.buildMainView();
    this.matchViewEl = this.buildMatchView();
    this.settingsViewEl = this.buildSettingsView();
    this.audioVisualViewEl = this.buildAudioVisualView();
    this.controlsViewEl = this.buildControlsView();
    this.loadingViewEl = this.buildLoadingView();
    this.helpViewEl = this.buildHelpView();

    this.dialog.append(
      header,
      this.mainViewEl,
      this.matchViewEl,
      this.settingsViewEl,
      this.audioVisualViewEl,
      this.controlsViewEl,
      this.loadingViewEl,
      this.helpViewEl
    );
    this.backdrop.appendChild(this.dialog);

    this.confirmBackdrop = this.buildConfirmModal();

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
    root.appendChild(this.confirmBackdrop);

    this.syncActiveView();
  }

  createMenuButton({ id, label, kind = 'action', onClick }) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.menuId = id;
    btn.className = 'pause-menu__btn';
    if (kind === 'primary') {
      btn.classList.add('pause-menu__btn--primary');
    } else if (kind === 'danger') {
      btn.classList.add('pause-menu__btn--danger');
    } else if (kind === 'back') {
      btn.classList.add('pause-menu__btn--back');
    }

    const textSpan = document.createElement('span');
    textSpan.textContent = label;
    btn.appendChild(textSpan);

    if (kind === 'submenu') {
      const plus = document.createElement('span');
      plus.className = 'pause-menu__chevron';
      plus.setAttribute('aria-hidden', 'true');
      plus.textContent = '+';
      btn.appendChild(plus);
    }

    btn.addEventListener('click', onClick);
    return btn;
  }

  buildMainView() {
    const list = document.createElement('div');
    list.className = 'pause-menu__list';

    const items = getMainMenuItems(this.capabilities);
    for (const item of items) {
      const btn = this.createMenuButton({
        id: item.id,
        label: item.label,
        kind: item.kind,
        onClick: () => this.handleMainItemClick(item.id)
      });
      this.mainButtonsById.set(item.id, btn);
      list.appendChild(btn);
    }

    this.resumeBtn = this.mainButtonsById.get('resume') || null;
    this.mapBtn = this.mainButtonsById.get('map') || null;

    const audioShortcuts = document.createElement('div');
    audioShortcuts.className = 'pause-audio-shortcuts';
    audioShortcuts.setAttribute('aria-label', 'Atalhos de áudio');

    const buildPresetRow = ({ presets, iconSvg, title, ariaLabel, targetList, onSelect }) => {
      const row = document.createElement('div');
      row.className = 'pause-audio-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', ariaLabel);

      const icon = document.createElement('span');
      icon.className = 'pause-audio-icon';
      icon.title = title;
      icon.innerHTML = iconSvg;
      row.appendChild(icon);

      for (const preset of presets) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pause-audio-preset';
        btn.dataset.presetId = preset.id;
        btn.textContent = preset.label;
        btn.setAttribute('aria-label', `${title}: ${preset.label}`);
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', () => onSelect(preset.value));
        targetList.push(btn);
        row.appendChild(btn);
      }
      return row;
    };

    const musicRow = buildPresetRow({
      presets: MUSIC_VOLUME_PRESETS,
      iconSvg: MUSIC_ICON_SVG,
      title: 'Trilha sonora',
      ariaLabel: 'Volume da trilha sonora',
      targetList: this.musicPresetButtons,
      onSelect: (value) => {
        if (typeof this.onChangeVolumes === 'function') {
          this.onChangeVolumes({ volumeMusica: value });
        }
      }
    });

    const sfxRow = buildPresetRow({
      presets: SFX_VOLUME_PRESETS,
      iconSvg: SFX_ICON_SVG,
      title: 'Efeitos sonoros',
      ariaLabel: 'Volume dos efeitos sonoros',
      targetList: this.sfxPresetButtons,
      onSelect: (value) => {
        if (typeof this.onChangeVolumes === 'function') {
          this.onChangeVolumes({ volumeEfeitos: value });
        }
      }
    });

    audioShortcuts.append(musicRow, sfxRow);
    list.appendChild(audioShortcuts);

    const versionEl = document.createElement('p');
    versionEl.className = 'pause-menu__version';
    versionEl.textContent = formatAppVersion(getAppVersion());
    this.versionEl = versionEl;
    list.appendChild(versionEl);

    return list;
  }

  buildMatchView() {
    const panel = document.createElement('div');
    panel.className = 'pause-submenu__panel';
    panel.hidden = true;

    const list = document.createElement('div');
    list.className = 'pause-menu__list';

    const items = getMatchMenuItems(this.capabilities);
    for (const item of items) {
      const btn = this.createMenuButton({
        id: item.id,
        label: item.label,
        kind: item.kind,
        onClick: () => this.handleActionItemClick(item.id)
      });
      this.mainButtonsById.set(item.id, btn);
      if (item.id === 'restart') {
        this.restartBtn = btn;
      } else if (item.id === 'map') {
        this.mapBtn = btn;
      } else if (item.id === 'reset-stage') {
        this.resetStageBtn = btn;
      } else if (item.id === 'reset-all') {
        this.resetAllBtn = btn;
      }
      list.appendChild(btn);
    }

    const backBtn = this.createMenuButton({
      id: 'back-match',
      label: '← Voltar',
      kind: 'back',
      onClick: () => this.goBack()
    });
    list.appendChild(backBtn);

    panel.appendChild(list);
    return panel;
  }

  buildSettingsView() {
    const panel = document.createElement('div');
    panel.className = 'pause-submenu__panel';
    panel.hidden = true;

    const list = document.createElement('div');
    list.className = 'pause-menu__list';

    const items = getSettingsMenuItems(this.capabilities);
    for (const item of items) {
      const btn = this.createMenuButton({
        id: item.id,
        label: item.label,
        kind: item.kind,
        onClick: () => this.handleActionItemClick(item.id)
      });
      this.mainButtonsById.set(item.id, btn);
      if (item.id === 'credits') {
        this.creditsBtn = btn;
      }
      list.appendChild(btn);
    }

    const backBtn = this.createMenuButton({
      id: 'back-settings',
      label: '← Voltar',
      kind: 'back',
      onClick: () => this.goBack()
    });
    list.appendChild(backBtn);

    panel.appendChild(list);
    return panel;
  }

  buildAudioVisualView() {
    const panel = document.createElement('div');
    panel.className = 'pause-submenu__panel';
    panel.hidden = true;

    const musicGroup = document.createElement('div');
    musicGroup.className = 'pause-submenu__group';
    const musicRow = document.createElement('div');
    musicRow.className = 'pause-slider-row';
    const musicLabel = document.createElement('label');
    musicLabel.className = 'modal-dialog__label';
    musicLabel.textContent = 'Volume da música';
    musicLabel.htmlFor = 'pause-music-slider';
    this.musicValueEl = document.createElement('span');
    this.musicValueEl.className = 'pause-slider-value';
    this.musicValueEl.textContent = '100%';
    musicRow.append(musicLabel, this.musicValueEl);

    this.musicSlider = document.createElement('input');
    this.musicSlider.id = 'pause-music-slider';
    this.musicSlider.type = 'range';
    this.musicSlider.min = '0';
    this.musicSlider.max = '1';
    this.musicSlider.step = '0.1';
    this.musicSlider.style.width = '100%';
    this.musicSlider.addEventListener('input', () => {
      const val = Number(this.musicSlider.value);
      this.musicValueEl.textContent = `${Math.round(val * 100)}%`;
      if (typeof this.onChangeVolumes === 'function') {
        this.onChangeVolumes({ volumeMusica: val });
      }
    });
    musicGroup.append(musicRow, this.musicSlider);

    const sfxGroup = document.createElement('div');
    sfxGroup.className = 'pause-submenu__group';
    const sfxRow = document.createElement('div');
    sfxRow.className = 'pause-slider-row';
    const sfxLabel = document.createElement('label');
    sfxLabel.className = 'modal-dialog__label';
    sfxLabel.textContent = 'Volume dos efeitos';
    sfxLabel.htmlFor = 'pause-sfx-slider';
    this.sfxValueEl = document.createElement('span');
    this.sfxValueEl.className = 'pause-slider-value';
    this.sfxValueEl.textContent = '100%';
    sfxRow.append(sfxLabel, this.sfxValueEl);

    this.sfxSlider = document.createElement('input');
    this.sfxSlider.id = 'pause-sfx-slider';
    this.sfxSlider.type = 'range';
    this.sfxSlider.min = '0';
    this.sfxSlider.max = '1';
    this.sfxSlider.step = '0.1';
    this.sfxSlider.style.width = '100%';
    this.sfxSlider.addEventListener('input', () => {
      const val = Number(this.sfxSlider.value);
      this.sfxValueEl.textContent = `${Math.round(val * 100)}%`;
      if (typeof this.onChangeVolumes === 'function') {
        this.onChangeVolumes({ volumeEfeitos: val });
      }
    });
    sfxGroup.append(sfxRow, this.sfxSlider);

    const comfortGroup = document.createElement('div');
    comfortGroup.className = 'pause-submenu__group';
    const comfortLabel = document.createElement('span');
    comfortLabel.className = 'modal-dialog__label';
    comfortLabel.textContent = 'Conforto visual';
    this.comfortBtn = document.createElement('button');
    this.comfortBtn.type = 'button';
    this.comfortBtn.className = 'button-chip';
    this.comfortBtn.style.width = '100%';
    this.comfortBtn.setAttribute('aria-pressed', 'false');
    this.comfortBtn.addEventListener('click', () => {
      if (typeof this.onToggleComfort === 'function') {
        this.onToggleComfort();
      }
    });
    comfortGroup.append(comfortLabel, this.comfortBtn);

    const backBtn = this.createMenuButton({
      id: 'back-audio-visual',
      label: '← Voltar',
      kind: 'back',
      onClick: () => this.goBack()
    });

    panel.append(musicGroup, sfxGroup, comfortGroup, backBtn);
    return panel;
  }

  buildControlsView() {
    const panel = document.createElement('div');
    panel.className = 'pause-submenu__panel';
    panel.hidden = true;

    this.touchControlsSection = document.createElement('div');
    this.touchControlsSection.className = 'pause-submenu__group';

    const sizeLabel = document.createElement('span');
    sizeLabel.className = 'modal-dialog__label';
    sizeLabel.textContent = 'Tamanho dos botões de toque';
    const sizeRow = document.createElement('div');
    sizeRow.className = 'modal-dialog__choices';
    for (const opt of TOUCH_SIZE_OPTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'button-chip';
      btn.textContent = opt.label;
      btn.dataset.value = opt.value;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        if (typeof this.onChangeTouchLayout === 'function') {
          this.onChangeTouchLayout({ toqueTamanho: opt.value });
        }
      });
      this.sizeButtons.push(btn);
      sizeRow.appendChild(btn);
    }

    const posLabel = document.createElement('span');
    posLabel.className = 'modal-dialog__label';
    posLabel.textContent = 'Altura dos botões de toque';
    const posRow = document.createElement('div');
    posRow.className = 'modal-dialog__choices';
    for (const opt of TOUCH_POS_OPTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'button-chip';
      btn.textContent = opt.label;
      btn.dataset.value = opt.value;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        if (typeof this.onChangeTouchLayout === 'function') {
          this.onChangeTouchLayout({ toquePosicao: opt.value });
        }
      });
      this.posButtons.push(btn);
      posRow.appendChild(btn);
    }

    this.touchControlsSection.append(sizeLabel, sizeRow, posLabel, posRow);

    this.nonTouchControlsCard = document.createElement('div');
    this.nonTouchControlsCard.className = 'pause-help-card';
    const nonTouchTitle = document.createElement('span');
    nonTouchTitle.className = 'pause-help-card__title';
    nonTouchTitle.textContent = 'Troca automática ativa';
    const nonTouchText = document.createElement('p');
    nonTouchText.className = 'pause-help-card__text';
    nonTouchText.textContent =
      'Basta apertar qualquer comando no teclado, joystick ou tela sensível para alternar na hora.';
    this.nonTouchControlsCard.append(nonTouchTitle, nonTouchText);

    const backBtn = this.createMenuButton({
      id: 'back-controls',
      label: '← Voltar',
      kind: 'back',
      onClick: () => this.goBack()
    });

    panel.append(this.touchControlsSection, this.nonTouchControlsCard, backBtn);
    return panel;
  }

  buildLoadingView() {
    const panel = document.createElement('div');
    panel.className = 'pause-submenu__panel';
    panel.hidden = true;

    const group = document.createElement('div');
    group.className = 'pause-submenu__group';

    const topRow = document.createElement('div');
    topRow.className = 'pause-slider-row';

    this.loadingStatusEl = document.createElement('span');
    this.loadingStatusEl.className = 'modal-dialog__label';
    this.loadingStatusEl.textContent = 'Cache offline';

    this.loadingPercentEl = document.createElement('span');
    this.loadingPercentEl.className = 'pause-slider-value';
    this.loadingPercentEl.textContent = '100%';

    topRow.append(this.loadingStatusEl, this.loadingPercentEl);

    const track = document.createElement('div');
    track.className = 'pause-loading-track';
    this.loadingFillEl = document.createElement('div');
    this.loadingFillEl.className = 'pause-loading-fill';
    track.appendChild(this.loadingFillEl);

    this.loadingDetailEl = document.createElement('p');
    this.loadingDetailEl.className = 'pause-help-card__text';
    this.loadingDetailEl.textContent = 'Pronto para jogar offline.';

    group.append(topRow, track, this.loadingDetailEl);

    this.reloadOfflineBtn = this.createMenuButton({
      id: 'reload-offline-cache',
      label: 'Apagar e Recarregar',
      kind: 'danger',
      onClick: () => this.showConfirm('offline-reload')
    });

    const backBtn = this.createMenuButton({
      id: 'back-loading',
      label: '← Voltar',
      kind: 'back',
      onClick: () => this.goBack()
    });

    panel.append(group, this.reloadOfflineBtn, backBtn);
    return panel;
  }

  renderOfflineStatus(status) {
    if (!this.loadingFillEl || !status) {
      return;
    }
    const pct = Math.max(0, Math.min(100, Math.round(status.percent || 0)));
    this.loadingPercentEl.textContent = `${pct}%`;
    this.loadingFillEl.style.width = `${pct}%`;
    this.loadingFillEl.classList.toggle('is-ready', Boolean(status.allReady));

    if (status.phase === 'clearing') {
      this.loadingStatusEl.textContent = 'Apagando cache…';
      this.loadingDetailEl.textContent = 'Removendo arquivos salvos neste aparelho…';
    } else if (status.pausedOffline) {
      this.loadingStatusEl.textContent = 'Sem conexão';
      this.loadingDetailEl.textContent = `Aguardando internet (${status.readyCount}/${status.totalBundles} pacotes).`;
    } else if (status.allReady && !status.reloading) {
      this.loadingStatusEl.textContent = 'Pronto offline ✓';
      this.loadingDetailEl.textContent = `Todos os ${status.totalBundles} pacotes estão salvos neste aparelho.`;
    } else {
      this.loadingStatusEl.textContent = status.reloading
        ? 'Recarregando…'
        : 'Baixando recursos…';
      this.loadingDetailEl.textContent = `${status.readyCount} de ${status.totalBundles} pacotes salvos para modo offline.`;
    }

    if (this.reloadOfflineBtn) {
      this.reloadOfflineBtn.disabled = Boolean(status.reloading);
    }
  }

  refreshOfflineSubscription() {
    if (this.unsubscribeOffline) {
      this.unsubscribeOffline();
      this.unsubscribeOffline = null;
    }
    const mgr = getActiveBundleManager();
    if (mgr && typeof mgr.subscribe === 'function') {
      this.unsubscribeOffline = mgr.subscribe((status) => {
        this.renderOfflineStatus(status);
      });
    } else {
      this.renderOfflineStatus({
        percent: 100,
        readyCount: 4,
        totalBundles: 4,
        allReady: true,
        pausedOffline: false,
        reloading: false
      });
    }
  }

  buildHelpView() {
    const panel = document.createElement('div');
    panel.className = 'pause-submenu__panel';
    panel.hidden = true;

    this.helpCards = {};
    const cards = [
      [
        'keyboard',
        'Teclado',
        'Setas ou A/D mover · Shift correr · Espaço pular · X tecla · Esc pausar.'
      ],
      [
        'gamepad',
        'Joystick',
        'Analógico/D-pad mover · A/B pular · X/Y tecla · Start pausar.'
      ],
      [
        'items',
        'Itens',
        'Café: corre mais · Crachá: 1 golpe · Teclado: tiros · Pendrive: 3/fase.'
      ]
    ];

    for (const [id, title, text] of cards) {
      const card = document.createElement('div');
      card.className = 'pause-help-card';
      const titleEl = document.createElement('span');
      titleEl.className = 'pause-help-card__title';
      titleEl.textContent = title;
      const textEl = document.createElement('p');
      textEl.className = 'pause-help-card__text';
      textEl.textContent = text;
      card.append(titleEl, textEl);
      this.helpCards[id] = card;
      panel.appendChild(card);
    }

    const backBtn = this.createMenuButton({
      id: 'back-help',
      label: '← Voltar',
      kind: 'back',
      onClick: () => this.goBack()
    });
    panel.appendChild(backBtn);
    return panel;
  }

  buildConfirmModal() {
    const backdrop = document.createElement('div');
    backdrop.id = 'pause-confirm-overlay';
    backdrop.className = 'modal-backdrop';
    backdrop.style.zIndex = '1002';
    backdrop.hidden = true;

    const confirmDialog = document.createElement('section');
    confirmDialog.className = 'modal-dialog pause-dialog';
    confirmDialog.setAttribute('role', 'alertdialog');
    confirmDialog.setAttribute('aria-modal', 'true');
    confirmDialog.setAttribute('aria-labelledby', 'pause-confirm-title');

    this.confirmTitle = document.createElement('h3');
    this.confirmTitle.id = 'pause-confirm-title';
    this.confirmTitle.className = 'modal-dialog__title';

    this.confirmText = document.createElement('p');
    this.confirmText.className = 'pause-dialog__subtitle';

    const confirmActions = document.createElement('div');
    confirmActions.className = 'pause-menu__list';

    this.confirmOkBtn = this.createMenuButton({
      id: 'confirm-ok',
      label: 'Confirmar',
      kind: 'danger',
      onClick: () => {
        const target = this.pendingConfirm;
        this.hideConfirm();
        if (target === 'stage' && typeof this.onResetStageProgress === 'function') {
          this.onResetStageProgress();
        } else if (target === 'all' && typeof this.onResetAllProgress === 'function') {
          this.onResetAllProgress();
        } else if (target === 'offline-reload') {
          const mgr = getActiveBundleManager();
          if (mgr && typeof mgr.clearAndReloadAll === 'function') {
            mgr.clearAndReloadAll();
          }
        }
      }
    });

    this.confirmCancelBtn = this.createMenuButton({
      id: 'confirm-cancel',
      label: 'Cancelar',
      kind: 'back',
      onClick: () => {
        this.hideConfirm();
        this.focusFirstVisibleItem();
      }
    });

    confirmActions.append(this.confirmOkBtn, this.confirmCancelBtn);
    confirmDialog.append(this.confirmTitle, this.confirmText, confirmActions);
    backdrop.appendChild(confirmDialog);
    return backdrop;
  }

  handleMainItemClick(id) {
    this.handleActionItemClick(id);
  }

  handleActionItemClick(id) {
    if (id === 'resume') {
      if (typeof this.onResume === 'function' && !this.resumeBtn?.disabled) {
        this.onResume();
      }
      return;
    }
    if (id === 'restart') {
      if (typeof this.onRestart === 'function') {
        this.onRestart();
      }
      return;
    }
    if (id === 'map') {
      if (typeof this.onOpenMap === 'function' && !this.mapBtn?.disabled) {
        this.onOpenMap();
      }
      return;
    }
    if (id === 'reset-stage') {
      this.showConfirm('stage');
      return;
    }
    if (id === 'reset-all') {
      this.showConfirm('all');
      return;
    }
    if (id === 'credits') {
      if (typeof this.onOpenCredits === 'function') {
        this.onOpenCredits();
      }
      return;
    }
    if (
      id === PAUSE_VIEWS.match ||
      id === PAUSE_VIEWS.settings ||
      id === PAUSE_VIEWS.audioVisual ||
      id === PAUSE_VIEWS.controls ||
      id === PAUSE_VIEWS.loading ||
      id === PAUSE_VIEWS.help
    ) {
      this.openSubmenu(id);
    }
  }

  openSubmenu(view) {
    this.hideConfirm();
    this.menuState = openPauseSubmenu(this.menuState, view, view);
    this.syncActiveView();
    this.focusFirstVisibleItem();
  }

  goBack() {
    if (this.confirmBackdrop && !this.confirmBackdrop.hidden) {
      this.hideConfirm();
      this.focusFirstVisibleItem();
      return;
    }
    const result = closePauseSubmenu(this.menuState);
    this.menuState = result.state;
    if (result.shouldResume) {
      if (typeof this.onResume === 'function' && !this.resumeBtn?.disabled) {
        this.onResume();
      }
      return;
    }
    this.syncActiveView();
    const triggerBtn = result.focusTarget ? this.mainButtonsById.get(result.focusTarget) : null;
    if (triggerBtn && !triggerBtn.disabled) {
      triggerBtn.focus();
    } else {
      this.focusFirstVisibleItem();
    }
  }

  syncActiveView() {
    const view = this.menuState.view;
    this.mainViewEl.hidden = view !== PAUSE_VIEWS.main;
    this.matchViewEl.hidden = view !== PAUSE_VIEWS.match;
    this.settingsViewEl.hidden = view !== PAUSE_VIEWS.settings;
    this.audioVisualViewEl.hidden = view !== PAUSE_VIEWS.audioVisual;
    this.controlsViewEl.hidden = view !== PAUSE_VIEWS.controls;
    this.loadingViewEl.hidden = view !== PAUSE_VIEWS.loading;
    this.helpViewEl.hidden = view !== PAUSE_VIEWS.help;

    if (view === PAUSE_VIEWS.loading) {
      this.refreshOfflineSubscription();
    } else if (this.unsubscribeOffline) {
      this.unsubscribeOffline();
      this.unsubscribeOffline = null;
    }

    if (view === PAUSE_VIEWS.main) {
      const copy = REASON_COPY[this.currentReason] || REASON_COPY.manual;
      this.titleEl.textContent = copy.title;
      this.messageEl.textContent = copy.message;
      this.messageEl.hidden = false;
    } else {
      this.titleEl.textContent = SUBMENU_TITLES[view] || 'Configurações';
      this.messageEl.textContent = '';
      this.messageEl.hidden = true;
    }
  }

  showConfirm(kind) {
    this.pendingConfirm = kind;
    if (kind === 'offline-reload') {
      this.confirmTitle.textContent = 'Apagar e recarregar?';
      this.confirmText.textContent =
        'Isso apaga os arquivos salvos para modo offline e baixa tudo de novo. Seu progresso no jogo é mantido.';
    } else {
      this.confirmTitle.textContent = kind === 'all' ? 'Zerar tudo?' : 'Zerar fase?';
      this.confirmText.textContent =
        kind === 'all'
          ? 'Isso apaga todo o progresso salvo e volta para a tela inicial do jogo.'
          : 'Isso limpa o progresso desta fase e recomeça do início.';
    }
    this.confirmBackdrop.hidden = false;
    this.confirmCancelBtn.focus();
  }

  hideConfirm() {
    this.pendingConfirm = null;
    if (this.confirmBackdrop) {
      this.confirmBackdrop.hidden = true;
    }
  }

  focusFirstVisibleItem() {
    const items = this.getFocusableItems();
    if (items[0]) {
      items[0].focus();
    }
  }

  update({
    visible = false,
    reason = 'manual',
    canResume = true,
    canOpenMap = true,
    prefs = {},
    controlMode = 'keyboard'
  } = {}) {
    this.backdrop.hidden = !visible;
    if (!visible) {
      this.isMenuVisible = false;
      this.stopNavListeners();
      this.hideConfirm();
      this.menuState = resetPauseMenuState();
      this.syncActiveView();
      return;
    }

    const wasVisible = this.isMenuVisible;
    this.isMenuVisible = true;
    this.currentReason = reason;
    if (!wasVisible) {
      this.menuState = resetPauseMenuState();
    }
    this.startNavListeners();

    if (this.resumeBtn) {
      this.resumeBtn.disabled = !canResume;
    }
    if (this.mapBtn) {
      this.mapBtn.disabled = !canOpenMap;
    }

    const comfortOn = Boolean(prefs.confortoVisual);
    this.comfortBtn.setAttribute('aria-pressed', String(comfortOn));
    this.comfortBtn.textContent = comfortOn
      ? 'Reduzir efeitos: Ligado'
      : 'Reduzir efeitos: Desligado';

    const isTouch = controlMode === 'touch' || isCompactMobileViewport();
    this.touchControlsSection.hidden = !isTouch;
    if (this.nonTouchControlsCard) {
      this.nonTouchControlsCard.hidden = isTouch;
    }
    if (this.helpCards.keyboard) {
      this.helpCards.keyboard.classList.toggle('is-active', controlMode === 'keyboard');
    }
    if (this.helpCards.gamepad) {
      this.helpCards.gamepad.classList.toggle('is-active', controlMode === 'gamepad');
    }

    const tamanho = prefs.toqueTamanho || 'grande';
    for (const btn of this.sizeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.value === tamanho));
    }

    const posicao = prefs.toquePosicao || 'media';
    for (const btn of this.posButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.value === posicao));
    }

    if (this.musicSlider && typeof prefs.volumeMusica === 'number') {
      this.musicSlider.value = String(prefs.volumeMusica);
      this.musicValueEl.textContent = `${Math.round(prefs.volumeMusica * 100)}%`;
    }
    if (this.sfxSlider && typeof prefs.volumeEfeitos === 'number') {
      this.sfxSlider.value = String(prefs.volumeEfeitos);
      this.sfxValueEl.textContent = `${Math.round(prefs.volumeEfeitos * 100)}%`;
    }

    const musicPresetId = resolveAudioPresetId(prefs.volumeMusica, 'music');
    for (const btn of this.musicPresetButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.presetId === musicPresetId));
    }

    const sfxPresetId = resolveAudioPresetId(prefs.volumeEfeitos, 'sfx');
    for (const btn of this.sfxPresetButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.presetId === sfxPresetId));
    }

    this.syncActiveView();

    if (!wasVisible) {
      if (this.resumeBtn && !this.resumeBtn.disabled) {
        this.resumeBtn.focus();
      } else {
        this.focusFirstVisibleItem();
      }
    }
  }

  getActiveRoot() {
    if (this.confirmBackdrop && !this.confirmBackdrop.hidden) {
      return this.confirmBackdrop;
    }
    return this.backdrop;
  }

  getFocusableItems() {
    const root = this.getActiveRoot();
    if (!root) {
      return [];
    }
    return Array.from(root.querySelectorAll('button, input[type="range"]')).filter((el) => {
      if (el.disabled || el.hidden) {
        return false;
      }
      if (el.closest('[hidden]')) {
        return false;
      }
      return true;
    });
  }

  moveFocus(delta) {
    const items = this.getFocusableItems();
    if (items.length === 0) {
      return;
    }
    const active = document.activeElement;
    const idx = items.indexOf(active);
    const nextIdx =
      idx === -1 ? (delta > 0 ? 0 : items.length - 1) : (idx + delta + items.length) % items.length;
    items[nextIdx].focus();
  }

  adjustFocusedSlider(step) {
    const active = document.activeElement;
    if (!active || active.tagName !== 'INPUT' || active.type !== 'range') {
      return false;
    }
    const cur = Number(active.value) || 0;
    const min = Number(active.min) || 0;
    const max = active.max !== '' ? Number(active.max) : 1;
    const next = Math.max(min, Math.min(max, Number((cur + step).toFixed(2))));
    if (next !== cur) {
      active.value = String(next);
      active.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return true;
  }

  activateFocused() {
    const active = document.activeElement;
    if (active && this.getFocusableItems().includes(active) && active.tagName === 'BUTTON') {
      active.click();
    }
  }

  handleKeyNav(event) {
    if (!this.isMenuVisible) {
      return;
    }
    const code = event.code || event.key;
    if (code === 'Escape' || code === 'Backspace') {
      const inSubmenuOrConfirm =
        (this.confirmBackdrop && !this.confirmBackdrop.hidden) ||
        this.menuState.view !== PAUSE_VIEWS.main;
      if (inSubmenuOrConfirm) {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.goBack();
      }
      return;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      event.preventDefault();
      this.moveFocus(1);
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      event.preventDefault();
      this.moveFocus(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      event.preventDefault();
      if (!this.adjustFocusedSlider(0.1)) {
        this.moveFocus(1);
      }
    } else if (code === 'ArrowLeft' || code === 'KeyA') {
      event.preventDefault();
      if (!this.adjustFocusedSlider(-0.1)) {
        this.moveFocus(-1);
      }
    } else if (code === 'Enter' || code === 'Space') {
      const active = document.activeElement;
      if (active && active.tagName === 'BUTTON' && this.getFocusableItems().includes(active)) {
        event.preventDefault();
        active.click();
      }
    }
  }

  pollGamepadNav() {
    if (!this.isMenuVisible) {
      this.navRafId = null;
      return;
    }

    const pads =
      typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
        ? navigator.getGamepads() || []
        : [];
    let up = false;
    let down = false;
    let left = false;
    let right = false;
    let a = false;
    let b = false;

    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const ax = typeof pad.axes?.[0] === 'number' ? pad.axes[0] : 0;
      const ay = typeof pad.axes?.[1] === 'number' ? pad.axes[1] : 0;
      if (pad.buttons?.[12]?.pressed || ay < -0.55) up = true;
      if (pad.buttons?.[13]?.pressed || ay > 0.55) down = true;
      if (pad.buttons?.[14]?.pressed || ax < -0.55) left = true;
      if (pad.buttons?.[15]?.pressed || ax > 0.55) right = true;
      if (pad.buttons?.[0]?.pressed) a = true;
      if (pad.buttons?.[1]?.pressed) b = true;
    }

    if (down && !this.prevPadNav.down) this.moveFocus(1);
    if (up && !this.prevPadNav.up) this.moveFocus(-1);
    if (right && !this.prevPadNav.right && !this.adjustFocusedSlider(0.1)) this.moveFocus(1);
    if (left && !this.prevPadNav.left && !this.adjustFocusedSlider(-0.1)) this.moveFocus(-1);
    if (a && !this.prevPadNav.a) this.activateFocused();
    if (b && !this.prevPadNav.b) this.goBack();

    this.prevPadNav = { up, down, left, right, a, b };
    this.navRafId = requestAnimationFrame(() => this.pollGamepadNav());
  }

  startNavListeners() {
    if (typeof window === 'undefined') {
      return;
    }
    window.removeEventListener('keydown', this.onKeyNav, true);
    window.addEventListener('keydown', this.onKeyNav, true);
    if (this.navRafId === null && typeof requestAnimationFrame === 'function') {
      const pads =
        typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
          ? navigator.getGamepads() || []
          : [];
      let a = false;
      let b = false;
      for (const pad of pads) {
        if (!pad || !pad.connected) continue;
        if (pad.buttons?.[0]?.pressed) a = true;
        if (pad.buttons?.[1]?.pressed) b = true;
      }
      this.prevPadNav = { up: false, down: false, left: false, right: false, a, b };
      this.navRafId = requestAnimationFrame(() => this.pollGamepadNav());
    }
  }

  stopNavListeners() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyNav, true);
    }
    if (this.navRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.navRafId);
      this.navRafId = null;
    }
  }

  destroy() {
    this.isMenuVisible = false;
    this.stopNavListeners();
    if (this.unsubscribeOffline) {
      this.unsubscribeOffline();
      this.unsubscribeOffline = null;
    }
    if (this.confirmBackdrop) {
      this.confirmBackdrop.remove();
    }
    if (this.backdrop) {
      this.backdrop.remove();
    }
  }
}
