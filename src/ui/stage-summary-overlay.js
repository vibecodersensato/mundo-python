export class StageSummaryOverlay {
  constructor({ onPlayAgain, onOpenMap } = {}) {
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

    this.tipBox = document.createElement('div');
    this.tipBox.className = 'modal-dialog__section';
    this.tipBox.hidden = true;

    this.tipTitle = document.createElement('strong');
    this.tipTitle.style.display = 'block';
    this.tipTitle.style.color = 'var(--color-primary)';
    this.tipTitle.style.marginBottom = '4px';

    this.tipCode = document.createElement('code');
    this.tipCode.style.display = 'block';
    this.tipCode.style.padding = '6px 8px';
    this.tipCode.style.marginBottom = '6px';
    this.tipCode.style.borderRadius = '4px';
    this.tipCode.style.backgroundColor = 'var(--color-surface)';
    this.tipCode.style.color = 'var(--color-mundo-1)';

    this.tipText = document.createElement('p');
    this.tipText.style.margin = '0';
    this.tipText.style.fontSize = 'var(--text-body-md)';
    this.tipText.style.color = 'var(--color-on-surface-variant)';

    this.tipBox.append(this.tipTitle, this.tipCode, this.tipText);

    const actions = document.createElement('div');
    actions.className = 'modal-dialog__actions';

    this.playAgainBtn = document.createElement('button');
    this.playAgainBtn.type = 'button';
    this.playAgainBtn.className = 'button-primary';
    this.playAgainBtn.textContent = 'Pular dica / Jogar novamente';
    this.playAgainBtn.addEventListener('click', () => {
      if (typeof onPlayAgain === 'function') {
        onPlayAgain();
      }
    });

    this.mapBtn = document.createElement('button');
    this.mapBtn.type = 'button';
    this.mapBtn.className = 'button-secondary';
    this.mapBtn.textContent = 'Mapa';
    this.mapBtn.addEventListener('click', () => {
      if (typeof onOpenMap === 'function') {
        onOpenMap();
      }
    });

    actions.append(this.playAgainBtn, this.mapBtn);
    this.dialog.append(this.titleEl, this.listEl, this.tipBox, actions);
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

  show(score, { pendrivesSaved = 0, bestScore = null, isNewBest = false, tip = null } = {}) {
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

    if (tip) {
      this.tipTitle.textContent = `Dica de Python: ${tip.title}`;
      this.tipCode.textContent = tip.snippet;
      this.tipText.textContent = tip.explanation;
      this.tipBox.hidden = false;
    } else {
      this.tipBox.hidden = true;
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
