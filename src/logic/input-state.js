export const INPUT_SOURCES = Object.freeze(['keyboard', 'touch', 'gamepad']);

export const NON_STANDARD_GAMEPAD_WARNING =
  'Controle fora do padrão detectado. Alguns botões podem não funcionar; recomendamos teclado ou toque.';

export const EMPTY_INPUT_SAMPLE = Object.freeze({
  left: false,
  right: false,
  run: false,
  jumpHeld: false,
  jumpJustPressed: false,
  toggleCoffeeJustPressed: false,
  fireJustPressed: false,
  toggleComfortJustPressed: false,
  pauseJustPressed: false
});

export function createInputState() {
  return {
    activeSource: 'keyboard',
    nonStandardWarning: null
  };
}

export function isStandardGamepad(gamepad) {
  return Boolean(gamepad && gamepad.mapping === 'standard');
}

export function hasSampleActivity(sample) {
  if (!sample) {
    return false;
  }
  return Boolean(
    sample.left ||
      sample.right ||
      sample.run ||
      sample.jumpHeld ||
      sample.jumpJustPressed ||
      sample.fireJustPressed ||
      sample.pauseJustPressed ||
      sample.toggleCoffeeJustPressed ||
      sample.toggleComfortJustPressed
  );
}

export function mergeInputSamples(state, samples = {}) {
  const prevSource = state?.activeSource || 'keyboard';
  const keyboard = samples.keyboard || EMPTY_INPUT_SAMPLE;
  const touch = samples.touch || EMPTY_INPUT_SAMPLE;
  const gamepad = samples.gamepad || EMPTY_INPUT_SAMPLE;

  const order = ['keyboard', 'touch', 'gamepad'];
  const map = { keyboard, touch, gamepad };

  let nextSource = prevSource;
  // Detecta imediatamente outra fonte com atividade durante a partida
  for (const source of order) {
    if (source !== prevSource && hasSampleActivity(map[source])) {
      nextSource = source;
      break;
    }
  }

  const switched = nextSource !== prevSource;
  const merged = {
    left: Boolean(keyboard.left || touch.left || gamepad.left),
    right: Boolean(keyboard.right || touch.right || gamepad.right),
    run: Boolean(keyboard.run || touch.run || gamepad.run),
    jumpHeld: Boolean(keyboard.jumpHeld || touch.jumpHeld || gamepad.jumpHeld),
    jumpJustPressed: Boolean(
      keyboard.jumpJustPressed || touch.jumpJustPressed || gamepad.jumpJustPressed
    ),
    toggleCoffeeJustPressed: Boolean(
      keyboard.toggleCoffeeJustPressed ||
        touch.toggleCoffeeJustPressed ||
        gamepad.toggleCoffeeJustPressed
    ),
    fireJustPressed: Boolean(
      keyboard.fireJustPressed || touch.fireJustPressed || gamepad.fireJustPressed
    ),
    toggleComfortJustPressed: Boolean(
      keyboard.toggleComfortJustPressed ||
        touch.toggleComfortJustPressed ||
        gamepad.toggleComfortJustPressed
    ),
    pauseJustPressed: Boolean(
      keyboard.pauseJustPressed || touch.pauseJustPressed || gamepad.pauseJustPressed
    )
  };

  return {
    state: {
      ...state,
      activeSource: nextSource
    },
    sample: merged,
    activeSource: nextSource,
    switched
  };
}

export function handleGamepadConnection(state, event = {}) {
  const current = state || createInputState();

  if (event.type === 'connected') {
    if (isStandardGamepad(event.gamepad)) {
      return {
        state: { ...current, nonStandardWarning: null },
        shouldPause: false,
        warning: null
      };
    }

    return {
      state: { ...current, nonStandardWarning: NON_STANDARD_GAMEPAD_WARNING },
      shouldPause: false,
      warning: NON_STANDARD_GAMEPAD_WARNING
    };
  }

  if (event.type === 'disconnected') {
    return {
      state: {
        ...current,
        activeSource: current.activeSource === 'gamepad' ? 'keyboard' : current.activeSource,
        nonStandardWarning: null
      },
      shouldPause: Boolean(event.inStage),
      warning: null
    };
  }

  return {
    state: current,
    shouldPause: false,
    warning: current.nonStandardWarning
  };
}
