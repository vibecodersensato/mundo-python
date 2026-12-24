export class TestHud {
  constructor({ onToggleComfort, onTogglePause, onOpenMap } = {}) {
    const existing = document.getElementById('test-hud');
    if (existing) {
      existing.remove();
    }

    this.el = document.createElement('header');
    this.el.id = 'test-hud';
    this.el.className = 'hud-bar';

    this.livesEl = document.createElement('span');
    this.livesEl.className = 'hud-bar__lives';

    this.linesEl = document.createElement('span');
    this.linesEl.className = 'hud-bar__accent';

    this.pendrivesEl = document.createElement('span');
    this.pendrivesEl.className = 'hud-bar__accent';

    this.pointsEl = document.createElement('span');
    this.pointsEl.className = 'hud-bar__accent';

    this.timerEl = document.createElement('span');
    this.timerEl.className = 'hud-bar__timer';

    this.comboEl = document.createElement('span');
    this.comboEl.className = 'hud-bar__combo';

    this.coffeeEl = document.createElement('span');
    this.coffeeEl.className = 'hud-bar__coffee';

    this.badgeEl = document.createElement('span');
    this.badgeEl.className = 'hud-bar__badge';

    this.keyboardEl = document.createElement('span');
    this.keyboardEl.className = 'hud-bar__keyboard';

    this.comfortBtn = document.createElement('button');
    this.comfortBtn.type = 'button';
    this.comfortBtn.className = 'hud-bar__comfort';
    this.comfortBtn.setAttribute('aria-pressed', 'false');
    this.comfortBtn.addEventListener('click', () => {
      if (typeof onToggleComfort === 'function') {
        onToggleComfort();
      }
      this.comfortBtn.blur();
    });

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 'hud-bar__pause';
    this.pauseBtn.textContent = 'Pausa (Esc)';
    this.pauseBtn.addEventListener('click', () => {
      if (typeof onTogglePause === 'function') {
        onTogglePause();
      }
      this.pauseBtn.blur();
    });

    this.mapBtn = document.createElement('button');
    this.mapBtn.type = 'button';
    this.mapBtn.className = 'hud-bar__pause';
    this.mapBtn.textContent = 'Mapa';
    this.mapBtn.addEventListener('click', () => {
      if (typeof onOpenMap === 'function') {
        onOpenMap();
      }
      this.mapBtn.blur();
    });

    this.hintEl = document.createElement('span');
    this.hintEl.className = 'hud-bar__hint';
    this.hintEl.textContent = 'AD/Setas · Shift correr · Espaço pular · X tecla · V conforto';

    this.el.append(
      this.livesEl,
      this.linesEl,
      this.pendrivesEl,
      this.pointsEl,
      this.timerEl,
      this.comboEl,
      this.coffeeEl,
      this.badgeEl,
      this.keyboardEl,
      this.comfortBtn,
      this.mapBtn,
      this.pauseBtn,
      this.hintEl
    );

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.el);

    this.lastSignature = '';
    this.update({
      lives: 4,
      codeLines: 0,
      pendrivesCount: 0,
      points: 0,
      remainingSeconds: 300,
      comboCount: 0,
      coffeeActive: false,
      coffeeTimer: 0,
      hasBadge: false,
      keyboardAmmo: 0,
      visualComfort: false
    });
  }

  update({
    lives = 4,
    codeLines = 0,
    pendrivesCount = 0,
    points = 0,
    remainingSeconds = 300,
    comboCount = 0,
    coffeeActive = false,
    coffeeTimer = 0,
    hasBadge = false,
    keyboardAmmo = 0,
    visualComfort = false
  } = {}) {
    const wholeSeconds = Math.max(0, Math.ceil(remainingSeconds));
    const wholeCoffee = coffeeTimer > 0 ? Math.ceil(coffeeTimer) : 0;
    const comfortOn = Boolean(visualComfort);
    const sig = `${lives}|${codeLines}|${pendrivesCount}|${points}|${wholeSeconds}|${comboCount}|${coffeeActive}|${wholeCoffee}|${hasBadge}|${keyboardAmmo}|${comfortOn}`;
    if (sig === this.lastSignature) {
      return;
    }
    this.lastSignature = sig;

    this.livesEl.textContent = `VIDAS ${lives}`;
    this.linesEl.textContent = `LINHAS ${String(codeLines).padStart(2, '0')}/10`;
    this.pendrivesEl.textContent = `PENDRIVES ${pendrivesCount}/3`;
    this.pointsEl.textContent = `PTS ${String(points).padStart(4, '0')}`;
    this.timerEl.textContent = `TEMPO ${wholeSeconds}s`;

    if (comboCount >= 2) {
      this.comboEl.textContent = `COMBO x${comboCount}`;
      this.comboEl.hidden = false;
    } else {
      this.comboEl.textContent = '';
      this.comboEl.hidden = true;
    }

    if (coffeeActive) {
      const suffix = wholeCoffee > 0 ? `${wholeCoffee}s` : 'ON';
      this.coffeeEl.textContent = `CAFÉ ${suffix}`;
      this.coffeeEl.hidden = false;
    } else {
      this.coffeeEl.textContent = '';
      this.coffeeEl.hidden = true;
    }

    if (hasBadge) {
      this.badgeEl.textContent = 'CRACHÁ';
      this.badgeEl.hidden = false;
    } else {
      this.badgeEl.textContent = '';
      this.badgeEl.hidden = true;
    }

    if (keyboardAmmo > 0) {
      this.keyboardEl.textContent = `TECLAS ${keyboardAmmo}/10`;
      this.keyboardEl.hidden = false;
    } else {
      this.keyboardEl.textContent = '';
      this.keyboardEl.hidden = true;
    }

    this.comfortBtn.setAttribute('aria-pressed', String(comfortOn));
    this.comfortBtn.textContent = comfortOn ? 'Conforto: ON (V)' : 'Conforto: OFF (V)';
  }

  destroy() {
    if (this.el) {
      this.el.remove();
    }
  }
}
