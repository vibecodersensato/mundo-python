const REASON_COPY = Object.freeze({
  manual: {
    title: 'Jogo pausado',
    message: 'A ação e o cronômetro estão congelados. Retome quando estiver pronto.'
  },
  blur: {
    title: 'Pausado automaticamente',
    message: 'Você saiu da janela ou mudou de aba. O som foi silenciado até retomar.'
  },
  'gamepad-disconnect': {
    title: 'Joystick desconectado',
    message:
      'O controle foi desconectado durante a fase. Reconecte-o ou retome usando teclado ou toque.'
  },
  portrait: {
    title: 'Vire o aparelho para a horizontal',
    message:
      'Para enxergar bem toda a fase, gire o celular para o modo paisagem e retome a partida.'
  }
});

const TOUCH_SIZE_OPTIONS = Object.freeze([
  { value: 'pequeno', label: 'Pequeno' },
  { value: 'medio', label: 'Médio' },
  { value: 'grande', label: 'Grande' }
]);

const TOUCH_POS_OPTIONS = Object.freeze([
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' }
]);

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

    this.onResetStageProgress = onResetStageProgress;
    this.onResetAllProgress = onResetAllProgress;
    this.onToggleComfort = onToggleComfort;
    this.onChangeTouchLayout = onChangeTouchLayout;
    this.onChangeVolumes = onChangeVolumes;
    this.onOpenCredits = onOpenCredits;
    this.onOpenMap = onOpenMap;
    this.sizeButtons = [];
    this.posButtons = [];
    this.pendingConfirm = null;

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'pause-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.setAttribute('aria-modal', 'true');
    this.dialog.setAttribute('aria-labelledby', 'pause-overlay-title');

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'pause-overlay-title';
    this.titleEl.className = 'modal-dialog__title';

    this.messageEl = document.createElement('p');
    this.messageEl.className = 'modal-dialog__message';

    const prefsSection = document.createElement('div');
    prefsSection.className = 'modal-dialog__section';

    const comfortLabel = document.createElement('span');
    comfortLabel.className = 'modal-dialog__label';
    comfortLabel.textContent = 'Conforto visual';

    this.comfortBtn = document.createElement('button');
    this.comfortBtn.type = 'button';
    this.comfortBtn.className = 'button-chip';
    this.comfortBtn.setAttribute('aria-pressed', 'false');
    this.comfortBtn.addEventListener('click', () => {
      if (typeof this.onToggleComfort === 'function') {
        this.onToggleComfort();
      }
    });

    this.touchControlsSection = document.createElement('div');
    this.touchControlsSection.className = 'modal-dialog__section';
    this.touchControlsSection.style.padding = '0';
    this.touchControlsSection.style.border = 'none';
    this.touchControlsSection.style.margin = '0';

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

    this.controlInfoLabel = document.createElement('span');
    this.controlInfoLabel.className = 'modal-dialog__label';
    this.controlInfoText = document.createElement('p');
    this.controlInfoText.className = 'modal-dialog__message';
    this.controlInfoText.style.margin = '0';
    this.controlInfoSection = document.createElement('div');
    this.controlInfoSection.append(this.controlInfoLabel, this.controlInfoText);

    const musicLabel = document.createElement('label');
    musicLabel.className = 'modal-dialog__label';
    musicLabel.textContent = 'Volume da música';
    this.musicSlider = document.createElement('input');
    this.musicSlider.type = 'range';
    this.musicSlider.min = '0';
    this.musicSlider.max = '1';
    this.musicSlider.step = '0.1';
    this.musicSlider.style.width = '100%';
    this.musicSlider.addEventListener('input', () => {
      if (typeof this.onChangeVolumes === 'function') {
        this.onChangeVolumes({ volumeMusica: Number(this.musicSlider.value) });
      }
    });

    const sfxLabel = document.createElement('label');
    sfxLabel.className = 'modal-dialog__label';
    sfxLabel.textContent = 'Volume dos efeitos';
    this.sfxSlider = document.createElement('input');
    this.sfxSlider.type = 'range';
    this.sfxSlider.min = '0';
    this.sfxSlider.max = '1';
    this.sfxSlider.step = '0.1';
    this.sfxSlider.style.width = '100%';
    this.sfxSlider.addEventListener('input', () => {
      if (typeof this.onChangeVolumes === 'function') {
        this.onChangeVolumes({ volumeEfeitos: Number(this.sfxSlider.value) });
      }
    });

    prefsSection.append(
      comfortLabel,
      this.comfortBtn,
      this.touchControlsSection,
      this.controlInfoSection,
      musicLabel,
      this.musicSlider,
      sfxLabel,
      this.sfxSlider
    );

    const actions = document.createElement('div');
    actions.className = 'modal-dialog__actions';

    this.resumeBtn = document.createElement('button');
    this.resumeBtn.type = 'button';
    this.resumeBtn.className = 'button-primary';
    this.resumeBtn.textContent = 'Retomar';
    this.resumeBtn.addEventListener('click', () => {
      if (typeof onResume === 'function') {
        onResume();
      }
    });

    this.restartBtn = document.createElement('button');
    this.restartBtn.type = 'button';
    this.restartBtn.className = 'button-secondary';
    this.restartBtn.textContent = 'Reiniciar fase';
    this.restartBtn.addEventListener('click', () => {
      if (typeof onRestart === 'function') {
        onRestart();
      }
    });

    this.resetStageBtn = document.createElement('button');
    this.resetStageBtn.type = 'button';
    this.resetStageBtn.className = 'button-secondary';
    this.resetStageBtn.textContent = 'Zerar Fase';
    this.resetStageBtn.addEventListener('click', () => {
      this.showConfirm('stage');
    });

    this.resetAllBtn = document.createElement('button');
    this.resetAllBtn.type = 'button';
    this.resetAllBtn.className = 'button-secondary';
    this.resetAllBtn.textContent = 'Zerar Tudo';
    this.resetAllBtn.addEventListener('click', () => {
      this.showConfirm('all');
    });

    this.prefsSection = prefsSection;

    this.helpSection = document.createElement('div');
    this.helpSection.className = 'modal-dialog__section';
    this.helpSection.hidden = true;
    const helpEntries = [
      ['Teclado', 'AD/Setas mover · Shift correr · Espaço pular · X lançar tecla · V conforto · Esc pausar.'],
      ['Toque', 'Use os botões na tela. Ajuste tamanho e altura na pausa quando estiver no modo toque.'],
      ['Joystick', 'Analógico/D-pad mover · A/B pular · X/Y lançar tecla · Start pausar.'],
      ['Itens', 'Café: velocidade extra · Crachá: proteção de 1 golpe · Teclado: munição · Pendrive: 3 por fase.']
    ];
    for (const [label, text] of helpEntries) {
      const lbl = document.createElement('span');
      lbl.className = 'modal-dialog__label';
      lbl.textContent = label;
      const p = document.createElement('p');
      p.className = 'modal-dialog__message';
      p.style.margin = '0';
      p.textContent = text;
      this.helpSection.append(lbl, p);
    }
    this.helpBackBtn = document.createElement('button');
    this.helpBackBtn.type = 'button';
    this.helpBackBtn.className = 'button-primary';
    this.helpBackBtn.textContent = 'Voltar';
    this.helpBackBtn.addEventListener('click', () => {
      this.hideHelp();
    });
    const helpActions = document.createElement('div');
    helpActions.className = 'modal-dialog__actions';
    helpActions.appendChild(this.helpBackBtn);
    this.helpSection.appendChild(helpActions);

    this.creditsBtn = document.createElement('button');
    this.creditsBtn.type = 'button';
    this.creditsBtn.className = 'button-secondary';
    this.creditsBtn.textContent = 'Créditos';
    this.creditsBtn.addEventListener('click', () => {
      if (typeof this.onOpenCredits === 'function') {
        this.onOpenCredits();
      }
    });

    this.helpBtn = document.createElement('button');
    this.helpBtn.type = 'button';
    this.helpBtn.className = 'button-secondary';
    this.helpBtn.textContent = 'Ajuda';
    this.helpBtn.addEventListener('click', () => {
      this.showHelp();
    });

    this.mapBtn = document.createElement('button');
    this.mapBtn.type = 'button';
    this.mapBtn.className = 'button-secondary';
    this.mapBtn.textContent = 'Mapa';
    this.mapBtn.addEventListener('click', () => {
      if (typeof this.onOpenMap === 'function') {
        this.onOpenMap();
      }
    });

    this.confirmBackdrop = document.createElement('div');
    this.confirmBackdrop.id = 'pause-confirm-overlay';
    this.confirmBackdrop.className = 'modal-backdrop';
    this.confirmBackdrop.style.zIndex = '1002';
    this.confirmBackdrop.hidden = true;

    const confirmDialog = document.createElement('section');
    confirmDialog.className = 'modal-dialog';
    confirmDialog.setAttribute('role', 'alertdialog');
    confirmDialog.setAttribute('aria-modal', 'true');
    confirmDialog.setAttribute('aria-labelledby', 'pause-confirm-title');

    this.confirmTitle = document.createElement('h3');
    this.confirmTitle.id = 'pause-confirm-title';
    this.confirmTitle.className = 'modal-dialog__title';

    this.confirmText = document.createElement('p');
    this.confirmText.className = 'modal-dialog__message';
    this.confirmText.style.margin = '0';

    const confirmActions = document.createElement('div');
    confirmActions.className = 'modal-dialog__actions';

    this.confirmOkBtn = document.createElement('button');
    this.confirmOkBtn.type = 'button';
    this.confirmOkBtn.className = 'button-primary';
    this.confirmOkBtn.textContent = 'Confirmar';
    this.confirmOkBtn.addEventListener('click', () => {
      const target = this.pendingConfirm;
      this.hideConfirm();
      if (target === 'stage' && typeof this.onResetStageProgress === 'function') {
        this.onResetStageProgress();
      } else if (target === 'all' && typeof this.onResetAllProgress === 'function') {
        this.onResetAllProgress();
      }
    });

    this.confirmCancelBtn = document.createElement('button');
    this.confirmCancelBtn.type = 'button';
    this.confirmCancelBtn.className = 'button-secondary';
    this.confirmCancelBtn.textContent = 'Cancelar';
    this.confirmCancelBtn.addEventListener('click', () => {
      this.hideConfirm();
    });

    confirmActions.append(this.confirmOkBtn, this.confirmCancelBtn);
    confirmDialog.append(this.confirmTitle, this.confirmText, confirmActions);
    this.confirmBackdrop.appendChild(confirmDialog);

    this.actionsEl = actions;
    actions.append(
      this.resumeBtn,
      this.restartBtn,
      this.mapBtn,
      this.helpBtn,
      this.resetStageBtn,
      this.resetAllBtn,
      this.creditsBtn
    );
    this.dialog.append(
      this.titleEl,
      this.messageEl,
      prefsSection,
      this.helpSection,
      actions
    );
    this.backdrop.appendChild(this.dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
    root.appendChild(this.confirmBackdrop);
  }

  showHelp() {
    this.hideConfirm();
    this.prefsSection.hidden = true;
    this.actionsEl.hidden = true;
    this.helpSection.hidden = false;
    this.helpBackBtn.focus();
  }

  hideHelp() {
    if (this.helpSection) {
      this.helpSection.hidden = true;
    }
    if (this.prefsSection) {
      this.prefsSection.hidden = false;
    }
    if (this.actionsEl) {
      this.actionsEl.hidden = false;
    }
  }

  showConfirm(kind) {
    this.hideHelp();
    this.pendingConfirm = kind;
    this.confirmTitle.textContent = kind === 'all' ? 'Zerar Tudo?' : 'Zerar Fase?';
    this.confirmText.textContent =
      kind === 'all'
        ? 'Tem certeza? Isso apaga todo o progresso salvo e reinicia o jogo do início absoluto.'
        : 'Tem certeza? Isso limpa tudo o que foi pego nesta fase e reinicia do começo.';
    this.confirmBackdrop.hidden = false;
    this.confirmCancelBtn.focus();
  }

  hideConfirm() {
    this.pendingConfirm = null;
    if (this.confirmBackdrop) {
      this.confirmBackdrop.hidden = true;
    }
  }

  update({
    visible = false,
    reason = 'manual',
    canResume = true,
    prefs = {},
    controlMode = 'keyboard'
  } = {}) {
    this.backdrop.hidden = !visible;
    if (!visible) {
      this.hideConfirm();
      this.hideHelp();
      return;
    }

    const copy = REASON_COPY[reason] || REASON_COPY.manual;
    this.titleEl.textContent = copy.title;
    this.messageEl.textContent = copy.message;
    this.resumeBtn.disabled = !canResume;

    const comfortOn = Boolean(prefs.confortoVisual);
    this.comfortBtn.setAttribute('aria-pressed', String(comfortOn));
    this.comfortBtn.textContent = comfortOn
      ? 'Reduzir efeitos: Ligado'
      : 'Reduzir efeitos: Desligado';

    const isTouch = controlMode === 'touch';
    this.touchControlsSection.hidden = !isTouch;
    this.controlInfoSection.hidden = isTouch;
    if (!isTouch) {
      if (controlMode === 'gamepad') {
        this.controlInfoLabel.textContent = 'Modo atual: Joystick';
        this.controlInfoText.textContent =
          'Analógico/D-pad mover · A/B pular · X/Y lançar tecla · Start pausar.';
      } else {
        this.controlInfoLabel.textContent = 'Modo atual: Teclado';
        this.controlInfoText.textContent =
          'AD/Setas mover · Shift correr · Espaço pular · X lançar tecla · V conforto · Esc pausar.';
      }
    }

    const tamanho = prefs.toqueTamanho || 'medio';
    for (const btn of this.sizeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.value === tamanho));
    }

    const posicao = prefs.toquePosicao || 'media';
    for (const btn of this.posButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.value === posicao));
    }

    if (this.musicSlider && typeof prefs.volumeMusica === 'number') {
      this.musicSlider.value = String(prefs.volumeMusica);
    }
    if (this.sfxSlider && typeof prefs.volumeEfeitos === 'number') {
      this.sfxSlider.value = String(prefs.volumeEfeitos);
    }
  }

  destroy() {
    if (this.confirmBackdrop) {
      this.confirmBackdrop.remove();
    }
    if (this.backdrop) {
      this.backdrop.remove();
    }
  }
}
