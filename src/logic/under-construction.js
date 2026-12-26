export const OPEN_SOURCE_REPO_URL = 'https://github.com/vibecodersensato/mundo-python';
export const OPEN_SOURCE_REPO_LABEL = 'github.com/vibecodersensato/mundo-python';

export const UNDER_CONSTRUCTION_STAGES = Object.freeze(['3-1', '3-2', '4-1', '4-2']);

export const UNDER_CONSTRUCTION_NODE_TO_STAGE = Object.freeze({
  5: '3-1',
  6: '3-2',
  7: '4-1',
  8: '4-2'
});

export const RUNNER_STORAGE_KEY = 'mundo-python:minigame-runner';
export const RUNNER_SCHEMA_VERSION = 1;

export const RUNNER_GROUND_Y = 148;
export const RUNNER_PLAYER_X = 56;
export const RUNNER_PLAYER_WIDTH = 14;
export const RUNNER_PLAYER_HEIGHT = 24;
export const RUNNER_BASE_SPEED = 115;
export const RUNNER_MAX_SPEED = 230;
export const RUNNER_SPEED_ACCEL = 3.2;
export const RUNNER_GRAVITY = 880;
export const RUNNER_JUMP_VELOCITY = -315;
export const RUNNER_JUMP_CUT_MULTIPLIER = 0.52;
export const RUNNER_JUMP_BUFFER_SEC = 0.1;
export const RUNNER_COYOTE_SEC = 0.08;
export const RUNNER_COLLECTIBLE_POINTS = 25;
export const RUNNER_DISTANCE_POINTS_PER_SEC = 10;
export const RUNNER_SPAWN_X = 340;

const STAGE_CONTENT = Object.freeze({
  '3-1': Object.freeze({
    stageId: '3-1',
    worldId: 3,
    worldTitle: 'Mundo 3 — Funções e módulos',
    stageLabel: '3-1 · Funções',
    blockWord: 'TODO',
    dialogLines: Object.freeze([
      'Ainda estou escrevendo as funções desta fase...',
      'Por enquanto só tem um "pass" por aqui!',
      'Bata no bloco >>> no centro para jogar enquanto ela não fica pronta!'
    ])
  }),
  '3-2': Object.freeze({
    stageId: '3-2',
    worldId: 3,
    worldTitle: 'Mundo 3 — Funções e módulos',
    stageLabel: '3-2 · Chefe Recursão Sem Fim',
    blockWord: '404',
    dialogLines: Object.freeze([
      'O chefão Recursão Sem Fim ainda está chamando a si mesmo...',
      'Assim que ele achar o caso base, a fase sai do papel!',
      'Enquanto isso, experimente o bloco >>> ali no meio!'
    ])
  }),
  '4-1': Object.freeze({
    stageId: '4-1',
    worldId: 4,
    worldTitle: 'Mundo 4 — Orientação a objetos',
    stageLabel: '4-1 · Classes e objetos',
    blockWord: 'TODO',
    dialogLines: Object.freeze([
      'Esqueci de instanciar esta fase!',
      'A classe até existe, mas faltou completar o __init__...',
      'Bata no bloco >>> no centro para passar o tempo!'
    ])
  }),
  '4-2': Object.freeze({
    stageId: '4-2',
    worldId: 4,
    worldTitle: 'Mundo 4 — Orientação a objetos',
    stageLabel: '4-2 · Chefe Classe Faz-Tudo',
    blockWord: '404',
    dialogLines: Object.freeze([
      'A Classe Faz-Tudo herdou um monte de TODOs nesta fase!',
      'Volte mais tarde ou crie suas próprias fases — o jogo é open source!',
      'Se quiser brincar agora, bata no bloco >>> ali no centro!'
    ])
  })
});

const OBSTACLE_SPECS = Object.freeze([
  Object.freeze({ kind: 'bug', width: 16, height: 14, yOffset: 0 }),
  Object.freeze({ kind: 'bloqueio', width: 16, height: 16, yOffset: 0 }),
  Object.freeze({ kind: 'alto', width: 14, height: 24, yOffset: 0 }),
  Object.freeze({ kind: 'popup', width: 18, height: 14, yOffset: -28 })
]);

export function isUnderConstructionStage(stageId) {
  return UNDER_CONSTRUCTION_STAGES.includes(String(stageId || '').trim());
}

