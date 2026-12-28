const NON_ADVANCE_KEY_CODES = new Set([
  'Escape',
  'Tab',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'PrintScreen',
  'Pause',
  'ContextMenu',
  'MetaLeft',
  'MetaRight',
  'AltLeft',
  'AltRight',
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'OSLeft',
  'OSRight',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12'
]);

const SYSTEM_KEY_PREFIXES = ['Media', 'AudioVolume', 'Browser', 'Launch'];

export function isDialogueAdvanceKeyCode(code) {
  if (typeof code !== 'string' || code.trim().length === 0) {
    return false;
  }
  if (NON_ADVANCE_KEY_CODES.has(code)) {
    return false;
  }
  for (const prefix of SYSTEM_KEY_PREFIXES) {
    if (code.startsWith(prefix)) {
      return false;
    }
  }
  return true;
}

export function createDialogueInputTracker() {
  return {
    prevAnyHeld: true
  };
}

export function hasDialogueAdvanceInput(sample, tracker) {
  const safeTracker = tracker || { prevAnyHeld: false };
  if (!sample || typeof sample !== 'object') {
    safeTracker.prevAnyHeld = false;
    return false;
  }
  const anyHeld = Boolean(
    sample.left ||
      sample.right ||
      sample.up ||
      sample.down ||
      sample.run ||
      sample.jumpHeld
  );
  const justPressed = Boolean(sample.jumpJustPressed || sample.fireJustPressed);
  const triggered = justPressed || (anyHeld && !safeTracker.prevAnyHeld);
  safeTracker.prevAnyHeld = anyHeld;
  return triggered;
}

export function computeFirstPersonBubbleRect(
  gameRect,
  { padding = 10, maxWidthCap = 520 } = {}
) {
  const rect =
    gameRect &&
    Number.isFinite(gameRect.width) &&
    Number.isFinite(gameRect.height) &&
    gameRect.width > 0 &&
    gameRect.height > 0
      ? gameRect
      : { left: 0, top: 0, width: 1280, height: 720 };

  const safePadding = Math.max(4, Math.min(padding, rect.width * 0.08));
  const maxWidth = Math.max(
    140,
    Math.min(maxWidthCap, Math.round(rect.width - safePadding * 2))
  );
  const left = Math.round(rect.left + rect.width / 2);
  // Posiciona a borda inferior do balão dentro do quarto inferior da tela do jogo (~95% da altura do palco)
  const bottomMargin = Math.max(6, Math.round(rect.height * 0.04));
  const top = Math.round(rect.top + rect.height - bottomMargin);
  const minTop = Math.round(rect.top + rect.height * 0.75);

  return {
    left,
    top: Math.max(minTop, top),
    maxWidth
  };
}
