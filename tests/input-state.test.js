import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GamepadInput } from '../src/input/gamepad-input.js';
import {
  createInputState,
  EMPTY_INPUT_SAMPLE,
  handleGamepadConnection,
  isStandardGamepad,
  mergeInputSamples,
  NON_STANDARD_GAMEPAD_WARNING
} from '../src/logic/input-state.js';

describe('unified input state logic', () => {
  it('alterna automaticamente entre teclado, toque e controle padrão sem configuração', () => {
    let state = createInputState();
    expect(state.activeSource).toBe('keyboard');

    const fromTouch = mergeInputSamples(state, {
      keyboard: EMPTY_INPUT_SAMPLE,
      touch: { ...EMPTY_INPUT_SAMPLE, right: true, jumpJustPressed: true },
      gamepad: EMPTY_INPUT_SAMPLE
    });
    expect(fromTouch.activeSource).toBe('touch');
    expect(fromTouch.switched).toBe(true);
    expect(fromTouch.sample.right).toBe(true);
    expect(fromTouch.sample.jumpJustPressed).toBe(true);

    state = fromTouch.state;

    const fromGamepad = mergeInputSamples(state, {
      keyboard: EMPTY_INPUT_SAMPLE,
      touch: EMPTY_INPUT_SAMPLE,
      gamepad: { ...EMPTY_INPUT_SAMPLE, run: true, fireJustPressed: true }
    });
    expect(fromGamepad.activeSource).toBe('gamepad');
    expect(fromGamepad.switched).toBe(true);
    expect(fromGamepad.sample.run).toBe(true);
    expect(fromGamepad.sample.fireJustPressed).toBe(true);

    state = fromGamepad.state;

    const backToKeyboard = mergeInputSamples(state, {
      keyboard: { ...EMPTY_INPUT_SAMPLE, left: true },
      touch: EMPTY_INPUT_SAMPLE,
      gamepad: EMPTY_INPUT_SAMPLE
    });
    expect(backToKeyboard.activeSource).toBe('keyboard');
    expect(backToKeyboard.switched).toBe(true);
    expect(backToKeyboard.sample.left).toBe(true);
  });

  it('pausa quando o controle desconecta durante a fase', () => {
    let state = createInputState();
    state = { ...state, activeSource: 'gamepad' };

    const disconnectedInStage = handleGamepadConnection(state, {
      type: 'disconnected',
      inStage: true
    });
    expect(disconnectedInStage.shouldPause).toBe(true);
    expect(disconnectedInStage.state.activeSource).toBe('keyboard');

    const disconnectedOutside = handleGamepadConnection(state, {
      type: 'disconnected',
      inStage: false
    });
    expect(disconnectedOutside.shouldPause).toBe(false);
  });

  it('exibe aviso para controle fora do padrão e limpa ao conectar um padrão', () => {
    const state = createInputState();

    expect(isStandardGamepad({ mapping: 'standard' })).toBe(true);
    expect(isStandardGamepad({ mapping: '' })).toBe(false);

    const nonStandard = handleGamepadConnection(state, {
      type: 'connected',
      gamepad: { mapping: '' }
    });
    expect(nonStandard.warning).toBe(NON_STANDARD_GAMEPAD_WARNING);
    expect(nonStandard.state.nonStandardWarning).toBe(NON_STANDARD_GAMEPAD_WARNING);
    expect(nonStandard.shouldPause).toBe(false);

    const standard = handleGamepadConnection(nonStandard.state, {
      type: 'connected',
      gamepad: { mapping: 'standard' }
    });
    expect(standard.warning).toBeNull();
    expect(standard.state.nonStandardWarning).toBeNull();
  });

  it('usa Z e X para correr e atirar no teclado sem usar Shift (evita Teclas de aderência no Windows)', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const kbCode = fs.readFileSync(path.join(appRoot, 'src/input/keyboard-input.js'), 'utf8');
    expect(kbCode).toContain('KeyCodes.X');
    expect(kbCode).toContain('KeyCodes.Z');
    expect(kbCode).toContain("event.code === 'KeyX'");
    expect(kbCode).toContain("event.code === 'KeyZ'");
    expect(kbCode).not.toContain('KeyCodes.SHIFT');
    expect(kbCode).not.toContain('ShiftLeft');
    expect(kbCode).not.toContain('ShiftRight');
  });

  it('não dispara pausa duplicada no controle após clearQueued() enquanto Start continua pressionado e usa GamepadInput no mapa', () => {
    const prevNav = globalThis.navigator;
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
    const fakePad = {
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons
    };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { getGamepads: () => [fakePad] }
    });

    try {
      const gp = new GamepadInput();
      // Frame 1: jogador aperta Start
      buttons[9].pressed = true;
      expect(gp.sample().pauseJustPressed).toBe(true);

      // Cena abre menu de pausa e chama clearQueued() com Start ainda segurado
      gp.clearQueued();

      // Frame 2: Start ainda está segurado -> NÃO pode disparar pauseJustPressed novamente
      expect(gp.sample().pauseJustPressed).toBe(false);

      // Jogador solta Start e aperta novamente -> agora dispara uma vez para fechar
      buttons[9].pressed = false;
      expect(gp.sample().pauseJustPressed).toBe(false);
      buttons[9].pressed = true;
      expect(gp.sample().pauseJustPressed).toBe(true);
      gp.destroy();
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: prevNav
      });
    }

    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const mapCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/world-map-scene.js'),
      'utf8'
    );
    expect(mapCode).toContain('new GamepadInput()');
    expect(mapCode).not.toContain('this.input?.gamepad?.gamepads');

    // Auditoria ponta a ponta: todas as telas e overlays interativos leem Web Gamepad API
    for (const relPath of [
      'src/scenes/preload-scene.js',
      'src/scenes/start-screen-scene.js',
      'src/scenes/game-over-scene.js',
      'src/ui/credits-overlay.js',
      'src/ui/pause-overlay.js'
    ]) {
      const code = fs.readFileSync(path.join(appRoot, relPath), 'utf8');
      expect(code, `${relPath} deve suportar joystick via navigator.getGamepads`).toContain(
        'getGamepads'
      );
    }
  });
});
