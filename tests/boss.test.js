import { describe, expect, it } from 'vitest';
import {
  applySyntaxBossStomp,
  BOSS_ARENA_HALF_WIDTH,
  BOSS_CHASE_SPEED,
  BOSS_DEFEAT_POINTS,
  BOSS_STATES,
  computeBossArenaBounds,
  createSyntaxBossState,
  isSyntaxBossVulnerable,
  stepBossChase,
  stepSyntaxBoss
} from '../src/logic/boss.js';

describe('syntax error boss logic', () => {
  it('alterna fechado -> abrindo -> aberto -> fechado e só sofre dano quando aberto', () => {
    let boss = createSyntaxBossState();
    expect(boss.phase).toBe(BOSS_STATES.CLOSED);
    expect(isSyntaxBossVulnerable(boss)).toBe(false);

    // Fechado fere o professor
    expect(applySyntaxBossStomp(boss).outcome).toBe('damage-player');

    // Avança até abrindo e depois aberto
    boss = stepSyntaxBoss(boss, 3.0);
    expect(boss.phase).toBe(BOSS_STATES.OPENING);
    expect(isSyntaxBossVulnerable(boss)).toBe(false);

    boss = stepSyntaxBoss(boss, 1.0);
    expect(boss.phase).toBe(BOSS_STATES.OPEN);
    expect(isSyntaxBossVulnerable(boss)).toBe(true);

    // 1º golpe certo -> entra em atingido (2 HP restantes)
    const hit1 = applySyntaxBossStomp(boss);
    expect(hit1.outcome).toBe('hit');
    expect(hit1.bossState.hp).toBe(2);
    expect(hit1.bossState.phase).toBe(BOSS_STATES.HIT);

    // Volta para fechado e reabre para 2º e 3º golpes
    boss = stepSyntaxBoss(hit1.bossState, 1.0);
    expect(boss.phase).toBe(BOSS_STATES.CLOSED);
    boss = stepSyntaxBoss(stepSyntaxBoss(boss, 3.0), 1.0);
    const hit2 = applySyntaxBossStomp(boss);
    expect(hit2.outcome).toBe('hit');
    expect(hit2.bossState.hp).toBe(1);

    boss = stepSyntaxBoss(stepSyntaxBoss(stepSyntaxBoss(hit2.bossState, 1.0), 3.0), 1.0);
    const hit3 = applySyntaxBossStomp(boss);
    expect(hit3.outcome).toBe('defeated');
    expect(hit3.points).toBe(BOSS_DEFEAT_POINTS);
    expect(hit3.spawnStar).toBe(true);
    expect(hit3.bossState.defeated).toBe(true);
  });

  it('persegue agressivamente o jogador quando fechado e calcula os limites invisíveis da arena', () => {
    const bounds = computeBossArenaBounds(2968);
    expect(bounds.left).toBe(2968 - BOSS_ARENA_HALF_WIDTH);
    expect(bounds.right).toBe(2968 + BOSS_ARENA_HALF_WIDTH);

    const cliffBounds = computeBossArenaBounds(2968, {
      hasSolidFloorAt: (x) => x >= 2688,
      worldWidth: 3200
    });
    expect(cliffBounds.left).toBe(2696);
    expect(cliffBounds.right).toBe(3188);

    const chaseRight = stepBossChase({
      bossX: 2960,
      originX: 2968,
      playerX: 3040,
      phase: BOSS_STATES.CLOSED,
      dir: -1,
      baseSpeed: 22
    });
    expect(chaseRight.chasing).toBe(true);
    expect(chaseRight.dir).toBe(1);
    expect(chaseRight.velocityX).toBe(BOSS_CHASE_SPEED);

    const idleOpen = stepBossChase({
      bossX: 2960,
      originX: 2968,
      playerX: 3040,
      phase: BOSS_STATES.OPEN,
      dir: 1,
      baseSpeed: 22
    });
    expect(idleOpen.chasing).toBe(false);
    expect(idleOpen.velocityX).toBe(0);
  });
});
