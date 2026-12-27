import { EMPTY_INPUT_SAMPLE } from '../logic/input-state.js';
import { detectTouchCapability } from '../ui/viewport-layout.js';

function isTouchCapableDevice() {
  return detectTouchCapability();
}

export function resolveDpadSlideAction({ clientX, leftRect, rightRect } = {}) {
  if (
    typeof clientX !== 'number' ||
    !Number.isFinite(clientX) ||
    !leftRect ||
    !rightRect
  ) {
    return null;
  }
  const midX = (leftRect.right + rightRect.left) / 2;
  return clientX <= midX ? 'left' : 'right';
}

export function resolveActionSlideState({ current, clientX, runRect, jumpRect } = {}) {
  if (
    typeof clientX !== 'number' ||
    !Number.isFinite(clientX) ||
    !runRect ||
    !jumpRect
  ) {
    return current;
  }
  if (current !== 'run' && current !== 'run+jump') {
    return current;
  }
  const midX = (runRect.right + jumpRect.left) / 2;
  return clientX >= midX ? 'run+jump' : 'run';
}

export class TouchInput {
  constructor({ tamanho = 'grande', posicao = 'media', onPause } = {}) {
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

    actions.append(this.runBtn, this.jumpBtn);

    this.el.append(dpad, actions);
    const root = document.getElementById('app') || document.body;
    root.appendChild(this.el);

    this.applyLayout({ tamanho, posicao });
    this.syncDocumentVisibilityClass();

    this.onWindowBlur = () => this.releaseAll();
    this.onViewportSync = () => {
      this.releaseAll();
      if (isTouchCapableDevice() && !this.visible) {
        this.setVisible(true);
      }
    };
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onViewportSync);
    window.addEventListener('orientationchange', this.onViewportSync);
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
      this.syncPressedClasses();
      if (action === 'jump') {
        this.queuedJumpPress = true;
      } else if (action === 'run') {
        this.queuedFirePress = true;
      }
    });

    if (action === 'left' || action === 'right') {
      btn.addEventListener('pointermove', (event) => {
        const current = this.activePointers.get(event.pointerId);
        if (current !== 'left' && current !== 'right') {
          return;
        }
        event.preventDefault();
        const nextAction = resolveDpadSlideAction({
          clientX: event.clientX,
          leftRect: this.leftBtn?.getBoundingClientRect?.(),
          rightRect: this.rightBtn?.getBoundingClientRect?.()
        });
        if (nextAction && nextAction !== current) {
          this.activePointers.set(event.pointerId, nextAction);
          this.syncPressedClasses();
        }
      });
    } else if (action === 'run') {
      btn.addEventListener('pointermove', (event) => {
        const current = this.activePointers.get(event.pointerId);
        if (current !== 'run' && current !== 'run+jump') {
          return;
        }
        event.preventDefault();
        const nextState = resolveActionSlideState({
          current,
          clientX: event.clientX,
          runRect: this.runBtn?.getBoundingClientRect?.(),
          jumpRect: this.jumpBtn?.getBoundingClientRect?.()
        });
        if (nextState !== current) {
          this.activePointers.set(event.pointerId, nextState);
          if (nextState === 'run+jump') {
            this.queuedJumpPress = true;
          }
          this.syncPressedClasses();
        }
      });
    }

    const release = (event) => {
      this.activePointers.delete(event.pointerId);
      this.syncPressedClasses();
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('contextmenu', (event) => event.preventDefault());

    return btn;
  }

  syncPressedClasses() {
    this.leftBtn?.classList.toggle('is-pressed', this.isActionHeld('left'));
    this.rightBtn?.classList.toggle('is-pressed', this.isActionHeld('right'));
    this.runBtn?.classList.toggle('is-pressed', this.isActionHeld('run'));
    this.jumpBtn?.classList.toggle('is-pressed', this.isActionHeld('jump'));
  }

  isActionHeld(action) {
    for (const held of this.activePointers.values()) {
      if (held === action) {
        return true;
      }
      if (held === 'run+jump' && (action === 'run' || action === 'jump')) {
        return true;
      }
    }
    return false;
  }

  applyLayout({ tamanho = 'grande', posicao = 'media' } = {}) {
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
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.touchPos = posicao;
      document.documentElement.dataset.touchSize = tamanho;
    }
  }

  syncDocumentVisibilityClass() {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.classList.toggle('mp-touch-controls-visible', this.visible);
    }
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    this.el.hidden = !this.visible;
    this.syncDocumentVisibilityClass();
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
    window.removeEventListener('resize', this.onViewportSync);
    window.removeEventListener('orientationchange', this.onViewportSync);
    this.releaseAll();
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.classList.remove('mp-touch-controls-visible');
    }
    if (this.el) {
      this.el.remove();
    }
  }
}