export function getUnderConstructionStageForNode(nodeIndex) {
  return UNDER_CONSTRUCTION_NODE_TO_STAGE[nodeIndex] || null;
}

export function canEnterUnderConstructionStage(stageId, options = {}) {
  if (!isUnderConstructionStage(stageId)) {
    return false;
  }
  if (options?.devMode) {
    return true;
  }
  return Boolean(options?.unlocked);
}

export function getConstructionContentForStage(stageId) {
  const normalized = String(stageId || '').trim();
  const base = STAGE_CONTENT[normalized] || STAGE_CONTENT['3-1'];
  return {
    ...base,
    bannerText:
      'Não há nada aqui (por enquanto). Volte mais tarde ou crie suas próprias fases — este jogo é open source!',
    repoUrl: OPEN_SOURCE_REPO_URL,
    repoLabel: OPEN_SOURCE_REPO_LABEL
  };
}

export function loadRunnerBestScore(storage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return 0;
  }
  try {
    const raw = storage.getItem(RUNNER_STORAGE_KEY);
    if (!raw) {
      return 0;
    }
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.versaoEsquema !== RUNNER_SCHEMA_VERSION ||
      !Number.isFinite(parsed.bestScore) ||
      parsed.bestScore < 0
    ) {
      return 0;
    }
    return Math.floor(parsed.bestScore);
  } catch {
    return 0;
  }
}

export function saveRunnerBestScore(storage, score) {
  const safeScore = Math.max(0, Math.floor(Number(score) || 0));
  const previousBest = loadRunnerBestScore(storage);
  const isNewRecord = safeScore > previousBest;
  const bestScore = isNewRecord ? safeScore : previousBest;

  if (isNewRecord && storage && typeof storage.setItem === 'function') {
    try {
      storage.setItem(
        RUNNER_STORAGE_KEY,
        JSON.stringify({
          versaoEsquema: RUNNER_SCHEMA_VERSION,
          bestScore
        })
      );
    } catch {
      // Ignora erro de quota/privacidade sem quebrar o jogo
    }
  }

  return { bestScore, isNewRecord };
}

export function createRunnerState(bestScore = 0) {
  const safeBest = Math.max(0, Math.floor(Number(bestScore) || 0));
  return {
    active: true,
    gameOver: false,
    elapsedSec: 0,
    distanceScore: 0,
    bonusScore: 0,
    score: 0,
    speedPxPerSec: RUNNER_BASE_SPEED,
    playerY: RUNNER_GROUND_Y,
    playerVy: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    obstacles: [],
    collectibles: [],
    nextObstacleId: 1,
    nextCollectibleId: 1,
    nextSpawnSec: 1.05,
    bestScore: safeBest,
    isNewRecord: false
  };
}

export function getMinimumObstacleGapPx(speedPxPerSec) {
  return Math.max(92, Math.round(speedPxPerSec * 0.78));
}

