import { MAX_HP } from './combat.js';
import { sanitizePlayerState } from './player-state.js';
import { INITIAL_LIVES } from './stage-flow.js';
import { getTrailNodeIndexForStage } from './world-map-trail.js';

export const GAME_OVER_OPTIONS = Object.freeze(['continue', 'restart']);

export function stepGameOverSelection(currentIndex, delta) {
  const count = GAME_OVER_OPTIONS.length;
  const safeCurrent = Number.isInteger(currentIndex)
    ? ((currentIndex % count) + count) % count
    : 0;
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  if (step === 0) {
    return safeCurrent;
  }
  return (((safeCurrent + step) % count) + count) % count;
}

export function buildContinuePlayerState(currentState) {
  const base = sanitizePlayerState(currentState);
  return {
    ...base,
    lives: INITIAL_LIVES,
    hp: MAX_HP,
    maxHp: MAX_HP,
    hasBadge: false,
    keyboardAmmo: 0
  };
}

export function resolveGameOverContinueNode(stageId) {
  const node = getTrailNodeIndexForStage(stageId);
  return node > 0 ? node : 1;
}

export function computeGhostOrbitState(
  elapsedSec,
  centerX,
  centerY,
  { comfortMode = false } = {}
) {
  const safeTime = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const angularSpeed = comfortMode ? 0.75 : 1.55;
  const angle = safeTime * angularSpeed;
  const radiusX = comfortMode ? 32 : 38;
  const radiusY = comfortMode ? 8 : 10;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const bobY = comfortMode ? 0 : Math.sin(angle * 2) * 2.5;

  const x = centerX + cosA * radiusX;
  const y = centerY + sinA * radiusY - 10 + bobY;
  const inFront = sinA >= 0;
  const depthFactor = (sinA + 1) / 2; // 0 atrás .. 1 na frente
  const scale = 0.78 + depthFactor * 0.24;
  const alpha = 0.58 + depthFactor * 0.36;
  const flipX = sinA > 0;

  return {
    x,
    y,
    inFront,
    scale,
    alpha,
    flipX
  };
}
