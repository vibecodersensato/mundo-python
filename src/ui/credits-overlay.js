import { CREDITS_ENTRIES, PSF_DISCLAIMER } from '../logic/credits-catalog.js';

export class CreditsOverlay {
  constructor({ onClose } = {}) {
    const existing = document.getElementById('credits-overlay');
    if (existing) {
      existing.remove();
    }

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'credits-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog';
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

    actions.appendChild(this.closeBtn);
    this.dialog.append(titleEl, list, disclaimer, actions);
    this.backdrop.appendChild(this.dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
  }

  show() {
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
