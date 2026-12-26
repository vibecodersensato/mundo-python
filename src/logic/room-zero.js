export const ROOM_ZERO_BOUNDS = Object.freeze({
  width: 320,
  height: 180,
  floorY: 146,
  minX: 28,
  maxX: 292,
  spawnX: 75,
  doorSpawnX: 160
});

export const HINT_DURATION_MS = 4000;
export const HINT_IDLE_DELAY_MS = 30000;
export const SOFA_HEAL_RATE_PER_SEC = 10;

export const WAKEUP_DIALOGUE_LINES = Object.freeze([
  'Ufa! Foi só um sonho!',
  'Preciso voltar a estudar'
]);

export const COMPUTER_INTRO_DIALOGUE_PART1 = Object.freeze([
  'Esse curso de Python é o máximo!',
  'Ele ensina a programar como se estivéssemos dentro de um videogame!',
  'E essa temática de jogos me incentiva muito a continuar...'
]);

export const COMPUTER_INTRO_DIALOGUE_PART2 = Object.freeze([
  'Vixe! Travou?',
  'A Internet caiu de novo?'
]);

export const COMPUTER_INTRO_POST_ZOOM_LINE =
  'Acho que vou achar a solução lá fora...';

export const COMPUTER_STILL_DOWN_LINES = Object.freeze([
  'Nada ainda... Continua travado',
  'Acho que não vai voltar tão cedo...',
  'Meu Deus do céu, quando vou poder continuar?',
  'Gafanhoto dos céus, me ajuda!',
  'Acho que vou assinar outra Internet'
]);

export function nextComputerStillDownMessage(currentIndex = 0) {
  const count = COMPUTER_STILL_DOWN_LINES.length;
  const safeIdx =
    Number.isInteger(currentIndex) && currentIndex >= 0 ? currentIndex % count : 0;
  return {
    text: COMPUTER_STILL_DOWN_LINES[safeIdx],
    nextIndex: (safeIdx + 1) % count
  };
}

export const DOOR_BLOCKED_LINES = Object.freeze([
  'Nada de sair, preciso estudar',
  'Estudo em primeiro lugar',
  'Preciso continuar meu curso de Python',
  'O Python me espera',
  'O pai Gafanhoto me chama',
  'Obrigações primeiro, já pro PC!'
]);

export function nextDoorBlockedMessage(currentIndex = 0) {
  const count = DOOR_BLOCKED_LINES.length;
  const safeIdx =
    Number.isInteger(currentIndex) && currentIndex >= 0 ? currentIndex % count : 0;
  return {
    text: DOOR_BLOCKED_LINES[safeIdx],
    nextIndex: (safeIdx + 1) % count
  };
}

export function createDialogueState(lines = WAKEUP_DIALOGUE_LINES) {
  const safeLines = Array.isArray(lines)
    ? lines.filter((line) => typeof line === 'string' && line.trim().length > 0)
    : [];
  return {
    lines: safeLines,
    index: 0,
    active: safeLines.length > 0
  };
}

export function advanceDialogueState(state) {
  if (!state || !state.active || !Array.isArray(state.lines) || state.lines.length === 0) {
    return {
      state: {
        lines: Array.isArray(state?.lines) ? state.lines : [],
        index: state?.index ?? 0,
        active: false
      },
      finished: true
    };
  }

  const nextIndex = state.index + 1;
  if (nextIndex < state.lines.length) {
    return {
      state: {
        ...state,
        index: nextIndex,
        active: true
      },
      finished: false
    };
  }

  return {
    state: {
      ...state,
      active: false
    },
    finished: true
  };
}

export function getInteractHintMessage(activeSource = 'keyboard') {
  if (activeSource === 'touch') {
    return 'Aperte ▲ para interagir';
  }
  if (activeSource === 'gamepad') {
    return 'Aperte A para interagir';
  }
  return 'Aperte ESPAÇO para interagir';
}

export const SOFA_REST_POSITION = Object.freeze({
  x: 75,
  y: 128
});

export const YOUTUBE_PROFESSOR_GRID = Object.freeze({
  cols: 6,
  rows: 4,
  totalFrames: 24
});

export function getYoutubeProfessorFramePosition(frameIndex) {
  const { cols, rows, totalFrames } = YOUTUBE_PROFESSOR_GRID;
  const safeFrame = Number.isInteger(frameIndex)
    ? ((frameIndex % totalFrames) + totalFrames) % totalFrames
    : 0;
  const col = safeFrame % cols;
  const row = Math.floor(safeFrame / cols);
  return {
    frame: safeFrame,
    col,
    row,
    xPercent: (col / (cols - 1)) * 100,
    yPercent: (row / (rows - 1)) * 100
  };
}

export const ROOM_ZERO_INTERACTABLES = Object.freeze([
  Object.freeze({
    id: 'sofa',
    label: 'SOFÁ',
    x: 75,
    promptY: 98,
    radius: 26,
    feedback: ''
  }),
  Object.freeze({
    id: 'abajour',
    label: 'ABAJOUR',
    x: 113,
    promptY: 98,
    radius: 12,
    feedback: ''
  }),
  Object.freeze({
    id: 'porta',
    label: 'PORTA',
    x: 160,
    promptY: 66,
    radius: 24,
    feedback: 'Porta: interação em breve.'
  }),
  Object.freeze({
    id: 'computador',
    label: 'COMPUTADOR',
    x: 262,
    promptY: 90,
    radius: 30,
    feedback: 'Computador: interação em breve.'
  })
]);

export function clampRoomZeroX(x) {
  if (!Number.isFinite(x)) {
    return ROOM_ZERO_BOUNDS.spawnX;
  }
  return Math.max(ROOM_ZERO_BOUNDS.minX, Math.min(ROOM_ZERO_BOUNDS.maxX, x));
}

export function findNearestInteractable(playerX, interactables = ROOM_ZERO_INTERACTABLES) {
  if (!Number.isFinite(playerX) || !Array.isArray(interactables)) {
    return null;
  }

  let closest = null;
  let closestDist = Infinity;

  for (const item of interactables) {
    const dist = Math.abs(playerX - item.x);
    if (dist <= item.radius && dist < closestDist) {
      closest = item;
      closestDist = dist;
    }
  }

  return closest;
}
