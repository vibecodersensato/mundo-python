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
    onToggleComfort,
    onChangeTouchLayout,
    onChangeVolumes,
    onOpenCredits
  } = {}) {
    const existing = document.getElementById('pause-overlay');
    if (existing) {
      existing.remove();
    }

    this.onToggleComfort = onToggleComfort;
    this.onChangeTouchLayout = onChangeTouchLayout;
    this.onChangeVolumes = onChangeVolumes;
    this.onOpenCredits = onOpenCredits;
    this.sizeButtons = [];
    this.posButtons = [];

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
      sizeLabel,
      sizeRow,
      posLabel,
      posRow,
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

    this.creditsBtn = document.createElement('button');
    this.creditsBtn.type = 'button';
    this.creditsBtn.className = 'button-secondary';
    this.creditsBtn.textContent = 'Créditos';
    this.creditsBtn.addEventListener('click', () => {
      if (typeof this.onOpenCredits === 'function') {
        this.onOpenCredits();
      }
    });

    actions.append(this.resumeBtn, this.restartBtn, this.creditsBtn);
    this.dialog.append(this.titleEl, this.messageEl, prefsSection, actions);
    this.backdrop.appendChild(this.dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
  }

  update({
    visible = false,
    reason = 'manual',
    canResume = true,
    prefs = {}
  } = {}) {
    this.backdrop.hidden = !visible;
    if (!visible) {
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
    if (this.backdrop) {
      this.backdrop.remove();
    }
  }
}
