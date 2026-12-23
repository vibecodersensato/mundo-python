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

    // Indicador visual discreto de crachá ativo (segundo sinal além do HUD)
    this.badgeMarker = scene.add
      .sprite(x, y - 28, 'item-cracha', 0)
      .setScale(0.45)
      .setDepth(22)
      .setVisible(false);

    this.state = createMovementState();
    this.facingRight = true;
    this.wasOnGround = false;
    this.sprite.play('professor-idle');
  }

  get body() {
    return this.sprite.body;
  }

  get headCenterX() {
    return this.body.x + this.body.width / 2;
  }

  get movementState() {
    return this.state;
  }

  setMovementState(nextState) {
    this.state = nextState;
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

  applyBounce(bounceVelocity) {
    this.body.setVelocityY(-bounceVelocity);
    this.state = {
      ...this.state,
      hasJumpedSinceGround: true,
      jumpCutApplied: true,
      coyoteTimer: 0
    };
  }

  setInvincibilityVisual({ isInvincible, isVisible }) {
    if (!isInvincible) {
      this.sprite.setAlpha(1);
      return;
    }
    this.sprite.setAlpha(isVisible ? 0.95 : 0.3);
  }

  setBadgeVisual(hasBadge) {
    this.badgeMarker.setVisible(Boolean(hasBadge));
    if (hasBadge) {
      this.badgeMarker.setPosition(
        this.sprite.x + (this.facingRight ? -9 : 9),
        this.sprite.y - 26
      );
    }
  }

  respawn(x, y) {
    this.sprite.setPosition(x, y);
    this.body.setVelocity(0, 0);
    this.sprite.setAlpha(1);
    this.wasOnGround = false;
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
    const landedThisStep = onGround && !this.wasOnGround;
    this.wasOnGround = onGround;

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

    return {
      onGround,
      landedThisStep,
      isRunningOnGround: onGround && moveDir !== 0 && input.run
    };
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

  destroy() {
    if (this.badgeMarker) {
      this.badgeMarker.destroy();
    }
  }
}
