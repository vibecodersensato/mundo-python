export const PAUSE_BUTTON_ID = 'mp-pause-btn';

const PAUSE_ICON_SVG =
  '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true" shape-rendering="crispEdges">' +
  '<rect x="3" y="2" width="4" height="12" fill="#f6b94e" stroke="#181b27" stroke-width="1"/>' +
  '<rect x="9" y="2" width="4" height="12" fill="#f6b94e" stroke="#181b27" stroke-width="1"/>' +
  '</svg>';

const CLOSE_ICON_SVG =
  '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true" shape-rendering="crispEdges">' +
  '<path d="M3 2H5V4H7V6H9V4H11V2H13V5H11V7H10V9H11V11H13V14H11V12H9V10H7V12H5V14H3V11H5V9H6V7H5V5H3V2Z" fill="#f6b94e" stroke="#181b27" stroke-width="1"/>' +
  '</svg>';

export function getPauseButtonIconSvg(mode = 'pause') {
  return mode === 'close' ? CLOSE_ICON_SVG : PAUSE_ICON_SVG;
}

export class PauseButton {
  constructor({
    onClick,
    mode = 'pause',
    ariaLabel = 'Pausar jogo',
    inline = false,
    root = typeof document !== 'undefined' ? document.getElementById('app') || document.body : null
  } = {}) {
    if (typeof document !== 'undefined') {
      const existing = document.getElementById(PAUSE_BUTTON_ID);
      if (existing) {
        existing.remove();
      }
    }

    this.onClick = onClick;
    this.mode = mode;
    this.el = null;

    if (typeof document === 'undefined' || !root) {
      return;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = PAUSE_BUTTON_ID;
    btn.className = inline ? 'mp-pause-button mp-pause-button--inline' : 'mp-pause-button';
    btn.dataset.mode = this.mode;
    btn.setAttribute('aria-label', ariaLabel);
    btn.innerHTML = getPauseButtonIconSvg(this.mode);

    this.handleClick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      btn.blur?.();
      if (typeof this.onClick === 'function') {
        this.onClick();
      }
    };

    btn.addEventListener('click', this.handleClick);
    root.appendChild(btn);
    this.el = btn;
  }

  setMode(mode = 'pause', ariaLabel) {
    this.mode = mode === 'close' ? 'close' : 'pause';
    if (!this.el) {
      return;
    }
    this.el.dataset.mode = this.mode;
    this.el.innerHTML = getPauseButtonIconSvg(this.mode);
    const label = ariaLabel || (this.mode === 'close' ? 'Fechar' : 'Pausar jogo');
    this.el.setAttribute('aria-label', label);
  }

  setVisible(visible) {
    if (this.el) {
      this.el.hidden = !visible;
    }
  }

  destroy() {
    if (this.el) {
      this.el.removeEventListener('click', this.handleClick);
      this.el.remove();
      this.el = null;
    }
  }
}
