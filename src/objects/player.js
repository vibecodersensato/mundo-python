import {
  FIXED_STEP_S,
  MAX_FALL_SPEED,
  PLAYER_HITBOX,
  activateCoffee,
  clampFallSpeed,
  createMovementState,
  getHorizontalSpeed,
  isCoffeeActive,
  stepCoffeeTimer,
  stepJumpState,
  toggleManualCoffee
} from '../logic/physics.js';

export class Player {
  constructor(scene, x, y) {
    this.scene = scene;
    this.sprite = scene.physics.add.sprite(x, y, 'professor', 0);
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setDepth(20);

    // Quadro 24x32 com hitbox 12x16 ancorada nos pés
    this.sprite.body.setSize(PLAYER_HITBOX.width, PLAYER_HITBOX.height);
    this.sprite.body.setOffset(6, 16);
    this.sprite.body.setMaxVelocityY(MAX_FALL_SPEED);

    this.state = createMovementState();
    this.facingRight = true;
    this.sprite.play('professor-idle');
  }

  get body() {
    return this.sprite.body;
  }

  get headCenterX() {
    return this.body.x + this.body.width / 2;
  }

  get coffeeActive() {
    return isCoffeeActive(this.state);
  }

  get coffeeTimer() {
    return this.state.coffeeTimer;
  }

  grantCoffee() {
    this.state = activateCoffee(this.state);
  }

  respawn(x, y) {
    this.sprite.setPosition(x, y);
    this.body.setVelocity(0, 0);
    this.state = {
      ...this.state,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      hasJumpedSinceGround: false,
      jumpCutApplied: false
    };
  }

  step(input, dt = FIXED_STEP_S) {
    if (input.toggleCoffeeJustPressed) {
      this.state = toggleManualCoffee(this.state);
    }

    this.state = stepCoffeeTimer(this.state, dt);

    const onGround = Boolean(this.body.blocked.down || this.body.touching.down);
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasCoffee = isCoffeeActive(this.state);
    const speed = getHorizontalSpeed({
      isRunning: input.run,
      hasCoffee
    });

    this.body.setVelocityX(moveDir * speed);

    if (moveDir !== 0) {
      this.facingRight = moveDir > 0;
      this.sprite.setFlipX(!this.facingRight);
    }

    const jumpResult = stepJumpState(
      this.state,
      {
        onGround,
        velocityY: this.body.velocity.y,
        jumpJustPressed: input.jumpJustPressed,
        jumpHeld: input.jumpHeld
      },
      dt
    );

    this.state = jumpResult.state;
    this.body.setVelocityY(clampFallSpeed(jumpResult.velocityY));

    this.updateAnimation({ onGround, moveDir, isRunning: input.run });
  }

  updateAnimation({ onGround, moveDir, isRunning }) {
    if (!onGround) {
      const anim = this.body.velocity.y < 0 ? 'professor-jump' : 'professor-fall';
      if (this.sprite.anims.currentAnim?.key !== anim) {
        this.sprite.play(anim, true);
      }
      return;
    }

    if (moveDir === 0) {
      if (this.sprite.anims.currentAnim?.key !== 'professor-idle') {
        this.sprite.play('professor-idle', true);
      }
      return;
    }

    const anim = isRunning ? 'professor-run' : 'professor-walk';
    if (this.sprite.anims.currentAnim?.key !== anim) {
      this.sprite.play(anim, true);
    }
  }
}
