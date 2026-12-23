import Phaser from 'phaser';

export class KeyboardInput {
  constructor(scene) {
    const { KeyCodes } = Phaser.Input.Keyboard;
    this.keyboard = scene.input.keyboard;
    this.keys = this.keyboard.addKeys({
      left: KeyCodes.LEFT,
      right: KeyCodes.RIGHT,
      a: KeyCodes.A,
      d: KeyCodes.D,
      shift: KeyCodes.SHIFT,
      space: KeyCodes.SPACE,
      up: KeyCodes.UP,
      w: KeyCodes.W,
      c: KeyCodes.C,
      x: KeyCodes.X,
      v: KeyCodes.V,
      esc: KeyCodes.ESC
    });

    this.queuedJumpPress = false;
    this.queuedCoffeeToggle = false;
    this.queuedFirePress = false;
    this.queuedComfortToggle = false;
    this.queuedPausePress = false;

    this.onKeyDown = (event) => {
      if (event.repeat) {
        return;
      }
      if (
        event.code === 'Space' ||
        event.code === 'ArrowUp' ||
        event.code === 'KeyW'
      ) {
        this.queuedJumpPress = true;
      } else if (event.code === 'KeyC') {
        this.queuedCoffeeToggle = true;
      } else if (
        event.code === 'KeyX' ||
        event.code === 'ShiftLeft' ||
        event.code === 'ShiftRight'
      ) {
        this.queuedFirePress = true;
      } else if (event.code === 'KeyV') {
        this.queuedComfortToggle = true;
      } else if (event.code === 'Escape') {
        this.queuedPausePress = true;
      }
    };

    this.keyboard.on('keydown', this.onKeyDown);
  }

  clearQueued() {
    this.queuedJumpPress = false;
    this.queuedCoffeeToggle = false;
    this.queuedFirePress = false;
    this.queuedComfortToggle = false;
    this.queuedPausePress = false;
  }

  sample() {
    const left = Boolean(this.keys.left.isDown || this.keys.a.isDown);
    const right = Boolean(this.keys.right.isDown || this.keys.d.isDown);
    const run = Boolean(this.keys.shift.isDown);
    const jumpHeld = Boolean(
      this.keys.space.isDown || this.keys.up.isDown || this.keys.w.isDown
    );

    const jumpJustPressed = this.queuedJumpPress;
    const toggleCoffeeJustPressed = this.queuedCoffeeToggle;
    const fireJustPressed = this.queuedFirePress;
    const toggleComfortJustPressed = this.queuedComfortToggle;
    const pauseJustPressed = this.queuedPausePress;

    this.clearQueued();

    return {
      left,
      right,
      run,
      jumpHeld,
      jumpJustPressed,
      toggleCoffeeJustPressed,
      fireJustPressed,
      toggleComfortJustPressed,
      pauseJustPressed
    };
  }

  destroy() {
    if (this.keyboard && this.onKeyDown) {
      this.keyboard.off('keydown', this.onKeyDown);
    }
  }
}
