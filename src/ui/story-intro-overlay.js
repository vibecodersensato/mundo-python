export class StoryIntroOverlay {
  constructor({ onStart } = {}) {
    const existing = document.getElementById('story-intro-overlay');
    if (existing) {
      existing.remove();
    }

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'story-intro-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.setAttribute('aria-modal', 'true');
    this.dialog.setAttribute('aria-labelledby', 'story-intro-title');

    const title = document.createElement('h2');
    title.id = 'story-intro-title';
    title.className = 'modal-dialog__title';
    title.textContent = 'Mundo 1 — Fundamentos';

    const message = document.createElement('p');
    message.className = 'modal-dialog__message';
    message.textContent =
      'Na véspera da gravação, bugs invadiram o estúdio e espalharam as 4 partes da aula! Atravesse as 4 fases, colete os pendrives e derrote o Erro de Sintaxe para recuperar a 1ª parte da aula.';

    const actions = document.createElement('div');
    actions.className = 'modal-dialog__actions';

    this.startBtn = document.createElement('button');
    this.startBtn.type = 'button';
    this.startBtn.className = 'button-primary';
    this.startBtn.textContent = 'Começar';
    this.startBtn.addEventListener('click', () => {
      this.hide();
      if (typeof onStart === 'function') {
        onStart();
      }
    });

    actions.appendChild(this.startBtn);
    this.dialog.append(title, message, actions);
    this.backdrop.appendChild(this.dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
  }

  show() {
    this.backdrop.hidden = false;
    this.startBtn.focus();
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
