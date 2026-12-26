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

    this.getDevMode = typeof getDevMode === 'function' ? getDevMode : () => false;
    this.onToggleDevMode = typeof onToggleDevMode === 'function' ? onToggleDevMode : null;

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'credits-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog';
    this.dialog.style.position = 'relative';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.setAttribute('aria-modal', 'true');
    this.dialog.setAttribute('aria-labelledby', 'credits-title');

    const titleEl = document.createElement('h2');
    titleEl.id = 'credits-title';
    titleEl.className = 'modal-dialog__title';
    titleEl.textContent = 'Créditos e licenças';

    const list = document.createElement('ul');
    list.style.listStyle = 'none';
    list.style.padding = '0';
    list.style.margin = '12px 0';
    list.style.display = 'flex';
    list.style.flexDirection = 'column';
    list.style.gap = '8px';

    for (const entry of CREDITS_ENTRIES) {
      const li = document.createElement('li');
      li.style.fontSize = 'var(--text-body-md)';
      const strong = document.createElement('strong');
      strong.style.display = 'block';
      strong.style.color = 'var(--color-primary)';
      strong.textContent = entry.item;
      const meta = document.createElement('span');
      meta.style.color = 'var(--color-on-surface-variant)';
      meta.textContent = `${entry.author} — ${entry.license}`;
      li.append(strong, meta);
      list.appendChild(li);
    }

    const disclaimer = document.createElement('p');
    disclaimer.className = 'modal-dialog__message';
    disclaimer.style.fontSize = 'var(--text-body-md)';
    disclaimer.style.borderTop = '2px solid var(--color-outline-variant)';
    disclaimer.style.paddingTop = '10px';
    disclaimer.textContent = PSF_DISCLAIMER;

    const actions = document.createElement('div');
    actions.className = 'modal-dialog__actions';
    actions.style.paddingRight = '52px';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'button-primary';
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
    this.devModeBtn.className = 'modal-dialog__lock-btn';
    this.devModeBtn.addEventListener('click', () => {
      if (this.onToggleDevMode) {
        const next = this.onToggleDevMode();
        this.syncDevMode(Boolean(next));
      } else {
        this.syncDevMode(Boolean(this.getDevMode()));
      }
    });

    this.syncDevMode(Boolean(this.getDevMode()));

    actions.appendChild(this.closeBtn);
    this.dialog.append(titleEl, list, disclaimer, actions, this.devModeBtn);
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

  show() {
    this.syncDevMode(Boolean(this.getDevMode()));
    this.backdrop.hidden = false;
    this.closeBtn.focus();
  }

  hide() {
    this.backdrop.hidden = true;
  }

  destroy() {
    if (this.backdrop) {
      this.backdrop.remove();
    }
  }
}
