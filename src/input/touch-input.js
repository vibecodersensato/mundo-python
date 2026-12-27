import { EMPTY_INPUT_SAMPLE } from '../logic/input-state.js';

function isTouchCapableDevice() {
  if (typeof window === 'undefined') {
    return false;
  }
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const hasTouchPoints =
    typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0;
  return Boolean(hasCoarsePointer || hasTouchPoints);
}

export class TouchInput {
  constructor({ tamanho = 'grande', posicao = 'alta', onPause } = {}) {
    const existing = document.getElementById('touch-controls');
    if (existing) {
      existing.remove();
    }

    this.onPause = onPause;
    this.activePointers = new Map();
    this.queuedJumpPress = false;
    this.queuedFirePress = false;
    this.queuedPausePress = false;
    this.visible = isTouchCapableDevice();

    this.el = document.createElement('div');
    this.el.id = 'touch-controls';
    this.el.className = 'touch-controls';
    this.el.setAttribute('aria-label', 'Controles de toque');
    this.el.hidden = !this.visible;

    const dpad = document.createElement('div');
    dpad.className = 'touch-controls__cluster touch-controls__cluster--left';

    this.leftBtn = this.createButton('left', '◀', 'Andar para a esquerda');
    this.rightBtn = this.createButton('right', '▶', 'Andar para a direita');
    dpad.append(this.leftBtn, this.rightBtn);

    const actions = document.createElement('div');
    actions.className = 'touch-controls__cluster touch-controls__cluster--right';

    this.runBtn = this.createButton('run', '⚡', 'Correr ou lançar tecla');
    this.jumpBtn = this.createButton('jump', '▲', 'Pular');
    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 'touch-controls__pause';
    this.pauseBtn.textContent = '⏸';
    this.pauseBtn.setAttribute('aria-label', 'Pausar jogo');
    this.pauseBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.queuedPausePress = true;
      if (typeof this.onPause === 'function') {
        this.onPause();
      }
    });

    actions.append(this.runBtn, this.jumpBtn);

    this.el.append(dpad, actions, this.pauseBtn);
    const root = document.getElementById('app') || document.body;
    root.appendChild(this.el);

    this.applyLayout({ tamanho, posicao });

    this.onWindowBlur = () => this.releaseAll();
    window.addEventListener('blur', this.onWindowBlur);
  }

  createButton(action, symbol, label) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `button-touch-arcade button-touch-arcade--${action}`;
    btn.textContent = symbol;
    btn.dataset.action = action;
    btn.setAttribute('aria-label', label);

    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.setVisible(true);
      if (typeof btn.setPointerCapture === 'function') {
        try {
          btn.setPointerCapture(event.pointerId);
        } catch {
          // Ignora navegadores que não suportam captura em todos os ponteiros
        }
      }
      this.activePointers.set(event.pointerId, action);
      btn.classList.add('is-pressed');
      if (action === 'jump') {
        this.queuedJumpPress = true;
      } else if (action === 'run') {
        this.queuedFirePress = true;
      }
    });

    const release = (event) => {
      this.activePointers.delete(event.pointerId);
      if (!this.isActionHeld(action)) {
        btn.classList.remove('is-pressed');
      }
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('contextmenu', (event) => event.preventDefault());

    return btn;
  }

  isActionHeld(action) {
    for (const held of this.activePointers.values()) {
      if (held === action) {
        return true;
      }
    }
    return false;
  }

  applyLayout({ tamanho = 'grande', posicao = 'alta' } = {}) {
    this.el.classList.remove(
      'touch-controls--pequeno',
      'touch-controls--medio',
      'touch-controls--grande',
      'touch-controls--gigante',
      'touch-controls--baixa',
      'touch-controls--media',
      'touch-controls--alta'
    );
    this.el.classList.add(
      `touch-controls--${tamanho}`,
      `touch-controls--${posicao}`
    );
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    this.el.hidden = !this.visible;
  }

  releaseAll() {
    this.activePointers.clear();
    this.queuedJumpPress = false;
    this.queuedFirePress = false;
    this.queuedPausePress = false;
    this.leftBtn.classList.remove('is-pressed');
    this.rightBtn.classList.remove('is-pressed');
    this.runBtn.classList.remove('is-pressed');
    this.jumpBtn.classList.remove('is-pressed');
  }

  clearQueued() {
    this.queuedJumpPress = false;
    this.queuedFirePress = false;
    this.queuedPausePress = false;
  }

  sample() {
    if (!this.visible && this.activePointers.size === 0 && !this.queuedPausePress) {
      return { ...EMPTY_INPUT_SAMPLE };
    }

    const left = this.isActionHeld('left');
    const right = this.isActionHeld('right');
    const run = this.isActionHeld('run');
    const jumpHeld = this.isActionHeld('jump');

    const jumpJustPressed = this.queuedJumpPress;
    const fireJustPressed = this.queuedFirePress;
    const pauseJustPressed = this.queuedPausePress;

    this.clearQueued();

    return {
      left,
      right,
      run,
      jumpHeld,
      jumpJustPressed,
      toggleCoffeeJustPressed: false,
      fireJustPressed,
      toggleComfortJustPressed: false,
      pauseJustPressed
    };
  }

  destroy() {
    window.removeEventListener('blur', this.onWindowBlur);
    this.releaseAll();
    if (this.el) {
      this.el.remove();
    }
  }
}
