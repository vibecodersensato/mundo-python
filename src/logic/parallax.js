export const PARALLAX_LAYERS = Object.freeze([
  { key: 'bg-ceu', factor: 0.04, driftSpeed: 0, depth: -50 },
  { key: 'bg-nuvens', factor: 0.14, driftSpeed: 4, depth: -40 },
  { key: 'bg-montanha', factor: 0.26, driftSpeed: 0, depth: -30 },
  { key: 'bg-floresta', factor: 0.48, driftSpeed: 0, depth: -20 },
  { key: 'bg-arvores', factor: 0.72, driftSpeed: 0, depth: -10 }
]);

const GROUNDED_SCENERY_OFFSETS = Object.freeze({
  arbusto: 4,
  'arvore-grande': 5,
  cogumelos: 4,
  'pedra-grande': 5,
  'pedra-media': 4,
  'pedra-pequena': 4,
  'placa-seta': 4,
  samambaia: 4,
  'toco-arvore': 5,
  'tronco-caido': 5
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
