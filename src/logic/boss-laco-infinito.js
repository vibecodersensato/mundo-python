export const BOSS_LACO_PHASES = Object.freeze({
  WAITING: 'waiting',
  INTRO: 'intro',
  SPINNING: 'spinning',
  STUNNED: 'stunned',
  HIT: 'hit',
  DEFEATED: 'defeated'
});

export const BOSS_LACO_LEVER_SPOTS = Object.freeze([
  Object.freeze({ x: 2536, y: 111, platformKey: 'sub-plataforma-1', width: 48, height: 54, ledgeY: 8 }),
  Object.freeze({ x: 2594, y: 102, platformKey: 'sub-plataforma-2', width: 50, height: 65, ledgeY: 10 }),
  Object.freeze({ x: 2726, y: 103, platformKey: 'sub-plataforma-3', width: 50, height: 65, ledgeY: 11 }),
  Object.freeze({ x: 2784, y: 111, platformKey: 'sub-plataforma-4', width: 48, height: 54, ledgeY: 8 })
]);

export const BOSS_LACO_CONFIG = Object.freeze({
  maxHp: 3,
  defeatPoints: 2000,
  arenaLeftX: 2500,
  arenaRightX: 2820,
  triggerX: 2515,
  centerX: 2660,
  centerY: 78,
  loopAmpX: 68,
  loopAmpY: 26,
  baseLoopFreq: 1.15,
  stunDurationS: 4.5,
  hitRecoveryS: 0.75,
  attackIntervalS: 2.8,
  telegraphDurationS: 0.55,
  vortexRangePx: 88,
  vortexPullSpeed: 26,
  leverSpots: BOSS_LACO_LEVER_SPOTS
});

export function pickRandomLeverSpotIndex(excludeIndex = -1, rng = Math.random) {
  const count = BOSS_LACO_LEVER_SPOTS.length;
  const candidates = [];
  for (let i = 0; i < count; i += 1) {
    if (i !== excludeIndex) {
      candidates.push(i);
    }
  }
  const pool = candidates.length > 0 ? candidates : [0];
  const r = typeof rng === 'function' ? rng() : Math.random();
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(r * pool.length)));
  return pool[idx];
}

export function createBossLacoState({ rng = Math.random } = {}) {
  const spotIdx = pickRandomLeverSpotIndex(-1, rng);
  const spot = BOSS_LACO_LEVER_SPOTS[spotIdx];
  return {
    type: 'chefe',
    isBoss: true,
    phase: BOSS_LACO_PHASES.WAITING,
    hp: BOSS_LACO_CONFIG.maxHp,
    maxHp: BOSS_LACO_CONFIG.maxHp,
    vulnerable: false,
    defeated: false,
    x: BOSS_LACO_CONFIG.centerX,
    y: BOSS_LACO_CONFIG.centerY,
    elapsed: 0,
    loopPhase: 0,
    phaseTimer: 0,
    attackCooldown: BOSS_LACO_CONFIG.attackIntervalS * 0.75,
    telegraphTimer: 0,
    spinAngleDeg: 0,
    leverIndex: spotIdx,
    leverX: spot.x,
    leverY: spot.y,
    leverActive: false
  };
}

export function activateBossLacoArena(state, { startX = null, startY = null } = {}) {
  if (!state || state.phase === BOSS_LACO_PHASES.DEFEATED) {
    return state;
  }
  const x = Number.isFinite(startX) ? startX : state.x;
  const y = Number.isFinite(startY) ? startY : state.y;
  // Calcula a fase inicial do loop (∞) mais próxima da posição atual para evitar qualquer salto
  const normX = Math.max(-1, Math.min(1, (x - BOSS_LACO_CONFIG.centerX) / BOSS_LACO_CONFIG.loopAmpX));
  const alignedPhase = Math.asin(normX);
  return {
    ...state,
    phase: BOSS_LACO_PHASES.SPINNING,
    vulnerable: false,
    x,
    y,
    loopPhase: alignedPhase,
    phaseTimer: 0,
    leverActive: true
  };
}

export function triggerBreakLever(state) {
  if (!state || state.phase !== BOSS_LACO_PHASES.SPINNING || !state.leverActive) {
    return { triggered: false, state };
  }
  return {
    triggered: true,
    state: {
      ...state,
      phase: BOSS_LACO_PHASES.STUNNED,
      vulnerable: true,
      phaseTimer: BOSS_LACO_CONFIG.stunDurationS,
      telegraphTimer: 0,
      leverActive: false
    }
  };
}

export function resolveBossLacoStomp(state, { rng = Math.random } = {}) {
  if (!state || state.defeated || state.phase === BOSS_LACO_PHASES.WAITING) {
    return { outcome: 'none', points: 0, state };
  }

  if (!state.vulnerable || state.phase !== BOSS_LACO_PHASES.STUNNED) {
    return { outcome: 'damage-player', points: 0, state };
  }

  const nextHp = Math.max(0, state.hp - 1);
  if (nextHp <= 0) {
    return {
      outcome: 'defeated',
      points: BOSS_LACO_CONFIG.defeatPoints,
      state: {
        ...state,
        hp: 0,
        vulnerable: false,
        defeated: true,
        phase: BOSS_LACO_PHASES.DEFEATED,
        leverActive: false
      }
    };
  }

  const nextSpotIdx = pickRandomLeverSpotIndex(state.leverIndex, rng);
  const nextSpot = BOSS_LACO_LEVER_SPOTS[nextSpotIdx];
  return {
    outcome: 'damaged',
    points: 0,
    state: {
      ...state,
      hp: nextHp,
      vulnerable: false,
      phase: BOSS_LACO_PHASES.HIT,
      phaseTimer: BOSS_LACO_CONFIG.hitRecoveryS,
      leverIndex: nextSpotIdx,
      leverX: nextSpot.x,
      leverY: nextSpot.y,
      leverActive: false
    }
  };
}

