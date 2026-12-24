import { describe, expect, it } from 'vitest';
import {
  COFFEE_DURATION_S,
  COFFEE_SPEED,
  COYOTE_TIME_S,
  FIXED_STEP_S,
  JUMP_BUFFER_S,
  JUMP_VELOCITY,
  PLAYER_HITBOX,
  RUN_SPEED,
  WALK_SPEED,
  activateCoffee,
  createMovementState,
  getHorizontalSpeed,
  isCoffeeActive,
  simulateJumpArc,
  stepCoffeeTimer,
  stepJumpState,
  toggleManualCoffee
} from '../src/logic/physics.js';

describe('physics — movimentação, pulo variável e perdão de atraso', () => {
  it('velocidades andar, correr e café', () => {
    expect(getHorizontalSpeed({ isRunning: false, hasCoffee: false })).toBe(WALK_SPEED);
    expect(getHorizontalSpeed({ isRunning: false, hasCoffee: true })).toBe(WALK_SPEED);
    expect(getHorizontalSpeed({ isRunning: true, hasCoffee: false })).toBe(RUN_SPEED);
    expect(getHorizontalSpeed({ isRunning: true, hasCoffee: true })).toBe(COFFEE_SPEED);
  });

  it('pulo variável (~2 casas toque rápido, ~4 casas segurando) e alcances de referência', () => {
    const fullWalk = simulateJumpArc({ horizontalSpeed: WALK_SPEED, holdFrames: 60 });
    const fullRun = simulateJumpArc({ horizontalSpeed: RUN_SPEED, holdFrames: 60 });
    const fullCoffee = simulateJumpArc({ horizontalSpeed: COFFEE_SPEED, holdFrames: 60 });
    const shortHop = simulateJumpArc({ horizontalSpeed: WALK_SPEED, holdFrames: 4 });

    expect(fullWalk.maxHeightTiles).toBeGreaterThanOrEqual(4.0);
    expect(fullWalk.maxHeightTiles).toBeLessThanOrEqual(4.5);

    expect(shortHop.maxHeightTiles).toBeGreaterThanOrEqual(1.6);
    expect(shortHop.maxHeightTiles).toBeLessThanOrEqual(2.5);

    expect(fullWalk.distanceTiles).toBeGreaterThanOrEqual(4.3);
    expect(fullRun.distanceTiles).toBeGreaterThanOrEqual(7.2);
    expect(fullCoffee.distanceTiles).toBeGreaterThanOrEqual(9.1);
  });

  it('perdão de beirada (coyote) e perdão de aterrissagem (buffer) até 0,1 s', () => {
    // Perdão de beirada: sai do chão e aperta pulo após 0,08 s (<= 0,1 s)
    let state = createMovementState();
    state = stepJumpState(state, { onGround: true, velocityY: 0 }, FIXED_STEP_S).state;

    const coyoteFrames = Math.floor((COYOTE_TIME_S - 0.02) / FIXED_STEP_S);
    for (let i = 0; i < coyoteFrames; i += 1) {
      state = stepJumpState(state, { onGround: false, velocityY: 20 }, FIXED_STEP_S).state;
    }

    const coyoteJump = stepJumpState(
      state,
      { onGround: false, velocityY: 40, jumpJustPressed: true, jumpHeld: true },
      FIXED_STEP_S
    );
    expect(coyoteJump.jumped).toBe(true);
    expect(coyoteJump.velocityY).toBe(-JUMP_VELOCITY);

    // Perdão de aterrissagem: aperta pulo 0,08 s antes de tocar o chão
    let bufState = createMovementState();
    bufState.hasJumpedSinceGround = true;
    bufState = stepJumpState(
      bufState,
      { onGround: false, velocityY: 120, jumpJustPressed: true, jumpHeld: true },
      FIXED_STEP_S
    ).state;

    const bufferFrames = Math.floor((JUMP_BUFFER_S - 0.02) / FIXED_STEP_S);
    for (let i = 0; i < bufferFrames; i += 1) {
      bufState = stepJumpState(
        bufState,
        { onGround: false, velocityY: 160, jumpHeld: true },
        FIXED_STEP_S
      ).state;
    }

    const landJump = stepJumpState(
      bufState,
      { onGround: true, velocityY: 0, jumpHeld: true },
      FIXED_STEP_S
    );
    expect(landJump.jumped).toBe(true);
    expect(landJump.velocityY).toBe(-JUMP_VELOCITY);
  });

  it('bloqueia segundo pulo após mais de 0,1 s no ar', () => {
    let state = createMovementState();
    state = stepJumpState(state, { onGround: true, velocityY: 0 }, FIXED_STEP_S).state;

    // Passa mais de 0,1 s fora da beirada
    const expiredFrames = Math.ceil((COYOTE_TIME_S + 0.02) / FIXED_STEP_S);
    for (let i = 0; i < expiredFrames; i += 1) {
      state = stepJumpState(state, { onGround: false, velocityY: 60 }, FIXED_STEP_S).state;
    }

    const lateJump = stepJumpState(
      state,
      { onGround: false, velocityY: 100, jumpJustPressed: true, jumpHeld: true },
      FIXED_STEP_S
    );
    expect(lateJump.jumped).toBe(false);

    // Também bloqueia pulo duplo depois de já ter pulado
    let airState = createMovementState();
    const first = stepJumpState(
      airState,
      { onGround: true, velocityY: 0, jumpJustPressed: true, jumpHeld: true },
      FIXED_STEP_S
    );
    expect(first.jumped).toBe(true);

    const second = stepJumpState(
      first.state,
      { onGround: false, velocityY: -200, jumpJustPressed: true, jumpHeld: true },
      FIXED_STEP_S
    );
    expect(second.jumped).toBe(false);
  });

  it('controla o efeito de café por 10 segundos e alternador manual de teste', () => {
    let state = createMovementState();
    expect(isCoffeeActive(state)).toBe(false);

    state = activateCoffee(state);
    expect(isCoffeeActive(state)).toBe(true);
    expect(state.coffeeTimer).toBe(COFFEE_DURATION_S);

    state = stepCoffeeTimer(state, 9.5);
    expect(isCoffeeActive(state)).toBe(true);

    state = stepCoffeeTimer(state, 1.0);
    expect(isCoffeeActive(state)).toBe(false);

    state = toggleManualCoffee(state);
    expect(isCoffeeActive(state)).toBe(true);

    state = toggleManualCoffee(state);
    expect(isCoffeeActive(state)).toBe(false);
  });

  it('hitbox do professor cobre corpo e cabeça para impedir atravessar blocos baixos', () => {
    expect(PLAYER_HITBOX.width).toBe(12);
    // Vãos de 16 px abaixo de blocos baixos não podem deixar a cabeça atravessar
    expect(PLAYER_HITBOX.height).toBeGreaterThan(16);
    // Vãos de 32 px (2 casas) continuam permitindo passar andando por baixo
    expect(PLAYER_HITBOX.height).toBeLessThan(32);
  });
});
