import {
  countTotalPendrives,
  getStageProgress,
  isGoldenOutfitUnlocked,
  TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT
} from '../logic/save-storage.js';
import { isStageUnlocked, WORLDS } from '../logic/world-catalog.js';

export class WorldMapOverlay {
  constructor({ onSelectStage, onClose } = {}) {
    const existing = document.getElementById('world-map-overlay');
    if (existing) {
      existing.remove();
    }

    this.onSelectStage = onSelectStage;
    this.onClose = onClose;

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'world-map-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.setAttribute('aria-modal', 'true');
    this.dialog.setAttribute('aria-labelledby', 'world-map-title');

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'world-map-title';
    this.titleEl.className = 'modal-dialog__title';
    this.titleEl.textContent = 'Mapa dos mundos';

    this.summaryEl = document.createElement('p');
    this.summaryEl.className = 'modal-dialog__message';

    this.listEl = document.createElement('div');
    this.listEl.style.display = 'flex';
    this.listEl.style.flexDirection = 'column';
    this.listEl.style.gap = '10px';
    this.listEl.style.maxHeight = '48vh';
    this.listEl.style.overflowY = 'auto';

    const actions = document.createElement('div');
    actions.className = 'modal-dialog__actions';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'button-secondary';
    this.closeBtn.textContent = 'Voltar para a fase';
    this.closeBtn.addEventListener('click', () => {
      if (typeof this.onClose === 'function') {
        this.onClose();
      }
    });

    actions.appendChild(this.closeBtn);
    this.dialog.append(this.titleEl, this.summaryEl, this.listEl, actions);
    this.backdrop.appendChild(this.dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
  }

  show({ save } = {}) {
    const totalPendrives = countTotalPendrives(save);
    const golden = isGoldenOutfitUnlocked(save);
    this.summaryEl.textContent = golden
      ? `Pendrives: ${totalPendrives}/${TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT} · Roupa dourada desbloqueada!`
      : `Pendrives coletados: ${totalPendrives}/${TOTAL_PENDRIVES_FOR_GOLDEN_OUTFIT} (junte todos para liberar a roupa dourada).`;

    this.listEl.innerHTML = '';
    for (const world of WORLDS) {
      const card = document.createElement('div');
      card.style.padding = '10px';
      card.style.borderRadius = '6px';
      card.style.border = `2px solid var(${world.badgeVar})`;
      card.style.backgroundColor = 'var(--color-surface-container)';

      const heading = document.createElement('strong');
      heading.style.display = 'block';
      heading.style.marginBottom = '6px';
      heading.style.color = `var(${world.badgeVar})`;
      heading.textContent = world.available ? world.name : `${world.name} (Em breve)`;
      card.appendChild(heading);

      if (world.available && world.stages.length > 0) {
        for (const stage of world.stages) {
          const progress = getStageProgress(save, stage.id);
          const unlocked = isStageUnlocked(save, stage.id);

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'button-chip';
          btn.style.display = 'flex';
          btn.style.width = '100%';
          btn.style.justifyContent = 'space-between';
          btn.style.marginTop = '4px';
          btn.disabled = !unlocked;

          const statusText = !stage.available
            ? 'Em breve'
            : progress.completed
              ? `${progress.pendrives.length}/3 · ${progress.bestScore} PTS`
              : unlocked
                ? 'Disponível'
                : 'Bloqueada';

          const labelSpan = document.createElement('span');
          labelSpan.textContent = stage.label;
          const infoSpan = document.createElement('span');
          infoSpan.textContent = statusText;
          btn.append(labelSpan, infoSpan);

          if (unlocked) {
            btn.addEventListener('click', () => {
              if (typeof this.onSelectStage === 'function') {
                this.onSelectStage(stage.id);
              }
            });
          }

          card.appendChild(btn);
        }
      }

      this.listEl.appendChild(card);
    }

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