export function stepBossLaco(
  state,
  dt = 0,
  { playerX = 0, playerY = 0, rng = Math.random } = {}
) {
  if (
    !state ||
    state.phase === BOSS_LACO_PHASES.WAITING ||
    state.phase === BOSS_LACO_PHASES.INTRO ||
    state.phase === BOSS_LACO_PHASES.DEFEATED
  ) {
    return { state, spawnedBubbles: [], vortexPullX: 0, vortexPullY: 0 };
  }

  const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
  const next = {
    ...state,
    elapsed: state.elapsed + safeDt
  };
  const spawnedBubbles = [];
  let vortexPullX = 0;
  let vortexPullY = 0;

  // Fica mais rápido a cada golpe levado (fases 1, 2 e 3)
  const enrageMult = 1 + (next.maxHp - next.hp) * 0.25;

  if (next.phase === BOSS_LACO_PHASES.SPINNING) {
    next.vulnerable = false;
    next.leverActive = true;

    // Fase contínua do loop (∞): avança incrementalmente e aproxima suavemente da posição atual (zero saltos!)
    const freq = BOSS_LACO_CONFIG.baseLoopFreq * enrageMult;
    next.loopPhase += freq * safeDt;
    const targetX = BOSS_LACO_CONFIG.centerX + Math.sin(next.loopPhase) * BOSS_LACO_CONFIG.loopAmpX;
    const targetY = BOSS_LACO_CONFIG.centerY + Math.sin(next.loopPhase * 2) * BOSS_LACO_CONFIG.loopAmpY;
    const smooth = 1 - Math.exp(-5.5 * safeDt);
    next.x += (targetX - next.x) * smooth;
    next.y += (targetY - next.y) * smooth;
    next.spinAngleDeg = (next.spinAngleDeg + 260 * enrageMult * safeDt) % 360;

    // Leve correnteza de redemoinho puxando o jogador quando está muito perto
    const dx = next.x - playerX;
    const dy = next.y - playerY;
    const dist = Math.hypot(dx, dy);
    if (dist > 18 && dist < BOSS_LACO_CONFIG.vortexRangePx) {
      const strength =
        (1 - dist / BOSS_LACO_CONFIG.vortexRangePx) *
        BOSS_LACO_CONFIG.vortexPullSpeed *
        enrageMult;
      vortexPullX = (dx / dist) * strength;
      vortexPullY = (dy / dist) * strength;
    }

    // Disparo periódico de 3 bolhas após breve aviso visual
    if (next.telegraphTimer > 0) {
      next.telegraphTimer -= safeDt;
      if (next.telegraphTimer <= 0) {
        const aimAngle = Math.atan2(playerY - next.y, playerX - next.x);
        const spreads = [-0.32, 0, 0.32];
        const speed = 80 * (1 + (enrageMult - 1) * 0.4);
        for (const offset of spreads) {
          const a = aimAngle + offset;
          spawnedBubbles.push({
            x: next.x + Math.cos(a) * 18,
            y: next.y + Math.sin(a) * 18,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            radius: 4,
            buoyancy: -4,
            life: 2.8,
            source: 'chefe'
          });
        }
        next.attackCooldown = Math.max(1.5, BOSS_LACO_CONFIG.attackIntervalS / enrageMult);
      }
    } else {
      next.attackCooldown -= safeDt;
      if (next.attackCooldown <= 0) {
        next.telegraphTimer = BOSS_LACO_CONFIG.telegraphDurationS;
      }
    }

    return { state: next, spawnedBubbles, vortexPullX, vortexPullY };
  }

  if (next.phase === BOSS_LACO_PHASES.STUNNED) {
    next.vulnerable = true;
    next.phaseTimer -= safeDt;
    // Aproxima suavemente da altura tonta mantendo X atual (zero salto!)
    const stunTargetY = BOSS_LACO_CONFIG.centerY + 14 + Math.sin(next.elapsed * 3.2) * 3.5;
    const smoothY = 1 - Math.exp(-3.5 * safeDt);
    next.y += (stunTargetY - next.y) * smoothY;
    if (next.phaseTimer <= 0) {
      const nextSpotIdx = pickRandomLeverSpotIndex(next.leverIndex, rng);
      const nextSpot = BOSS_LACO_LEVER_SPOTS[nextSpotIdx];
      const normX = Math.max(
        -1,
        Math.min(1, (next.x - BOSS_LACO_CONFIG.centerX) / BOSS_LACO_CONFIG.loopAmpX)
      );
      next.phase = BOSS_LACO_PHASES.SPINNING;
      next.vulnerable = false;
      next.loopPhase = Math.asin(normX);
      next.leverIndex = nextSpotIdx;
      next.leverX = nextSpot.x;
      next.leverY = nextSpot.y;
      next.leverActive = true;
      next.attackCooldown = 1.4;
    }
    return { state: next, spawnedBubbles, vortexPullX, vortexPullY };
  }

  if (next.phase === BOSS_LACO_PHASES.HIT) {
    next.vulnerable = false;
    next.phaseTimer -= safeDt;
    if (next.phaseTimer <= 0) {
      const normX = Math.max(
        -1,
        Math.min(1, (next.x - BOSS_LACO_CONFIG.centerX) / BOSS_LACO_CONFIG.loopAmpX)
      );
      next.phase = BOSS_LACO_PHASES.SPINNING;
      next.loopPhase = Math.asin(normX);
      next.leverActive = true;
      next.attackCooldown = 1.5;
    }
    return { state: next, spawnedBubbles, vortexPullX, vortexPullY };
  }

  return { state: next, spawnedBubbles, vortexPullX, vortexPullY };
}
