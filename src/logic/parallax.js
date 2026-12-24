export const PARALLAX_LAYERS = Object.freeze([
  { key: 'bg-ceu', factor: 0.04, driftSpeed: 0, depth: -50 },
  { key: 'bg-nuvens', factor: 0.14, driftSpeed: 4, depth: -40 },
  { key: 'bg-montanha', factor: 0.26, driftSpeed: 0, depth: -30 },
  { key: 'bg-floresta', factor: 0.48, driftSpeed: 0, depth: -20 },
  { key: 'bg-arvores', factor: 0.72, driftSpeed: 0, depth: -10 }
]);

const GROUNDED_SCENERY_OFFSETS = Object.freeze({
  arbusto: 10,
  'arvore-grande': 12,
  cogumelos: 10,
  'pedra-grande': 12,
  'pedra-media': 10,
  'pedra-pequena': 9,
  'placa-seta': 10,
  samambaia: 10,
  'toco-arvore': 12,
  'tronco-caido': 12
});

export function computeParallaxOffset({
  scrollX = 0,
  elapsedS = 0,
  factor = 0,
  driftSpeed = 0
} = {}) {
  return scrollX * factor + elapsedS * driftSpeed;
}

export function getSceneryGroundOffset(spriteKey) {
  if (!spriteKey || typeof spriteKey !== 'string') {
    return 0;
  }
  return GROUNDED_SCENERY_OFFSETS[spriteKey] || 0;
}

export function getBadgeIndicatorPositions({
  x = 0,
  y = 0,
  facingRight = true,
  bobOffset = 0
} = {}) {
  return {
    badge: {
      x: x + (facingRight ? 2 : -2),
      y: y - 11
    },
    heart: {
      x,
      y: y - 34 + bobOffset
    }
  };
}
