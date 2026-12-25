import { FIXED_STEP_S } from './physics.js';

export const MAX_PARTICLES = 150;

export const PARTICLE_PRESETS = Object.freeze({
  run: { count: 2, speedX: 28, speedY: -22, lifeS: 0.22, gravity: 90, color: 0xffe6a3, shakeIntensity: 0, flashAlpha: 0 },
  land: { count: 5, speedX: 46, speedY: -36, lifeS: 0.28, gravity: 140, color: 0xe6d3b3, shakeIntensity: 0, flashAlpha: 0 },
  'block-break': { count: 14, speedX: 95, speedY: -175, lifeS: 0.62, gravity: 460, color: 0xc97b4b, shakeIntensity: 0.004, flashAlpha: 0 },
  'enemy-defeat': { count: 10, speedX: 85, speedY: -95, lifeS: 0.4, gravity: 220, color: 0xf6b94e, shakeIntensity: 0.005, flashAlpha: 0.14 },
  'item-collect': { count: 8, speedX: 60, speedY: -70, lifeS: 0.36, gravity: 60, color: 0x5e8bff, shakeIntensity: 0, flashAlpha: 0.1 }
});

export function createParticlePool(maxCount = MAX_PARTICLES) {
  const limit = Math.max(1, Math.min(maxCount, MAX_PARTICLES));
  const slots = Array.from({ length: limit }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gravity: 0,
    lifeS: 0,
    maxLifeS: 0.1,
    color: 0xffffff,
    rot: 0,
    vrot: 0,
    scale: 1
  }));
  return {
    maxCount: limit,
    cursor: 0,
    slots
  };
}

export function emitParticles(
  pool,
  actionType,
  { x = 0, y = 0 } = {},
  { visualComfort = false } = {}
) {
  const preset = PARTICLE_PRESETS[actionType];
  if (!pool || !preset) {
    return { emitted: 0, shakeIntensity: 0, flashAlpha: 0 };
  }

  if (visualComfort) {
    return { emitted: 0, shakeIntensity: 0, flashAlpha: 0 };
  }

  const total = preset.count;
  const isUpwardImpact = actionType === 'block-break';
  for (let i = 0; i < total; i += 1) {
    const slot = pool.slots[pool.cursor];
    pool.cursor = (pool.cursor + 1) % pool.maxCount;
    const spread = total > 1 ? (i / (total - 1)) * 2 - 1 : 0;
    slot.active = true;
    slot.x = isUpwardImpact ? x + spread * 6 : x;
    slot.y = isUpwardImpact ? y + 4 - (i % 3) * 3 : y;
    slot.vx = spread * preset.speedX;
    if (isUpwardImpact) {
      // Impacto de baixo para cima: fragmentos centrais sobem mais alto e os laterais abrem em arco
      const centerBoost = 1 - Math.abs(spread) * 0.35;
      slot.vy = preset.speedY * centerBoost * (0.78 + (i % 3) * 0.14);
      slot.rot = spread * 0.4;
      slot.vrot = (spread === 0 ? 1 : Math.sign(spread)) * (6 + (i % 4) * 2.5);
      slot.scale = i % 3 === 0 ? 1.35 : 0.9;
    } else {
      slot.vy = preset.speedY * (0.7 + ((i % 3) * 0.15));
      slot.rot = 0;
      slot.vrot = 0;
      slot.scale = 1;
    }
    slot.gravity = preset.gravity;
    slot.lifeS = preset.lifeS * (isUpwardImpact ? 0.78 + (i % 3) * 0.14 : 1);
    slot.maxLifeS = slot.lifeS;
    slot.color = isUpwardImpact && i % 4 === 0 ? 0xf6d3a5 : preset.color;
  }

  return {
    emitted: total,
    shakeIntensity: preset.shakeIntensity,
    flashAlpha: preset.flashAlpha
  };
}

export function stepParticles(pool, dt = FIXED_STEP_S) {
  if (!pool) {
    return 0;
  }
  let activeCount = 0;
  for (let i = 0; i < pool.slots.length; i += 1) {
    const slot = pool.slots[i];
    if (!slot.active) {
      continue;
    }
    slot.lifeS -= dt;
    if (slot.lifeS <= 0) {
      slot.active = false;
      continue;
    }
    slot.vy += slot.gravity * dt;
    slot.x += slot.vx * dt;
    slot.y += slot.vy * dt;
    slot.rot += slot.vrot * dt;
    activeCount += 1;
  }
  return activeCount;
}

export function countActiveParticles(pool) {
  if (!pool) {
    return 0;
  }
  let count = 0;
  for (let i = 0; i < pool.slots.length; i += 1) {
    if (pool.slots[i].active) {
      count += 1;
    }
  }
  return count;
}
