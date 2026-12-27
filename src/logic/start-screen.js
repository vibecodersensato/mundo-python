import {
  getTrailNodeState,
  NODE_STATES,
  TRAIL_NODE_COUNT
} from './world-map-trail.js';

export const START_SCREEN_COPYRIGHT = '© 2026 Curso em Vídeo Games';

export const CHASE_CAST = Object.freeze([
  'personagem-bug-software',
  'personagem-elefante-php',
  'personagem-pato-borracha',
  'personagem-carangueijo-rust',
  'personagem-gopher-go',
  'personagem-gato-github',
  'personagem-cobra-amarela-python',
  'personagem-cobra-azul-python'
]);

const DEFAULT_WIDTH = 320;
const OFF_SCREEN_MARGIN = 36;
const ACTOR_SPACING = 56;
const DEFAULT_SPEED = 112;
const COMFORT_SPEED = 84;

export function getStartPromptMessage(controlSource) {
  if (controlSource === 'touch') {
    return 'Toque na tela para continuar';
  }
  if (controlSource === 'gamepad') {
    return 'Pressione A para começar';
  }
  return 'Pressione ESPAÇO para começar';
}

export function createChaseSequenceState({ width = DEFAULT_WIDTH } = {}) {
  return buildRoundState(0, width);
}

function buildRoundState(roundIndex, width) {
  const safeRound = Number.isInteger(roundIndex) && roundIndex >= 0 ? roundIndex : 0;
  // Rodadas pares: professor corre atrás do personagem; ímpares: professor foge de outro personagem
  const professorChases = safeRound % 2 === 0;
  // Alterna direção entre direita->esquerda (-1) e esquerda->direita (1), como na referência
  const direction = safeRound % 2 === 0 ? -1 : 1;
  const characterKey = CHASE_CAST[safeRound % CHASE_CAST.length];

  const startLeadX =
    direction < 0 ? width + OFF_SCREEN_MARGIN : -OFF_SCREEN_MARGIN;
  const startChaserX = startLeadX - direction * ACTOR_SPACING;

  const professorX = professorChases ? startChaserX : startLeadX;
  const characterX = professorChases ? startLeadX : startChaserX;

  return {
    roundIndex: safeRound,
    professorChases,
    direction,
    characterKey,
    professorX,
    characterX
  };
}

export function advanceChaseRound(state, { width = DEFAULT_WIDTH } = {}) {
  const nextRound = Number.isInteger(state?.roundIndex) ? state.roundIndex + 1 : 1;
  return buildRoundState(nextRound, width);
}

export function stepChaseActors(
  state,
  dtSec,
  { width = DEFAULT_WIDTH, comfortMode = false } = {}
) {
  const safeDt = Number.isFinite(dtSec) && dtSec > 0 ? Math.min(dtSec, 0.1) : 0;
  const speed = comfortMode ? COMFORT_SPEED : DEFAULT_SPEED;
  const dx = state.direction * speed * safeDt;

  const nextProfessorX = state.professorX + dx;
  const nextCharacterX = state.characterX + dx;

  const finished =
    state.direction < 0
      ? nextProfessorX < -OFF_SCREEN_MARGIN && nextCharacterX < -OFF_SCREEN_MARGIN
      : nextProfessorX > width + OFF_SCREEN_MARGIN &&
        nextCharacterX > width + OFF_SCREEN_MARGIN;

  if (finished) {
    return {
      state: advanceChaseRound(state, { width }),
      roundChanged: true
    };
  }

  return {
    state: {
      ...state,
      professorX: nextProfessorX,
      characterX: nextCharacterX
    },
    roundChanged: false
  };
}

export function resolveTripStartPlan(
  professorX,
  direction,
  { width = DEFAULT_WIDTH, margin = 28 } = {}
) {
  const safeDir = direction < 0 ? -1 : 1;
  const isVisible =
    Number.isFinite(professorX) &&
    professorX >= margin &&
    professorX <= width - margin;

  if (isVisible) {
    return {
      needsEntry: false,
      startX: professorX,
      tripX: professorX,
      direction: safeDir
    };
  }

  // Se estiver fora da tela, entra rapidamente pela borda mais próxima olhando para dentro
  const enterFromLeft = !Number.isFinite(professorX) || professorX < width / 2;
  const entryDir = enterFromLeft ? 1 : -1;
  const startX = enterFromLeft ? -16 : width + 16;
  const tripX = enterFromLeft ? 84 : width - 84;

  return {
    needsEntry: true,
    startX,
    tripX,
    direction: entryDir
  };
}

export function getLatestUnlockedStageNode(completedStages = {}) {
  for (let node = TRAIL_NODE_COUNT - 1; node >= 1; node -= 1) {
    if (getTrailNodeState(node, completedStages) !== NODE_STATES.LOCKED) {
      return node;
    }
  }
  return 1;
}

export function resolveStartDestination(playerState = {}, saveState = {}) {
  const completedStages = saveState?.completedStages || {};
  const hasCompletedAnyStage = Object.keys(completedStages).length > 0;
  const hasStartedGame =
    Boolean(playerState?.computerInternetDown) || hasCompletedAnyStage;

  if (!hasStartedGame) {
    return {
      sceneKey: 'RoomZeroScene',
      data: {
        irisOpen: true,
        startSleepingOnSofa: true
      }
    };
  }

  return {
    sceneKey: 'WorldMapScene',
    data: {
      node: getLatestUnlockedStageNode(completedStages),
      irisOpen: true
    }
  };
}
