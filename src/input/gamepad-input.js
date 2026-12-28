import { EMPTY_INPUT_SAMPLE, isStandardGamepad } from '../logic/input-state.js';

const AXIS_DEADZONE = 0.35;

export class GamepadInput {
  constructor({ onConnected, onDisconnected } = {}) {
    this.onConnected = onConnected;
    this.onDisconnected = onDisconnected;
    this.prevJump = false;
    this.prevRun = false;
    this.prevPause = false;

    this.handleConnected = (event) => {
      if (typeof this.onConnected === 'function') {
        this.onConnected(event.gamepad);
      }
    };
    this.handleDisconnected = (event) => {
      this.prevJump = false;
      this.prevRun = false;
      this.prevPause = false;
      if (typeof this.onDisconnected === 'function') {
        this.onDisconnected(event.gamepad);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this.handleConnected);
      window.addEventListener('gamepaddisconnected', this.handleDisconnected);
    }

    this.clearQueued();
  }

  getActiveStandardGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    if (!pads) {
      return null;
    }
    for (const pad of pads) {
      if (pad && pad.connected && isStandardGamepad(pad)) {
        return pad;
      }
    }
    return null;
  }

  clearQueued() {
    const pad = this.getActiveStandardGamepad();
    if (!pad) {
      this.prevJump = false;
      this.prevRun = false;
      this.prevPause = false;
      return;
    }
    this.prevJump = Boolean(pad.buttons?.[0]?.pressed);
    this.prevRun = Boolean(pad.buttons?.[2]?.pressed || pad.buttons?.[1]?.pressed);
    this.prevPause = Boolean(pad.buttons?.[9]?.pressed);
  }

  sample() {
    const pad = this.getActiveStandardGamepad();
    if (!pad) {
      this.prevJump = false;
      this.prevRun = false;
      this.prevPause = false;
      return { ...EMPTY_INPUT_SAMPLE };
    }

    const axisX = typeof pad.axes?.[0] === 'number' ? pad.axes[0] : 0;
    const dpadLeft = Boolean(pad.buttons?.[14]?.pressed);
    const dpadRight = Boolean(pad.buttons?.[15]?.pressed);
    const left = dpadLeft || axisX < -AXIS_DEADZONE;
    const right = dpadRight || axisX > AXIS_DEADZONE;

    const jumpHeld = Boolean(pad.buttons?.[0]?.pressed);
    const run = Boolean(pad.buttons?.[2]?.pressed || pad.buttons?.[1]?.pressed);
    const pauseHeld = Boolean(pad.buttons?.[9]?.pressed);

    const jumpJustPressed = jumpHeld && !this.prevJump;
    const fireJustPressed = run && !this.prevRun;
    const pauseJustPressed = pauseHeld && !this.prevPause;

    this.prevJump = jumpHeld;
    this.prevRun = run;
    this.prevPause = pauseHeld;

    return {
      left,
      right,
      run,
      jumpHeld,
      jumpJustPressed,
      toggleCoffeeJustPressed: false,
      fireJustPressed,
      toggleComfortJustPressed: false,
      pauseJustPressed
    };
  }

  destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.handleConnected);
      window.removeEventListener('gamepaddisconnected', this.handleDisconnected);
    }
  }
}
