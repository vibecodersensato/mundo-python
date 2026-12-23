export class TestHud {
  constructor() {
    const existing = document.getElementById('test-hud');
    if (existing) {
      existing.remove();
    }

    this.el = document.createElement('header');
    this.el.id = 'test-hud';
    this.el.className = 'hud-bar';
    this.el.setAttribute('aria-live', 'polite');

    this.pointsEl = document.createElement('span');
    this.pointsEl.className = 'hud-bar__accent';

    this.coffeeEl = document.createElement('span');
    this.coffeeEl.className = 'hud-bar__coffee';

    this.hintEl = document.createElement('span');
    this.hintEl.className = 'hud-bar__hint';
    this.hintEl.textContent = 'Setas/AD andar · Shift correr · Espaço pular · C café';

    this.el.append(this.pointsEl, this.coffeeEl, this.hintEl);

    const root = document.getElementById('app') || document.body;
    root.appendChild(this.el);

    this.update({ points: 0, coffeeActive: false, coffeeTimer: 0 });
  }

  update({ points, coffeeActive, coffeeTimer }) {
    this.pointsEl.textContent = `PTS ${String(points).padStart(4, '0')}`;

    if (coffeeActive) {
      const suffix = coffeeTimer > 0 ? `${Math.ceil(coffeeTimer)}s` : 'ON';
      this.coffeeEl.textContent = `CAFÉ ${suffix}`;
      this.coffeeEl.hidden = false;
    } else {
      this.coffeeEl.textContent = '';
      this.coffeeEl.hidden = true;
    }
  }

  destroy() {
    if (this.el) {
      this.el.remove();
    }
  }
}
