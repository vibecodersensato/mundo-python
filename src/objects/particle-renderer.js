import {
  createParticlePool,
  emitParticles,
  MAX_PARTICLES,
  stepParticles
} from '../logic/particles.js';
import { FIXED_STEP_S } from '../logic/physics.js';

export class ParticleRenderer {
  constructor(scene, maxCount = MAX_PARTICLES) {
    this.scene = scene;
    this.pool = createParticlePool(maxCount);
    this.sprites = this.pool.slots.map(() => {
      const sprite = scene.add
        .image(0, 0, 'particle-pixel')
        .setDepth(35)
        .setVisible(false);
      return sprite;
    });

    this.flashOverlay = scene.add
      .rectangle(160, 90, 320, 180, 0xffffff, 0)
      .setScrollFactor(0)
      .setDepth(45);
    this.flashTimer = 0;
  }

  emit(actionType, origin, { visualComfort = false } = {}) {
    const feedback = emitParticles(this.pool, actionType, origin, { visualComfort });

    if (!visualComfort) {
      if (feedback.shakeIntensity > 0 && this.scene.cameras?.main) {
        this.scene.cameras.main.shake(90, feedback.shakeIntensity, false);
      }
      if (feedback.flashAlpha > 0 && this.flashTimer <= 0) {
        this.flashOverlay.setAlpha(feedback.flashAlpha);
        this.flashTimer = 0.14;
      }
    }

    return feedback;
  }

  clearAll() {
    for (let i = 0; i < this.pool.slots.length; i += 1) {
      this.pool.slots[i].active = false;
      this.sprites[i].setVisible(false);
    }
    this.flashTimer = 0;
    this.flashOverlay.setAlpha(0);
  }

  step(dt = FIXED_STEP_S) {
    stepParticles(this.pool, dt);

    for (let i = 0; i < this.pool.slots.length; i += 1) {
      const slot = this.pool.slots[i];
      const sprite = this.sprites[i];
      if (!slot.active) {
        if (sprite.visible) {
          sprite.setVisible(false);
        }
        continue;
      }
      sprite.setVisible(true);
      sprite.setPosition(slot.x, slot.y);
      sprite.setTint(slot.color);
      sprite.setAlpha(Math.max(0.15, slot.lifeS / slot.maxLifeS));
    }

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer <= 0) {
        this.flashOverlay.setAlpha(0);
      }
    }
  }

  destroy() {
    for (const sprite of this.sprites) {
      sprite.destroy();
    }
    if (this.flashOverlay) {
      this.flashOverlay.destroy();
    }
  }
}