function boxesOverlap(a, b) {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

export function stepRunnerState(
  state,
  { dtSec = 1 / 60, jumpPressed = false, jumpJustPressed = false, rng = Math.random } = {}
) {
  if (!state || !state.active || state.gameOver) {
    return state;
  }

  const dt = Math.max(0, Math.min(0.05, Number(dtSec) || 0));
  if (dt === 0) {
    return state;
  }

  const elapsedSec = state.elapsedSec + dt;
  const speedPxPerSec = Math.min(
    RUNNER_MAX_SPEED,
    RUNNER_BASE_SPEED + elapsedSec * RUNNER_SPEED_ACCEL
  );

  let grounded = state.grounded;
  let playerY = state.playerY;
  let playerVy = state.playerVy;
  let coyoteTimer = grounded ? RUNNER_COYOTE_SEC : Math.max(0, state.coyoteTimer - dt);
  let jumpBufferTimer = jumpJustPressed
    ? RUNNER_JUMP_BUFFER_SEC
    : Math.max(0, state.jumpBufferTimer - dt);

  if (jumpBufferTimer > 0 && (grounded || coyoteTimer > 0)) {
    playerVy = RUNNER_JUMP_VELOCITY;
    grounded = false;
    coyoteTimer = 0;
    jumpBufferTimer = 0;
  }

  if (!jumpPressed && playerVy < 0) {
    playerVy *= RUNNER_JUMP_CUT_MULTIPLIER;
  }

  playerVy += RUNNER_GRAVITY * dt;
  playerY += playerVy * dt;

  if (playerY >= RUNNER_GROUND_Y) {
    playerY = RUNNER_GROUND_Y;
    playerVy = 0;
    grounded = true;
    coyoteTimer = RUNNER_COYOTE_SEC;
  } else {
    grounded = false;
  }

  const dx = speedPxPerSec * dt;
  const obstacles = [];
  for (const obs of state.obstacles) {
    const nextX = obs.x - dx;
    if (nextX + obs.width > -24) {
      obstacles.push({ ...obs, x: nextX });
    }
  }

  const collectibles = [];
  for (const item of state.collectibles) {
    const nextX = item.x - dx;
    if (nextX + item.width > -24) {
      collectibles.push({ ...item, x: nextX });
    }
  }

  let nextSpawnSec = state.nextSpawnSec - dt;
  let nextObstacleId = state.nextObstacleId;
  let nextCollectibleId = state.nextCollectibleId;

  if (nextSpawnSec <= 0) {
    const minGap = getMinimumObstacleGapPx(speedPxPerSec);
    const rightmostX = obstacles.reduce((max, item) => Math.max(max, item.x), -Infinity);
    if (RUNNER_SPAWN_X - rightmostX >= minGap) {
      const pick = Math.min(
        OBSTACLE_SPECS.length - 1,
        Math.floor((typeof rng === 'function' ? rng() : 0) * OBSTACLE_SPECS.length)
      );
      const spec = OBSTACLE_SPECS[Math.max(0, pick)];
      const obstacle = {
        id: nextObstacleId++,
        kind: spec.kind,
        x: RUNNER_SPAWN_X,
        y: RUNNER_GROUND_Y + spec.yOffset,
        width: spec.width,
        height: spec.height
      };
      obstacles.push(obstacle);

      const bonusRoll = typeof rng === 'function' ? rng() : 0.5;
      if (bonusRoll >= 0.45) {
        const collectibleY = spec.kind === 'popup' ? RUNNER_GROUND_Y - 12 : RUNNER_GROUND_Y - 40;
        collectibles.push({
          id: nextCollectibleId++,
          x: RUNNER_SPAWN_X + 6,
          y: collectibleY,
          width: 12,
          height: 12
        });
      }

      const intervalMin = Math.max(0.75, minGap / speedPxPerSec);
      const intervalExtra = (typeof rng === 'function' ? rng() : 0.5) * 0.55;
      nextSpawnSec = intervalMin + intervalExtra;
    } else {
      nextSpawnSec = 0.08;
    }
  }

  const playerBox = {
    left: RUNNER_PLAYER_X - RUNNER_PLAYER_WIDTH / 2 + 2,
    right: RUNNER_PLAYER_X + RUNNER_PLAYER_WIDTH / 2 - 2,
    top: playerY - RUNNER_PLAYER_HEIGHT + 3,
    bottom: playerY - 1
  };

  let bonusScore = state.bonusScore;
  const remainingCollectibles = [];
  for (const item of collectibles) {
    const itemBox = {
      left: item.x - item.width / 2,
      right: item.x + item.width / 2,
      top: item.y - item.height,
      bottom: item.y
    };
    if (boxesOverlap(playerBox, itemBox)) {
      bonusScore += RUNNER_COLLECTIBLE_POINTS;
    } else {
      remainingCollectibles.push(item);
    }
  }

  let collided = false;
  for (const obs of obstacles) {
    const obsBox = {
      left: obs.x - obs.width / 2 + 2,
      right: obs.x + obs.width / 2 - 2,
      top: obs.y - obs.height + 2,
      bottom: obs.y - 1
    };
    if (boxesOverlap(playerBox, obsBox)) {
      collided = true;
      break;
    }
  }

  const distanceScore = Math.floor(elapsedSec * RUNNER_DISTANCE_POINTS_PER_SEC);
  const score = distanceScore + bonusScore;
  const isNewRecord = score > state.bestScore;
  const bestScore = isNewRecord ? score : state.bestScore;

  return {
    ...state,
    active: !collided,
    gameOver: collided,
    elapsedSec,
    distanceScore,
    bonusScore,
    score,
    speedPxPerSec,
    playerY,
    playerVy,
    grounded,
    coyoteTimer,
    jumpBufferTimer,
    obstacles,
    collectibles: remainingCollectibles,
    nextObstacleId,
    nextCollectibleId,
    nextSpawnSec,
    bestScore,
    isNewRecord
  };
}
