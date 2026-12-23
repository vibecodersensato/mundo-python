export class NoticeBanner {
  constructor() {
    const existing = document.getElementById('notice-banner');
    if (existing) {
      existing.remove();
    }

    this.el = document.createElement('aside');
    this.el.id = 'notice-banner';
    this.el.className = 'notice-banner';
    this.el.setAttribute('role', 'status');
    this.el.setAttribute('aria-live', 'polite');
    this.el.hidden = true;

    this.textEl = document.createElement('span');
    this.textEl.className = 'notice-banner__text';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'notice-banner__close';
    this.closeBtn.textContent = 'Entendi';
    this.closeBtn.addEventListener('click', () => this.hide());

    this.el.append(this.textEl, this.closeBtn);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.el);
  }

  show(message) {
    if (!message) {
      this.hide();
      return;
    }
    this.textEl.textContent = `⚠ ${message}`;
    this.el.hidden = false;
  }

  hide() {
    this.el.hidden = true;
    this.textEl.textContent = '';
  }

  destroy() {
    if (this.el) {
      this.el.remove();
    }
  }
}
