import { describe, expect, it } from 'vitest';
import {
  activateBossLacoArena,
  BOSS_LACO_CONFIG,
  BOSS_LACO_LEVER_SPOTS,
  BOSS_LACO_PHASES,
  createBossLacoState,
  resolveBossLacoStomp,
  stepBossLaco,
  triggerBreakLever
} from '../src/logic/boss-laco-infinito.js';
import { resolveKeyProjectileHit } from '../src/logic/items.js';

describe('boss-laco-infinito — chefão aquático da fase 2-2', () => {
  it('fica invulnerável girando em infinito (∞) e rejeita teclas até ativar a alavanca break', () => {
    let boss = activateBossLacoArena(createBossLacoState({ rng: () => 0.1 }));
    expect(boss.phase).toBe(BOSS_LACO_PHASES.SPINNING);
    expect(boss.vulnerable).toBe(false);
    expect(BOSS_LACO_LEVER_SPOTS.length).toBe(4);

    const stompWhileSpinning = resolveBossLacoStomp(boss);
    expect(stompWhileSpinning.outcome).toBe('damage-player');

    const keyHit = resolveKeyProjectileHit(boss);
    expect(keyHit.ricochet).toBe(true);
    expect(keyHit.hit).toBe(false);

    const leverRes = triggerBreakLever(boss);
    expect(leverRes.triggered).toBe(true);
    boss = leverRes.state;
    expect(boss.phase).toBe(BOSS_LACO_PHASES.STUNNED);
    expect(boss.vulnerable).toBe(true);
  });

  it('leva 3 pulos certos após a alavanca break, sorteia nova plataforma a cada golpe e dá +2.000 pontos ao cair', () => {
    let boss = activateBossLacoArena(createBossLacoState({ rng: () => 0 }));
    const firstSpot = boss.leverIndex;

    // Golpe 1
    boss = triggerBreakLever(boss).state;
    const hit1 = resolveBossLacoStomp(boss, { rng: () => 0.5 });
    expect(hit1.outcome).toBe('damaged');
    expect(hit1.state.hp).toBe(2);
    expect(hit1.state.leverIndex).not.toBe(firstSpot);

    // Recupera e volta a girar
    boss = hit1.state;
    for (let i = 0; i < 20; i += 1) {
      boss = stepBossLaco(boss, 0.05, { playerX: 2560, playerY: 140 }).state;
    }
    expect(boss.phase).toBe(BOSS_LACO_PHASES.SPINNING);

    // Golpe 2
    const secondSpot = boss.leverIndex;
    boss = triggerBreakLever(boss).state;
    const hit2 = resolveBossLacoStomp(boss, { rng: () => 0.8 });
    expect(hit2.outcome).toBe('damaged');
    expect(hit2.state.hp).toBe(1);
    expect(hit2.state.leverIndex).not.toBe(secondSpot);

    // Recupera
    boss = hit2.state;
    for (let i = 0; i < 20; i += 1) {
      boss = stepBossLaco(boss, 0.05, { playerX: 2560, playerY: 140 }).state;
    }

    // Golpe 3 — derrota final
    boss = triggerBreakLever(boss).state;
    const hit3 = resolveBossLacoStomp(boss);
    expect(hit3.outcome).toBe('defeated');
    expect(hit3.points).toBe(BOSS_LACO_CONFIG.defeatPoints);
    expect(hit3.state.defeated).toBe(true);
    expect(hit3.state.phase).toBe(BOSS_LACO_PHASES.DEFEATED);
  });

  it('retoma o loop a partir da posição atual sem dar saltos bruscos de posição', () => {
    let boss = activateBossLacoArena(createBossLacoState({ rng: () => 0.2 }));
    const dt = 1 / 60;
    let maxStepDist = 0;

    // Roda 60 frames girando, pausa na alavanca, leva golpe, recupera e volta a girar
    for (let i = 0; i < 60; i += 1) {
      const prev = boss;
      boss = stepBossLaco(boss, dt, { playerX: 2560, playerY: 130 }).state;
      maxStepDist = Math.max(maxStepDist, Math.hypot(boss.x - prev.x, boss.y - prev.y));
    }

    boss = triggerBreakLever(boss).state;
    for (let i = 0; i < 20; i += 1) {
      const prev = boss;
      boss = stepBossLaco(boss, dt, { playerX: 2560, playerY: 130 }).state;
      maxStepDist = Math.max(maxStepDist, Math.hypot(boss.x - prev.x, boss.y - prev.y));
    }

    boss = resolveBossLacoStomp(boss, { rng: () => 0.7 }).state;
    for (let i = 0; i < 90; i += 1) {
      const prev = boss;
      boss = stepBossLaco(boss, dt, { playerX: 2560, playerY: 130 }).state;
      maxStepDist = Math.max(maxStepDist, Math.hypot(boss.x - prev.x, boss.y - prev.y));
    }

    // Nenhum frame pode dar salto/teleporte (> 8 px em 1/60 s)
    expect(maxStepDist).toBeLessThan(8);
  });

  it('dispara bolhas periodicamente e volta a girar se o jogador perder a janela de tontura', () => {
    let boss = activateBossLacoArena(createBossLacoState({ rng: () => 0.1 }));
    const bubbles = [];
    for (let i = 0; i < 65; i += 1) {
      const res = stepBossLaco(boss, 0.05, { playerX: 2550, playerY: 130 });
      boss = res.state;
      bubbles.push(...res.spawnedBubbles);
    }
    expect(bubbles.length).toBeGreaterThanOrEqual(3);

    boss = triggerBreakLever(boss).state;
    expect(boss.phase).toBe(BOSS_LACO_PHASES.STUNNED);
    for (let i = 0; i < 100; i += 1) {
      boss = stepBossLaco(boss, 0.05, { playerX: 2550, playerY: 130 }).state;
    }
    expect(boss.phase).toBe(BOSS_LACO_PHASES.SPINNING);
  });
});
