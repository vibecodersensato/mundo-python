import {
  createInputState,
  handleGamepadConnection,
  mergeInputSamples
} from '../logic/input-state.js';
import { GamepadInput } from './gamepad-input.js';
import { KeyboardInput } from './keyboard-input.js';
import { TouchInput } from './touch-input.js';

export class InputManager {
  constructor(
    scene,
    {
      touchLayout = { tamanho: 'grande', posicao: 'media' },
      onGamepadDisconnect,
      onGamepadWarningChange,
      onTouchPause
    } = {}
  ) {
    this.state = createInputState();
    this.onGamepadDisconnect = onGamepadDisconnect;
    this.onGamepadWarningChange = onGamepadWarningChange;

    this.keyboard = new KeyboardInput(scene);
    this.touch = new TouchInput({
      tamanho: touchLayout.tamanho,
      posicao: touchLayout.posicao,
      onPause: onTouchPause
    });
    this.gamepad = new GamepadInput({
      onConnected: (pad) => {
        const result = handleGamepadConnection(this.state, {
          type: 'connected',
          gamepad: pad
        });
        this.state = result.state;
        if (typeof this.onGamepadWarningChange === 'function') {
          this.onGamepadWarningChange(result.warning);
        }
      },
      onDisconnected: (pad) => {
        const result = handleGamepadConnection(this.state, {
          type: 'disconnected',
          gamepad: pad,
          inStage: true
        });
        this.state = result.state;
        if (typeof this.onGamepadWarningChange === 'function') {
          this.onGamepadWarningChange(null);
        }
        if (result.shouldPause && typeof this.onGamepadDisconnect === 'function') {
          this.onGamepadDisconnect();
        }
      }
    });
  }

  applyTouchLayout(layout) {
    this.touch.applyLayout(layout);
  }

  releaseAll() {
    this.keyboard.clearQueued();
    this.touch.releaseAll();
    this.gamepad.clearQueued();
  }

  sample() {
    const merged = mergeInputSamples(this.state, {
      keyboard: this.keyboard.sample(),
      touch: this.touch.sample(),
      gamepad: this.gamepad.sample()
    });
    this.state = merged.state;
    return {
      ...merged.sample,
      activeSource: merged.activeSource,
      switched: merged.switched
    };
  }

  destroy() {
    this.keyboard.destroy();
    this.touch.destroy();
    this.gamepad.destroy();
  }
}
