export const UNDERWATER_ENEMY_CONFIG = Object.freeze({
  caranguejo: Object.freeze({
    textureKey: 'personagem-carangueijo-rust',
    hp: 1,
    patrolSpeed: 36,
    lungeSpeed: 58,
    patrolDurationS: 2.2,
    guardDurationS: 1.6,
    detectRangeX: 110,
    staysOnFloor: true
  }),
  golfinho: Object.freeze({
    textureKey: 'personagem-golfinho-mysql',
    hp: 1,
    swimSpeed: 52,
    waveAmp: 14,
    waveFreq: 2.6,
    attackCooldownS: 2.4,
    telegraphDurationS: 0.45,
    detectRangeX: 175,
    bubbleSpeed: 110,
    staysOnFloor: false
  }),
  baleia: Object.freeze({
    textureKey: 'personagem-baleia-docker',
    hp: 2,
    swimSpeed: 28,
    waveAmp: 8,
    waveFreq: 1.4,
    attackCooldownS: 3.2,
    telegraphDurationS: 0.6,
    detectRangeX: 195,
    bubbleSpeed: 74,
    staysOnFloor: false
  }),
  gato: Object.freeze({
    textureKey: 'personagem-gato-github',
    hp: 1,
    swimSpeed: 38,
    waveAmp: 10,
    waveFreq: 2.0,
    dashSpeed: 96,
    dashDurationS: 0.65,
    telegraphDurationS: 0.5,
    attackCooldownS: 1.8,
    detectRangeX: 135,
    staysOnFloor: false
  })
});

export function createUnderwaterEnemy({
  id,
  type,
  x,
  y,
  minX,
  maxX,
  dir = -1
}) {
  const cfg = UNDERWATER_ENEMY_CONFIG[type] || UNDERWATER_ENEMY_CONFIG.golfinho;
  return {
    id,
    type,
    textureKey: cfg.textureKey,
    x,
    y,
    baseY: y,
    vx: 0,
    vy: 0,
    minX: Number.isFinite(minX) ? minX : x - 70,
    maxX: Number.isFinite(maxX) ? maxX : x + 70,
    dir: dir >= 0 ? 1 : -1,
    hp: cfg.hp,
    defeated: false,
    staysOnFloor: cfg.staysOnFloor,
    elapsed: 0,
    phase: 'patrol', // 'patrol' | 'guard' | 'telegraph' | 'dash'
    phaseTimer: type === 'caranguejo' ? cfg.patrolDurationS : 0,
    attackCooldown: cfg.attackCooldownS ? cfg.attackCooldownS * 0.65 : 0,
    clawsRaised: false,
    dashVx: 0,
    dashVy: 0
  };
}

