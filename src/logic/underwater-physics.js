import {
  COYOTE_TIME_S,
  FIXED_STEP_S,
  JUMP_BUFFER_S,
  TILE_SIZE
} from './physics.js';

export const UNDERWATER_PHYSICS = Object.freeze({
  walkSpeed: 54,
  runSpeed: 84,
  coffeeSpeed: 112,
  horizontalAccel: 220,
  horizontalDrag: 190,
  airControlFactor: 0.78,
  gravity: 260,
  jumpVelocity: 225,
  swimKickVelocity: 155,
  swimKickBoost: 95,
  maxSwimUpSpeed: 225,
  maxFallSpeed: 95,
  jumpCutMultiplier: 0.55,
  animTimeScale: 0.68
});

export function createUnderwaterState() {
  return {
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    hasJumpedSinceGround: false,
    jumpCutApplied: false,
    velocityX: 0
  };
}

export function getUnderwaterMaxSpeed({ isRunning = false, hasCoffee = false } = {}) {
  if (!isRunning) {
    return UNDERWATER_PHYSICS.walkSpeed;
  }
  return hasCoffee ? UNDERWATER_PHYSICS.coffeeSpeed : UNDERWATER_PHYSICS.runSpeed;
}

export function clampUnderwaterFallSpeed(velocityY) {
  return Math.min(velocityY, UNDERWATER_PHYSICS.maxFallSpeed);
}

export function stepUnderwaterHorizontal(
  currentVx,
  { moveDir = 0, isRunning = false, hasCoffee = false, onGround = true } = {},
  dt = FIXED_STEP_S
) {
  const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
  const controlFactor = onGround ? 1 : UNDERWATER_PHYSICS.airControlFactor;

  if (moveDir === 0) {
    const decel = UNDERWATER_PHYSICS.horizontalDrag * controlFactor * safeDt;
    if (Math.abs(currentVx) <= decel) {
      return 0;
    }
    return currentVx - Math.sign(currentVx) * decel;
  }

  const maxSpeed = getUnderwaterMaxSpeed({ isRunning, hasCoffee });
  const targetVx = moveDir * maxSpeed;
  const reversing = currentVx !== 0 && Math.sign(currentVx) !== Math.sign(targetVx);
  const accelRate =
    (reversing
      ? UNDERWATER_PHYSICS.horizontalAccel + UNDERWATER_PHYSICS.horizontalDrag * 0.65
      : UNDERWATER_PHYSICS.horizontalAccel) * controlFactor;

  const delta = accelRate * safeDt;
  if (currentVx < targetVx) {
    return Math.min(targetVx, currentVx + delta);
  }
  return Math.max(targetVx, currentVx - delta);
}

export function stepUnderwaterJump(
  state,
  { onGround = false, velocityY = 0, jumpJustPressed = false, jumpHeld = false } = {},
  dt = FIXED_STEP_S
) {
  const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));

  let coyoteTimer = onGround
    ? COYOTE_TIME_S
    : Math.max(0, state.coyoteTimer - safeDt);
  let hasJumpedSinceGround = onGround ? false : state.hasJumpedSinceGround;
  let jumpCutApplied = onGround ? false : state.jumpCutApplied;

  let jumpBufferTimer = jumpJustPressed
    ? JUMP_BUFFER_S
    : Math.max(0, state.jumpBufferTimer - safeDt);

  let nextVelocityY = velocityY;
  let jumped = false;
  let swam = false;

  const canGroundJump =
    !hasJumpedSinceGround &&
    jumpBufferTimer > 0 &&
    (onGround || coyoteTimer > 0);

  if (canGroundJump) {
    nextVelocityY = -UNDERWATER_PHYSICS.jumpVelocity;
    jumped = true;
    hasJumpedSinceGround = true;
    jumpCutApplied = false;
    coyoteTimer = 0;
    jumpBufferTimer = 0;
  } else if (jumpJustPressed && !onGround) {
    // Cada aperto no botão de pulo dentro d'água dá uma braçada para subir mais
    const boosted = Math.min(
      nextVelocityY - UNDERWATER_PHYSICS.swimKickBoost,
      -UNDERWATER_PHYSICS.swimKickVelocity
    );
    nextVelocityY = Math.max(-UNDERWATER_PHYSICS.maxSwimUpSpeed, boosted);
    jumped = true;
    swam = true;
    hasJumpedSinceGround = true;
    jumpCutApplied = false;
    jumpBufferTimer = 0;
  } else if (!jumpHeld && !jumpCutApplied && nextVelocityY < 0) {
    nextVelocityY = nextVelocityY * UNDERWATER_PHYSICS.jumpCutMultiplier;
    jumpCutApplied = true;
  }

  return {
    state: {
      ...state,
      coyoteTimer,
      jumpBufferTimer,
      hasJumpedSinceGround,
      jumpCutApplied
    },
    velocityY: clampUnderwaterFallSpeed(nextVelocityY),
    jumped,
    swam
  };
}

export function simulateUnderwaterJumpArc({
  isRunning = false,
  holdFrames = 90,
  extraSwimFrames = [],
  dt = FIXED_STEP_S
} = {}) {
  let state = createUnderwaterState();
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let maxHeightPx = 0;
  let maxFallObserved = 0;
  let frame = 0;
  const extraPressSet = new Set(extraSwimFrames);

  while (frame < 500) {
    const onGround = frame === 0;
    const jumpJustPressed = frame === 0 || extraPressSet.has(frame);
    const jumpHeld = frame < holdFrames || extraPressSet.has(frame);

    vx = stepUnderwaterHorizontal(vx, { moveDir: 1, isRunning, onGround }, dt);
    const jumpStep = stepUnderwaterJump(
      state,
      { onGround, velocityY: vy, jumpJustPressed, jumpHeld },
      dt
    );
    state = jumpStep.state;
    vy = clampUnderwaterFallSpeed(jumpStep.velocityY + UNDERWATER_PHYSICS.gravity * dt);

    if (vy > maxFallObserved) {
      maxFallObserved = vy;
    }

    x += vx * dt;
    y += vy * dt;

    if (-y > maxHeightPx) {
      maxHeightPx = -y;
    }

    frame += 1;
    if (y >= 0 && frame > 1) {
      break;
    }
  }

  return {
    maxHeightPx,
    maxHeightTiles: maxHeightPx / TILE_SIZE,
    maxFallObserved,
    distancePx: x,
    airtimeS: frame * dt
  };
}
