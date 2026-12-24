export class StageSummaryOverlay {
  constructor({ onPlayAgain } = {}) {
    const existing = document.getElementById('stage-summary-overlay');
    if (existing) {
      existing.remove();
    }

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'stage-summary-overlay';
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.hidden = true;

    this.dialog = document.createElement('section');
    this.dialog.className = 'modal-dialog';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.setAttribute('aria-modal', 'true');
    this.dialog.setAttribute('aria-labelledby', 'stage-summary-title');

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'stage-summary-title';
    this.titleEl.className = 'modal-dialog__title';
    this.titleEl.textContent = 'Fase concluída!';

    this.listEl = document.createElement('dl');
    this.listEl.className = 'summary-scores';
    this.listEl.style.display = 'grid';
    this.listEl.style.gridTemplateColumns = '1fr auto';
    this.listEl.style.gap = '6px 16px';
    this.listEl.style.margin = '12px 0';
    this.listEl.style.fontFamily = 'var(--font-body)';
    this.listEl.style.fontSize = 'var(--text-body-md)';

    const actions = document.createElement('div');
    actions.className = 'modal-dialog__actions';

    this.playAgainBtn = document.createElement('button');
    this.playAgainBtn.type = 'button';
    this.playAgainBtn.className = 'button-primary';
    this.playAgainBtn.textContent = 'Jogar novamente';
    this.playAgainBtn.addEventListener('click', () => {
      if (typeof onPlayAgain === 'function') {
        onPlayAgain();
      }
    });

    actions.appendChild(this.playAgainBtn);
    this.dialog.append(this.titleEl, this.listEl, actions);
    this.backdrop.appendChild(this.dialog);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.backdrop);
  }

  addRow(label, value, highlight = false) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.style.margin = '0';
    dd.style.fontFamily = 'var(--font-arcade)';
    dd.style.fontSize = 'var(--text-label-arcade)';
    dd.textContent = value;
    if (highlight) {
      dt.style.fontWeight = '700';
      dt.style.color = 'var(--color-primary)';
      dd.style.color = 'var(--color-primary)';
    }
    this.listEl.append(dt, dd);
  }

  show(score, { pendrivesSaved = 0, bestScore = null, isNewBest = false } = {}) {
    this.listEl.innerHTML = '';
    this.addRow('Linhas de código', `${score.codeLinesPoints}`);
    this.addRow('Blocos quebrados', `${score.blocksPoints}`);
    this.addRow('Inimigos', `${score.enemiesPoints}`);
    this.addRow(`Pendrives (${pendrivesSaved}/3)`, `${score.pendrivesPoints}`);
    this.addRow('Chefe', `${score.bossPoints}`);
    this.addRow(`Bônus de tempo (${score.remainingSeconds}s)`, `${score.timeBonusPoints}`);
    this.addRow('TOTAL', `${score.total} PTS`, true);
    if (bestScore !== null) {
      this.addRow(isNewBest ? 'NOVO RECORDE!' : 'Melhor pontuação', `${bestScore} PTS`, isNewBest);
    }
    this.backdrop.hidden = false;
    this.playAgainBtn.focus();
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
