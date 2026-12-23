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
      c: KeyCodes.C
    });

    this.queuedJumpPress = false;
    this.queuedCoffeeToggle = false;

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
      }
    };

    this.keyboard.on('keydown', this.onKeyDown);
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
    this.queuedJumpPress = false;
    this.queuedCoffeeToggle = false;

    return {
      left,
      right,
      run,
      jumpHeld,
      jumpJustPressed,
      toggleCoffeeJustPressed
    };
  }

  destroy() {
    if (this.keyboard && this.onKeyDown) {
      this.keyboard.off('keydown', this.onKeyDown);
    }
  }
}
