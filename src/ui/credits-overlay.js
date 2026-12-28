import { CREDITS_ENTRIES, PSF_DISCLAIMER } from '../logic/credits-catalog.js';

const LOCK_SVG_CLOSED =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" shape-rendering="crispEdges">' +
  '<path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
  '<rect x="5" y="10" width="14" height="11" rx="1" fill="currentColor"/>' +
  '<rect x="11" y="14" width="2" height="4" fill="#181b27"/>' +
  '</svg>';

const LOCK_SVG_OPEN =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" shape-rendering="crispEdges">' +
  '<path d="M7 10V7a5 5 0 0 1 9.5-2" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
  '<rect x="5" y="10" width="14" height="11" rx="1" fill="currentColor"/>' +
  '<rect x="11" y="14" width="2" height="4" fill="#181b27"/>' +
  '</svg>';

export class CreditsOverlay {
  constructor({ onClose, getDevMode, onToggleDevMode } = {}) {
    const existing = document.getElementById('credits-overlay');
    if (existing) {
      existing.remove();
    }

    this.onClose = typeof onClose === 'function' ? onClose : null;
    this.getDevMode = typeof getDevMode === 'function' ? getDevMode : () => false;
    this.onToggleDevMode = typeof onToggleDevMode === 'function' ? onToggleDevMode : null;
    this.gamepadRafId = null;
    this.prevPadClose = true;

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'credits-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog credits-dialog';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.setAttribute('aria-modal', 'true');
    this.dialog.setAttribute('aria-labelledby', 'credits-title');

    const titleEl = document.createElement('h2');
    titleEl.id = 'credits-title';
    titleEl.className = 'modal-dialog__title credits-dialog__title';
    titleEl.textContent = 'Créditos e licenças';

    const body = document.createElement('div');
    body.className = 'credits-dialog__body';
    this.bodyEl = body;

    const list = document.createElement('ul');
    list.className = 'credits-dialog__list';

    for (const entry of CREDITS_ENTRIES) {
      const li = document.createElement('li');
      li.className = 'credits-dialog__item';
      const strong = document.createElement('strong');
      strong.className = 'credits-dialog__item-title';
      strong.textContent = entry.item;
      const meta = document.createElement('span');
      meta.className = 'credits-dialog__item-meta';
      meta.textContent = `${entry.author} — ${entry.license}`;
      li.append(strong, meta);
      list.appendChild(li);
    }

    const disclaimer = document.createElement('p');
    disclaimer.className = 'modal-dialog__message credits-dialog__disclaimer';
    disclaimer.textContent = PSF_DISCLAIMER;

    body.append(list, disclaimer);

    const footer = document.createElement('div');
    footer.className = 'credits-dialog__footer';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'button-primary credits-dialog__close';
    this.closeBtn.textContent = 'Fechar';
    this.closeBtn.addEventListener('click', () => {
      this.hide();
      if (typeof onClose === 'function') {
        onClose();
      }
    });

    this.devModeBtn = document.createElement('button');
    this.devModeBtn.type = 'button';
    this.devModeBtn.id = 'credits-dev-mode-btn';
    this.devModeBtn.className = 'modal-dialog__lock-btn credits-dialog__lock-btn';
    this.devModeBtn.addEventListener('click', () => {
      if (this.onToggleDevMode) {
        const next = this.onToggleDevMode();
        this.syncDevMode(Boolean(next));
      } else {
        this.syncDevMode(Boolean(this.getDevMode()));
      }
    });

    this.syncDevMode(Boolean(this.getDevMode()));

    footer.append(this.closeBtn, this.devModeBtn);
    this.dialog.append(titleEl, body, footer);
    this.backdrop.appendChild(this.dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
  }

  syncDevMode(enabled) {
    if (!this.devModeBtn) {
      return;
    }
    const active = Boolean(enabled);
    this.devModeBtn.innerHTML = active ? LOCK_SVG_OPEN : LOCK_SVG_CLOSED;
    this.devModeBtn.setAttribute('aria-pressed', String(active));
    this.devModeBtn.setAttribute(
      'aria-label',
      active
        ? 'Modo desenvolvedor ativo — clique para desativar'
        : 'Ativar modo desenvolvedor'
    );
    this.devModeBtn.title = active
      ? 'Modo desenvolvedor ativo (clique para desativar)'
      : 'Ativar modo desenvolvedor';
    this.devModeBtn.classList.toggle('is-unlocked', active);
  }

  startGamepadNav() {
    if (
      this.gamepadRafId !== null ||
      typeof requestAnimationFrame !== 'function' ||
      typeof navigator === 'undefined' ||
      typeof navigator.getGamepads !== 'function'
    ) {
      return;
    }
    const readPadState = () => {
      const pads = navigator.getGamepads() || [];
      let scrollDir = 0;
      let closeHeld = false;
      for (const pad of pads) {
        if (!pad || !pad.connected) continue;
        const ay = typeof pad.axes?.[1] === 'number' ? pad.axes[1] : 0;
        if (pad.buttons?.[12]?.pressed || ay < -0.5) scrollDir = -1;
        else if (pad.buttons?.[13]?.pressed || ay > 0.5) scrollDir = 1;
        if (
          pad.buttons?.[0]?.pressed ||
          pad.buttons?.[1]?.pressed ||
          pad.buttons?.[9]?.pressed
        ) {
          closeHeld = true;
        }
      }
      return { scrollDir, closeHeld };
    };

    this.prevPadClose = readPadState().closeHeld;
    const poll = () => {
      if (this.backdrop.hidden) {
        this.gamepadRafId = null;
        return;
      }
      const { scrollDir, closeHeld } = readPadState();
      if (scrollDir !== 0 && this.bodyEl) {
        this.bodyEl.scrollTop += scrollDir * 8;
      }
      if (closeHeld && !this.prevPadClose) {
        this.hide();
        if (this.onClose) {
          this.onClose();
        }
        return;
      }
      this.prevPadClose = closeHeld;
      this.gamepadRafId = requestAnimationFrame(poll);
    };
    this.gamepadRafId = requestAnimationFrame(poll);
  }

  stopGamepadNav() {
    if (this.gamepadRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.gamepadRafId);
      this.gamepadRafId = null;
    }
  }

  show() {
    this.syncDevMode(Boolean(this.getDevMode()));
    this.backdrop.hidden = false;
    this.closeBtn.focus();
    this.startGamepadNav();
  }

  hide() {
    this.stopGamepadNav();
    this.backdrop.hidden = true;
  }

  destroy() {
    this.stopGamepadNav();
    if (this.backdrop) {
      this.backdrop.remove();
    }
  }
}
