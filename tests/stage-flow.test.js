import { describe, expect, it } from 'vitest';
import {
  activateCheckpoint,
  calculateStageScore,
  collectCodeLines,
  createStageFlowState,
  getActiveRespawnPosition,
  INITIAL_LIVES,
  MAX_LIVES,
  recordDefeatedEnemy,
  respawnAtCheckpoint,
  STAGE_DURATION_S,
  stepCountdown
} from '../src/logic/stage-flow.js';

describe('stage flow, lives, code lines and scoring logic', () => {
  it('inicia com 300 segundos, 5 vidas e 0 linhas de código', () => {
    const state = createStageFlowState({ x: 48, y: 144 });
    expect(state.remainingSeconds).toBe(STAGE_DURATION_S);
    expect(state.lives).toBe(INITIAL_LIVES);
    expect(state.codeLines).toBe(0);
    expect(getActiveRespawnPosition(state)).toEqual({ x: 48, y: 144 });
  });

  it('ativa o ponto de retorno e evita pontuar novamente inimigo já derrotado', () => {
    let state = createStageFlowState({ x: 48, y: 144 });

    const firstKill = recordDefeatedEnemy(state, 10, 100);
    expect(firstKill.pointsAdded).toBe(100);
    state = firstKill.state;

    const cp = activateCheckpoint(state, { x: 1552, y: 144 });
    expect(cp.activated).toBe(true);
    state = cp.state;
    expect(getActiveRespawnPosition(state)).toEqual({ x: 1552, y: 144 });

    // Reaparece com cronômetro restaurado e histórico preservado
    state = respawnAtCheckpoint(state);
    expect(state.remainingSeconds).toBe(STAGE_DURATION_S);

    const repeatedKill = recordDefeatedEnemy(state, 10, 100);
    expect(repeatedKill.alreadyDefeated).toBe(true);
    expect(repeatedKill.pointsAdded).toBe(0);
  });

  it('detecta tempo esgotado ao chegar em 0 e reinicia em 300s ao retornar', () => {
    let state = createStageFlowState({ x: 48, y: 144 });
    const mid = stepCountdown(state, 120);
    expect(mid.timeExpired).toBe(false);
    expect(mid.state.remainingSeconds).toBe(180);

    const expired = stepCountdown(mid.state, 200);
    expect(expired.timeExpired).toBe(true);
    expect(expired.state.remainingSeconds).toBe(0);

    const afterRespawn = respawnAtCheckpoint(expired.state);
    expect(afterRespawn.remainingSeconds).toBe(STAGE_DURATION_S);
  });

  it('converte 100 linhas em +1 vida mantendo excedente e respeitando teto de 9', () => {
    let state = { ...createStageFlowState(), lives: 5, codeLines: 90 };
    const result = collectCodeLines(state, 40);
    expect(result.gainedLives).toBe(1);
    expect(result.pointsAdded).toBe(400);
    expect(result.state.lives).toBe(6);
    expect(result.state.codeLines).toBe(30);

    // No teto de 9 vidas, continua somando pontos e girando o contador de linhas
    state = { ...result.state, lives: MAX_LIVES, codeLines: 95 };
    const capped = collectCodeLines(state, 10);
    expect(capped.gainedLives).toBe(0);
    expect(capped.state.lives).toBe(MAX_LIVES);
    expect(capped.state.codeLines).toBe(5);
    expect(capped.pointsAdded).toBe(100);
  });

  it('calcula placar final exato incluindo bônus de tempo', () => {
    // 180s gastos -> 120s restantes (1200 bônus)
    // 42 linhas (420) + 2 pendrives (1000) + 6 blocos (60) + 5 inimigos separados (500) = 3180
    const score = calculateStageScore({
      codeLinesCount: 42,
      blocksBroken: 6,
      enemiesPoints: 500,
      pendrivesCollected: 2,
      bossDefeated: false,
      remainingSeconds: 120
    });

    expect(score.codeLinesPoints).toBe(420);
    expect(score.blocksPoints).toBe(60);
    expect(score.enemiesPoints).toBe(500);
    expect(score.pendrivesPoints).toBe(1000);
    expect(score.bossPoints).toBe(0);
    expect(score.timeBonusPoints).toBe(1200);
    expect(score.total).toBe(3180);
  });
});