export function stepUnderwaterEnemy(
  enemy,
  dt = 0,
  { playerX = 0, playerY = 0, floorY = 150 } = {}
) {
  if (!enemy || enemy.defeated) {
    return { enemy, spawnedBubbles: [] };
  }

  const safeDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
  const cfg = UNDERWATER_ENEMY_CONFIG[enemy.type];
  if (!cfg) {
    return { enemy, spawnedBubbles: [] };
  }

  const next = {
    ...enemy,
    elapsed: enemy.elapsed + safeDt
  };
  const spawnedBubbles = [];
  const dxPlayer = playerX - next.x;
  const dyPlayer = playerY - next.y;
  const absDx = Math.abs(dxPlayer);

  // 1. CARANGUEJO RUST — fica exclusivamente no fundo do mar, alternando patrulha e guarda com garras levantadas
  if (next.type === 'caranguejo') {
    next.y = floorY;
    next.vy = 0;
    next.phaseTimer -= safeDt;

    if (next.phase === 'patrol') {
      next.clawsRaised = false;
      next.vx = next.dir * cfg.patrolSpeed;
      next.x += next.vx * safeDt;
      if (next.x <= next.minX) {
        next.x = next.minX;
        next.dir = 1;
      } else if (next.x >= next.maxX) {
        next.x = next.maxX;
        next.dir = -1;
      }
      if (next.phaseTimer <= 0) {
        next.phase = 'guard';
        next.clawsRaised = true;
        next.phaseTimer = cfg.guardDurationS;
        if (absDx <= cfg.detectRangeX && dxPlayer !== 0) {
          next.dir = dxPlayer > 0 ? 1 : -1;
        }
      }
    } else {
      next.clawsRaised = true;
      // Curta investida defensiva de garras levantadas se o jogador estiver perto
      if (absDx <= cfg.detectRangeX && next.phaseTimer > cfg.guardDurationS * 0.45) {
        next.vx = next.dir * cfg.lungeSpeed;
        next.x = Math.max(next.minX, Math.min(next.maxX, next.x + next.vx * safeDt));
      } else {
        next.vx = 0;
      }
      if (next.phaseTimer <= 0) {
        next.phase = 'patrol';
        next.clawsRaised = false;
        next.phaseTimer = cfg.patrolDurationS;
      }
    }

    return { enemy: next, spawnedBubbles };
  }

  // 2. GOLFINHO MYSQL — nada em ondas suaves e dispara bolha rápida em direção ao jogador
  if (next.type === 'golfinho') {
    next.attackCooldown = Math.max(0, next.attackCooldown - safeDt);

    if (next.phase === 'telegraph') {
      next.vx = 0;
      next.y = next.baseY + Math.sin(next.elapsed * cfg.waveFreq) * (cfg.waveAmp * 0.4);
      next.phaseTimer -= safeDt;
      if (next.phaseTimer <= 0) {
        const fireDir = dxPlayer >= 0 ? 1 : -1;
        next.dir = fireDir;
        spawnedBubbles.push({
          x: next.x + fireDir * 14,
          y: next.y - 12,
          vx: fireDir * cfg.bubbleSpeed,
          vy: Math.max(-28, Math.min(28, (dyPlayer / Math.max(40, absDx)) * 42)),
          radius: 4,
          buoyancy: -6,
          life: 2.6,
          source: 'golfinho'
        });
        next.phase = 'patrol';
        next.attackCooldown = cfg.attackCooldownS;
      }
      return { enemy: next, spawnedBubbles };
    }

    next.vx = next.dir * cfg.swimSpeed;
    next.x += next.vx * safeDt;
    next.y = next.baseY + Math.sin(next.elapsed * cfg.waveFreq) * cfg.waveAmp;

    if (next.x <= next.minX) {
      next.x = next.minX;
      next.dir = 1;
    } else if (next.x >= next.maxX) {
      next.x = next.maxX;
      next.dir = -1;
    }

    if (next.attackCooldown <= 0 && absDx <= cfg.detectRangeX) {
      next.phase = 'telegraph';
      next.phaseTimer = cfg.telegraphDurationS;
      next.dir = dxPlayer >= 0 ? 1 : -1;
    }

    return { enemy: next, spawnedBubbles };
  }

  // 3. BALEIA DOCKER — nada mais lenta e pesada, dispara salva de 3 bolhas em leque
  if (next.type === 'baleia') {
    next.attackCooldown = Math.max(0, next.attackCooldown - safeDt);

    if (next.phase === 'telegraph') {
      next.vx = 0;
      next.y = next.baseY + Math.sin(next.elapsed * cfg.waveFreq) * (cfg.waveAmp * 0.4);
      next.phaseTimer -= safeDt;
      if (next.phaseTimer <= 0) {
        const fireDir = dxPlayer >= 0 ? 1 : -1;
        next.dir = fireDir;
        const angles = [-26, 0, 26];
        for (const vySpread of angles) {
          spawnedBubbles.push({
            x: next.x + fireDir * 15,
            y: next.y - 14,
            vx: fireDir * cfg.bubbleSpeed,
            vy: vySpread,
            radius: 4,
            buoyancy: -10,
            life: 2.9,
            source: 'baleia'
          });
        }
        next.phase = 'patrol';
        next.attackCooldown = cfg.attackCooldownS;
      }
      return { enemy: next, spawnedBubbles };
    }

    next.vx = next.dir * cfg.swimSpeed;
    next.x += next.vx * safeDt;
    next.y = next.baseY + Math.sin(next.elapsed * cfg.waveFreq) * cfg.waveAmp;

    if (next.x <= next.minX) {
      next.x = next.minX;
      next.dir = 1;
    } else if (next.x >= next.maxX) {
      next.x = next.maxX;
      next.dir = -1;
    }

    if (next.attackCooldown <= 0 && absDx <= cfg.detectRangeX) {
      next.phase = 'telegraph';
      next.phaseTimer = cfg.telegraphDurationS;
      next.dir = dxPlayer >= 0 ? 1 : -1;
    }

    return { enemy: next, spawnedBubbles };
  }

  // 4. GATO GITHUB (Octocat) — patrulha nadando e faz investida rápida de tentáculos após aviso visual (!)
  if (next.type === 'gato') {
    next.attackCooldown = Math.max(0, next.attackCooldown - safeDt);

    if (next.phase === 'telegraph') {
      next.vx = 0;
      next.vy = 0;
      next.phaseTimer -= safeDt;
      if (next.phaseTimer <= 0) {
        const dist = Math.max(1, Math.hypot(dxPlayer, dyPlayer));
        next.dashVx = (dxPlayer / dist) * cfg.dashSpeed;
        next.dashVy = (dyPlayer / dist) * (cfg.dashSpeed * 0.72);
        next.dir = dxPlayer >= 0 ? 1 : -1;
        next.phase = 'dash';
        next.phaseTimer = cfg.dashDurationS;
      }
      return { enemy: next, spawnedBubbles };
    }

    if (next.phase === 'dash') {
      next.vx = next.dashVx;
      next.vy = next.dashVy;
      next.x = Math.max(next.minX - 24, Math.min(next.maxX + 24, next.x + next.vx * safeDt));
      next.y = Math.max(44, Math.min(floorY - 4, next.y + next.vy * safeDt));
      next.phaseTimer -= safeDt;
      if (next.phaseTimer <= 0) {
        next.phase = 'patrol';
        next.attackCooldown = cfg.attackCooldownS;
        next.baseY = Math.max(54, Math.min(floorY - 16, next.y));
      }
      return { enemy: next, spawnedBubbles };
    }

    next.vx = next.dir * cfg.swimSpeed;
    next.x += next.vx * safeDt;
    next.y = next.baseY + Math.sin(next.elapsed * cfg.waveFreq) * cfg.waveAmp;

    if (next.x <= next.minX) {
      next.x = next.minX;
      next.dir = 1;
    } else if (next.x >= next.maxX) {
      next.x = next.maxX;
      next.dir = -1;
    }

    if (next.attackCooldown <= 0 && absDx <= cfg.detectRangeX) {
      next.phase = 'telegraph';
      next.phaseTimer = cfg.telegraphDurationS;
      next.dir = dxPlayer >= 0 ? 1 : -1;
    }

    return { enemy: next, spawnedBubbles };
  }

  return { enemy: next, spawnedBubbles };
}
