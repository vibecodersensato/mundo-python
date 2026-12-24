export class HealthHud {
  constructor() {
    const existing = document.getElementById('health-hud');
    if (existing) {
      existing.remove();
    }

    this.el = document.createElement('div');
    this.el.id = 'health-hud';
    this.el.className = 'health-hud';
    this.el.setAttribute('aria-label', 'Vida e progresso');

    const portraitWrap = document.createElement('div');
    portraitWrap.className = 'health-hud__portrait';

    const portraitImg = document.createElement('img');
    portraitImg.src = 'assets/logo.png';
    portraitImg.alt = 'Professor Guanabara';
    portraitImg.className = 'health-hud__portrait-img';

    this.livesBadge = document.createElement('span');
    this.livesBadge.className = 'health-hud__lives';
    this.livesBadge.textContent = '×4';

    portraitWrap.append(portraitImg, this.livesBadge);

    const bars = document.createElement('div');
    bars.className = 'health-hud__bars';

    this.hpTrack = document.createElement('div');
    this.hpTrack.className = 'health-hud__hp-track';
    this.hpTrack.setAttribute('role', 'progressbar');
    this.hpTrack.setAttribute('aria-label', 'Barra de vida');
    this.hpTrack.setAttribute('aria-valuemin', '0');
    this.hpTrack.setAttribute('aria-valuemax', '100');

    this.hpFill = document.createElement('div');
    this.hpFill.className = 'health-hud__hp-fill';
    this.hpTrack.appendChild(this.hpFill);

    this.codeTrack = document.createElement('div');
    this.codeTrack.className = 'health-hud__code-track';
    this.codeTrack.setAttribute('role', 'progressbar');
    this.codeTrack.setAttribute('aria-label', 'Progresso de linhas de código');
    this.codeTrack.setAttribute('aria-valuemin', '0');
    this.codeTrack.setAttribute('aria-valuemax', '100');

    this.codeFill = document.createElement('div');
    this.codeFill.className = 'health-hud__code-fill';
    this.codeTrack.appendChild(this.codeFill);

    bars.append(this.hpTrack, this.codeTrack);
    this.el.append(portraitWrap, bars);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.el);

    this.update({ hp: 100, maxHp: 100, lives: 4, codeLines: 0 });
  }

  update({ hp = 100, maxHp = 100, lives = 4, codeLines = 0 } = {}) {
    const safeMax = maxHp > 0 ? maxHp : 100;
    const hpPct = Math.max(0, Math.min(100, Math.round((hp / safeMax) * 100)));
    const codePct = Math.max(0, Math.min(100, Math.round(codeLines)));

    this.hpFill.style.width = `${hpPct}%`;
    this.hpTrack.setAttribute('aria-valuenow', String(Math.round(hp)));
    this.codeFill.style.width = `${codePct}%`;
    this.codeTrack.setAttribute('aria-valuenow', String(Math.round(codeLines)));
    this.livesBadge.textContent = `×${lives}`;
  }

  destroy() {
    if (this.el) {
      this.el.remove();
    }
  }
}
