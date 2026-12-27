import { getSoundEngine } from '../audio/sound-engine.js';
import { getBadgeIndicatorPositions } from '../logic/parallax.js';
import {
  CHARACTER_GROUND_SINK_PX,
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
import {
  classifyEnemyImpact,
  createPlayerActionState,
  evaluateEdgeTeeter,
  PLAYER_ACTION_STATES,
  startPlayerAction,
  stepPlayerAction
} from '../logic/player-actions.js';

export class Player {
  constructor(scene, x, y) {
    this.scene = scene;
    this.sprite = scene.physics.add.sprite(x, y, 'professor', 0);
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setDepth(20);

    // Quadro 24x32 com hitbox 12x26 ancorada nos pés e leve ajuste vertical para apoiar na faixa sólida do chão
    this.sprite.body.setSize(PLAYER_HITBOX.width, PLAYER_HITBOX.height);
    this.sprite.body.setOffset(6, 32 - PLAYER_HITBOX.height - CHARACTER_GROUND_SINK_PX);
    this.sprite.body.setMaxVelocityY(MAX_FALL_SPEED);

    // Crachá pendurado no peito e pequeno coração acima da cabeça indicando proteção de 1 golpe
    this.badgeMarker = scene.add
      .sprite(x, y - 11, 'item-cracha', 0)
      .setScale(0.32)
      .setDepth(21)
      .setVisible(false);

    this.shieldHeart = scene.add
      .image(x, y - 34, 'shield-heart')
      .setDepth(22)
      .setVisible(false);

    this.heartElapsed = 0;

    this.state = createMovementState();
    this.actionState = createPlayerActionState();
    this.facingRight = true;
    this.wasOnGround = false;
    this.activeIdleAnim = null;
    this.isDying = false;
    this.playBaseAnim('professor-idle');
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

  playBaseAnim(key) {
    if (this.sprite.texture.key !== 'professor') {
      this.sprite.body.setOffset(6, 32 - PLAYER_HITBOX.height - CHARACTER_GROUND_SINK_PX);
    }
    if (this.sprite.anims.currentAnim?.key !== key) {
      this.sprite.play(key, true);
    }
  }

  playExtraAnim(key) {
    if (this.sprite.texture.key !== 'professor-acoes') {
      this.sprite.body.setOffset(10, 32 - PLAYER_HITBOX.height - CHARACTER_GROUND_SINK_PX);
    }
    if (this.sprite.anims.currentAnim?.key !== key) {
      this.sprite.play(key, true);
    }
  }

  playExtra2Anim(key) {
    if (this.sprite.texture.key !== 'professor-acoes-extra') {
      this.sprite.body.setOffset(10, 32 - PLAYER_HITBOX.height - CHARACTER_GROUND_SINK_PX);
    }
    if (this.sprite.anims.currentAnim?.key !== key) {
      this.sprite.play(key, true);
    }
  }

  playSwimAnim() {
    if (this.sprite.texture.key !== 'professor-nadando') {
      this.sprite.body.setOffset(10, 32 - PLAYER_HITBOX.height - CHARACTER_GROUND_SINK_PX);
    }
    if (this.sprite.anims.currentAnim?.key !== 'professor-swim') {
      this.sprite.play('professor-swim', true);
    }
  }

  triggerDie() {
    this.isDying = true;
    this.activeIdleAnim = null;
    getSoundEngine().playSfx('guanabara-morrer');
    this.body.setVelocityX(0);
    if (this.body.blocked.down || this.body.touching.down) {
      this.body.setVelocityY(0);
    }
    this.sprite.setAlpha(1);
    this.sprite.clearTint();
    if (this.badgeMarker) {
      this.badgeMarker.setVisible(false);
    }
    if (this.shieldHeart) {
      this.shieldHeart.setVisible(false);
    }
    this.sprite.body.setOffset(10, 32 - PLAYER_HITBOX.height - CHARACTER_GROUND_SINK_PX);
    this.sprite.play('professor-die', true);
  }

  startIdleAction(action) {
    if (this.isDying) {
      return;
    }
    this.activeIdleAnim = action;
    this.body.setVelocityX(0);

    if (action === 'dance') {
      this.playExtra2Anim('professor-dance');
      return;
    }

    const enterKey =
      action === 'laptop' ? 'professor-laptop-enter' : 'professor-sleep-enter';
    const loopKey =
      action === 'laptop' ? 'professor-laptop-loop' : 'professor-sleep-loop';

    this.playExtra2Anim(enterKey);
    this.sprite.once(`animationcomplete-${enterKey}`, () => {
      if (this.activeIdleAnim === action && !this.isDying) {
        this.playExtra2Anim(loopKey);
      }
    });
  }

  cancelIdleAction() {
    if (!this.activeIdleAnim) {
      return;
    }
    this.activeIdleAnim = null;
    this.playBaseAnim('professor-idle');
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

  triggerEnemyImpact(enemyX = this.sprite.x) {
    const impact = classifyEnemyImpact({
      playerX: this.sprite.x,
      enemyX,
      playerVelocityX: this.body.velocity.x,
      facingRight: this.facingRight
    });

    this.actionState = startPlayerAction(this.actionState, impact.action);
    this.body.setVelocity(impact.velocityX, impact.velocityY);
    const isTrip = impact.action === PLAYER_ACTION_STATES.TRIP;
    getSoundEngine().playSfx(isTrip ? 'guanabara-chao' : 'guanabara-dano');
    this.playExtraAnim(isTrip ? 'professor-trip' : 'professor-knockback');
  }

  triggerCelebrate() {
    this.actionState = startPlayerAction(this.actionState, PLAYER_ACTION_STATES.CELEBRATE);
    this.body.setVelocityX(0);
    this.facingRight = true;
    this.sprite.setFlipX(false);
    this.playExtraAnim('professor-celebrate');
  }

  setInvincibilityVisual({ isInvincible, isVisible }) {
    if (!isInvincible) {
      this.sprite.setAlpha(1);
      return;
    }
    this.sprite.setAlpha(isVisible ? 0.95 : 0.3);
  }

  setBadgeVisual(hasBadge, { visualComfort = false, dt = FIXED_STEP_S } = {}) {
    const visible = Boolean(hasBadge);
    this.badgeMarker.setVisible(visible);
    this.shieldHeart.setVisible(visible);

    if (!visible) {
      this.heartElapsed = 0;
      return;
    }

    this.heartElapsed += dt;
    const bobOffset = visualComfort ? 0 : Math.sin(this.heartElapsed * 5) * 1.5;
    const pos = getBadgeIndicatorPositions({
      x: this.sprite.x,
      y: this.sprite.y,
      facingRight: this.facingRight,
      bobOffset
    });

    this.badgeMarker.setPosition(pos.badge.x, pos.badge.y);
    this.shieldHeart.setPosition(pos.heart.x, pos.heart.y);
  }

  respawn(x, y) {
    this.sprite.setPosition(x, y);
    this.body.setVelocity(0, 0);
    this.sprite.setAlpha(1);
    this.wasOnGround = false;
    this.actionState = createPlayerActionState();
    this.state = {
      ...this.state,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      hasJumpedSinceGround: false,
      jumpCutApplied: false
    };
    this.playBaseAnim('professor-idle');
  }

  step(input, dt = FIXED_STEP_S, floorProbe = { hasFloorAhead: true, hasFloorUnder: true }) {
    if (this.isDying) {
      this.body.setVelocityX(0);
      this.body.setVelocityY(clampFallSpeed(this.body.velocity.y));
      return { onGround: true, landedThisStep: false, isRunningOnGround: false };
    }

    if (input.toggleCoffeeJustPressed) {
      this.state = toggleManualCoffee(this.state);
    }

    this.state = stepCoffeeTimer(this.state, dt);

    const onGround = Boolean(this.body.blocked.down || this.body.touching.down);
    const landedThisStep = onGround && !this.wasOnGround;
    this.wasOnGround = onGround;

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Enquanto estiver em ação de ócio (notebook, dancinha ou dormindo), mantém a pose até receber comando
    if (this.activeIdleAnim) {
      this.body.setVelocityX(0);
      this.body.setVelocityY(clampFallSpeed(this.body.velocity.y));
      return { onGround, landedThisStep, isRunningOnGround: false };
    }

    // Avança temporizador de ação especial
    this.actionState = stepPlayerAction(this.actionState, dt);

    // Comemoração (cumprimento vulcano)
    if (this.actionState.action === PLAYER_ACTION_STATES.CELEBRATE) {
      this.body.setVelocityX(0);
      this.body.setVelocityY(clampFallSpeed(this.body.velocity.y));
      this.playExtraAnim('professor-celebrate');
      return { onGround, landedThisStep, isRunningOnGround: false };
    }

    // Tropeço (caindo de cara) ou Knockback (jogado para trás)
    if (
      this.actionState.action === PLAYER_ACTION_STATES.TRIP ||
      this.actionState.action === PLAYER_ACTION_STATES.KNOCKBACK
    ) {
      if (onGround) {
        this.body.setVelocityX(this.body.velocity.x * 0.86);
      }
      this.body.setVelocityY(clampFallSpeed(this.body.velocity.y));
      this.playExtraAnim(
        this.actionState.action === PLAYER_ACTION_STATES.TRIP
          ? 'professor-trip'
          : 'professor-knockback'
      );
      return { onGround, landedThisStep, isRunningOnGround: false };
    }

    // Desequilíbrio na borda: para na ponta uma vez, mas permite pular ou recuar imediatamente
    if (this.actionState.action === PLAYER_ACTION_STATES.TEETER) {
      if (input.jumpJustPressed || (moveDir !== 0 && moveDir !== this.actionState.pushDir)) {
        this.actionState = {
          ...this.actionState,
          action: PLAYER_ACTION_STATES.NORMAL,
          timer: 0,
          pushDir: 0
        };
      } else {
        this.body.setVelocityX(0);
        this.playExtraAnim('professor-teeter');
        return { onGround, landedThisStep, isRunningOnGround: false };
      }
    }

    // Verifica chegada na borda pela primeira vez (correndo, com ou sem café, não desequilibra)
    if (!input.run) {
      const teeterCheck = evaluateEdgeTeeter(this.actionState, {
        onGround,
        moveDir,
        hasFloorAhead: floorProbe.hasFloorAhead,
        hasFloorUnder: floorProbe.hasFloorUnder,
        isDangerousDrop: floorProbe.isDangerousDrop ?? true
      });
      this.actionState = teeterCheck.actionState;

      if (teeterCheck.triggered) {
        this.body.setVelocityX(0);
        this.facingRight = moveDir > 0;
        this.sprite.setFlipX(!this.facingRight);
        this.playExtraAnim('professor-teeter');
        return { onGround, landedThisStep, isRunningOnGround: false };
      }
    }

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
    if (jumpResult.jumped) {
      getSoundEngine().playSfx('guanabara-pulo');
    }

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
      this.playBaseAnim(anim);
      return;
    }

    if (moveDir === 0) {
      this.playBaseAnim('professor-idle');
      return;
    }

    const anim = isRunning ? 'professor-run' : 'professor-walk';
    this.playBaseAnim(anim);
  }

  destroy() {
    if (this.badgeMarker) {
      this.badgeMarker.destroy();
    }
    if (this.shieldHeart) {
      this.shieldHeart.destroy();
    }
  }
}
