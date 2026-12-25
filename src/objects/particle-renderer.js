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
    this.activeChunks = [];
  }

  ensureBlockShardTextures(textureKey) {
    if (!this.scene.textures?.exists(textureKey)) {
      return null;
    }
    const keys = [0, 1, 2, 3].map((idx) => `${textureKey}__shard_${idx}`);
    if (this.scene.textures.exists(keys[0])) {
      return keys;
    }
    const source = this.scene.textures.get(textureKey).getSourceImage();
    const w = source?.width || 16;
    const h = source?.height || 16;
    const hw = Math.max(4, Math.floor(w / 2));
    const hh = Math.max(4, Math.floor(h / 2));
    const coords = [
      [0, 0],
      [hw, 0],
      [0, hh],
      [hw, hh]
    ];
    for (let i = 0; i < 4; i += 1) {
      const canvas = document.createElement('canvas');
      canvas.width = hw;
      canvas.height = hh;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(source, coords[i][0], coords[i][1], hw, hh, 0, 0, hw, hh);
      }
      this.scene.textures.addCanvas(keys[i], canvas);
    }
    return keys;
  }

  emitBlockShatter(textureKey, origin, { visualComfort = false } = {}) {
    const feedback = this.emit('block-break', origin, { visualComfort });
    if (visualComfort) {
      return feedback;
    }

    const shardKeys = this.ensureBlockShardTextures(textureKey);
    if (!shardKeys) {
      return feedback;
    }

    // 4 pedaços reais do bloco lançados para cima pela batida de baixo para cima
    const configs = [
      { ox: -4, oy: -4, vx: -62, vy: -195, vrot: -9.5 },
      { ox: 4, oy: -4, vx: 62, vy: -195, vrot: 9.5 },
      { ox: -4, oy: 4, vx: -34, vy: -135, vrot: -6.5 },
      { ox: 4, oy: 4, vx: 34, vy: -135, vrot: 6.5 }
    ];

    for (let i = 0; i < 4; i += 1) {
      const cfg = configs[i];
      const sprite = this.scene.add
        .image(origin.x + cfg.ox, origin.y + cfg.oy, shardKeys[i])
        .setDepth(36);
      this.activeChunks.push({
        sprite,
        vx: cfg.vx,
        vy: cfg.vy,
        vrot: cfg.vrot,
        gravity: 520,
        lifeS: 0.72,
        maxLifeS: 0.72
      });
    }

    return feedback;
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
    for (const chunk of this.activeChunks) {
      chunk.sprite.destroy();
    }
    this.activeChunks = [];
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
      sprite.setRotation(slot.rot || 0);
      sprite.setScale(slot.scale || 1);
      sprite.setAlpha(Math.max(0.15, slot.lifeS / slot.maxLifeS));
    }

    for (let i = this.activeChunks.length - 1; i >= 0; i -= 1) {
      const chunk = this.activeChunks[i];
      chunk.lifeS -= dt;
      if (chunk.lifeS <= 0) {
        chunk.sprite.destroy();
        this.activeChunks.splice(i, 1);
        continue;
      }
      chunk.vy += chunk.gravity * dt;
      chunk.sprite.x += chunk.vx * dt;
      chunk.sprite.y += chunk.vy * dt;
      chunk.sprite.rotation += chunk.vrot * dt;
      chunk.sprite.setAlpha(Math.max(0.2, chunk.lifeS / chunk.maxLifeS));
    }

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer <= 0) {
        this.flashOverlay.setAlpha(0);
      }
    }
  }

  destroy() {
    for (const chunk of this.activeChunks) {
      chunk.sprite.destroy();
    }
    this.activeChunks = [];
    for (const sprite of this.sprites) {
      sprite.destroy();
    }
    if (this.flashOverlay) {
      this.flashOverlay.destroy();
    }
  }
}
