export const TILE_SIZE = 16;
export const FIXED_STEP_HZ = 60;
export const FIXED_STEP_S = 1 / FIXED_STEP_HZ;

export const WALK_SPEED = 90;
export const RUN_SPEED = 150;
export const COFFEE_SPEED = 190;
export const COFFEE_DURATION_S = 10;

export const GRAVITY = 850;
export const JUMP_VELOCITY = 340;
export const MAX_FALL_SPEED = 360;
export const JUMP_CUT_MULTIPLIER = 0.45;

export const COYOTE_TIME_S = 0.1;
export const JUMP_BUFFER_S = 0.1;

export const PLAYER_HITBOX = Object.freeze({
  width: 12,
  height: 26
});

// O topo dos tiles de chão tem ~3px de transparência/pontas de grama antes da faixa sólida
export const CHARACTER_GROUND_SINK_PX = 3;

export function createMovementState() {
  return {
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    hasJumpedSinceGround: false,
    jumpCutApplied: false,
    coffeeTimer: 0,
    coffeeManualToggle: false
  };
}

export function isCoffeeActive(state) {
  return Boolean(state.coffeeManualToggle || state.coffeeTimer > 0);
}

export function activateCoffee(state, durationS = COFFEE_DURATION_S) {
  return {
    ...state,
    coffeeTimer: Math.max(state.coffeeTimer, durationS)
  };
}

export function toggleManualCoffee(state) {
  return {
    ...state,
    coffeeManualToggle: !state.coffeeManualToggle
  };
}

export function stepCoffeeTimer(state, dt = FIXED_STEP_S) {
  if (state.coffeeTimer <= 0) {
    return state;
  }
  return {
    ...state,
    coffeeTimer: Math.max(0, state.coffeeTimer - dt)
  };
}

export function getHorizontalSpeed({ isRunning = false, hasCoffee = false } = {}) {
  if (!isRunning) {
    return WALK_SPEED;
  }
  return hasCoffee ? COFFEE_SPEED : RUN_SPEED;
}

export function clampFallSpeed(velocityY) {
  return Math.min(velocityY, MAX_FALL_SPEED);
}

export function stepJumpState(
  state,
  { onGround = false, velocityY = 0, jumpJustPressed = false, jumpHeld = false } = {},
  dt = FIXED_STEP_S
) {
  let coyoteTimer = onGround
    ? COYOTE_TIME_S
    : Math.max(0, state.coyoteTimer - dt);
  let hasJumpedSinceGround = onGround ? false : state.hasJumpedSinceGround;
  let jumpCutApplied = onGround ? false : state.jumpCutApplied;

  let jumpBufferTimer = jumpJustPressed
    ? JUMP_BUFFER_S
    : Math.max(0, state.jumpBufferTimer - dt);

  let nextVelocityY = velocityY;
  let jumped = false;

  const canJump =
    !hasJumpedSinceGround &&
    jumpBufferTimer > 0 &&
    (onGround || coyoteTimer > 0);

  if (canJump) {
    nextVelocityY = -JUMP_VELOCITY;
    jumped = true;
    hasJumpedSinceGround = true;
    jumpCutApplied = false;
    coyoteTimer = 0;
    jumpBufferTimer = 0;
  } else if (!jumpHeld && !jumpCutApplied && nextVelocityY < 0) {
    nextVelocityY = nextVelocityY * JUMP_CUT_MULTIPLIER;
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
    velocityY: nextVelocityY,
    jumped
  };
}

export function simulateJumpArc({
  horizontalSpeed = WALK_SPEED,
  holdFrames = 60,
  dt = FIXED_STEP_S
} = {}) {
  let state = createMovementState();
  let x = 0;
  let y = 0;
  let velocityY = 0;
  let maxHeightPx = 0;
  let frame = 0;

  while (frame < 300) {
    const onGround = frame === 0;
    const jumpJustPressed = frame === 0;
    const jumpHeld = frame < holdFrames;

    const step = stepJumpState(
      state,
      { onGround, velocityY, jumpJustPressed, jumpHeld },
      dt
    );
    state = step.state;
    velocityY = step.velocityY;

    velocityY = clampFallSpeed(velocityY + GRAVITY * dt);
    x += horizontalSpeed * dt;
    y += velocityY * dt;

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
    distancePx: x,
    distanceTiles: x / TILE_SIZE,
    airtimeS: frame * dt
  };
}
