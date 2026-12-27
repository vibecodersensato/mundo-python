import { describe, expect, it } from 'vitest';
import {
  advanceChaseRound,
  CHASE_CAST,
  createChaseSequenceState,
  getLatestUnlockedStageNode,
  getStartPromptMessage,
  resolveStartDestination,
  resolveTripStartPlan,
  START_SCREEN_COPYRIGHT,
  stepChaseActors
} from '../src/logic/start-screen.js';

describe('start-screen logic', () => {
  it('expõe o texto oficial de copyright de 2026', () => {
    expect(START_SCREEN_COPYRIGHT).toBe('© 2026 Curso em Vídeo Games');
  });

  it('adapta a mensagem de início conforme o controle ativo', () => {
    expect(getStartPromptMessage('keyboard')).toBe('Pressione ESPAÇO para começar');
    expect(getStartPromptMessage('touch')).toBe('Toque na tela para continuar');
    expect(getStartPromptMessage('gamepad')).toBe('Pressione A para começar');
    expect(getStartPromptMessage('desconhecido')).toBe('Pressione ESPAÇO para começar');
  });

  it('alterna rodadas entre perseguir e fugir invertendo a direção e trocando de personagem', () => {
    const round0 = createChaseSequenceState({ width: 320 });
    expect(round0.professorChases).toBe(true);
    expect(round0.direction).toBe(-1);
    expect(round0.characterKey).toBe(CHASE_CAST[0]);
    // Professor correndo atrás (da direita para a esquerda): personagem na frente (x menor)
    expect(round0.characterX).toBeLessThan(round0.professorX);

    const round1 = advanceChaseRound(round0, { width: 320 });
    expect(round1.professorChases).toBe(false);
    expect(round1.direction).toBe(1);
    expect(round1.characterKey).toBe(CHASE_CAST[1]);
    // Professor fugindo (da esquerda para a direita): professor na frente (x maior)
    expect(round1.professorX).toBeGreaterThan(round1.characterX);

    const round2 = advanceChaseRound(round1, { width: 320 });
    expect(round2.professorChases).toBe(true);
    expect(round2.direction).toBe(-1);
    expect(round2.characterKey).toBe(CHASE_CAST[2]);
  });

  it('avança os corredores pela tela e inicia a próxima rodada ao saírem do palco', () => {
    let state = createChaseSequenceState({ width: 320 });
    let changed = false;

    for (let i = 0; i < 80; i += 1) {
      const res = stepChaseActors(state, 0.08, { width: 320, comfortMode: false });
      state = res.state;
      if (res.roundChanged) {
        changed = true;
        break;
      }
    }

    expect(changed).toBe(true);
    expect(state.roundIndex).toBe(1);
    expect(state.professorChases).toBe(false);
  });

  it('reduz a velocidade da corrida no modo conforto visual', () => {
    const start = createChaseSequenceState({ width: 320 });
    const normal = stepChaseActors(start, 0.1, { width: 320, comfortMode: false });
    const comfort = stepChaseActors(start, 0.1, { width: 320, comfortMode: true });

    expect(Math.abs(comfort.state.professorX - start.professorX)).toBeLessThan(
      Math.abs(normal.state.professorX - start.professorX)
    );
  });

  it('faz o professor tropeçar no lugar se já estiver visível na tela', () => {
    const plan = resolveTripStartPlan(150, 1, { width: 320 });
    expect(plan.needsEntry).toBe(false);
    expect(plan.startX).toBe(150);
    expect(plan.tripX).toBe(150);
    expect(plan.direction).toBe(1);
  });

  it('faz o professor entrar pela borda mais próxima antes de cair se estiver fora da tela', () => {
    const fromLeft = resolveTripStartPlan(-30, -1, { width: 320 });
    expect(fromLeft.needsEntry).toBe(true);
    expect(fromLeft.startX).toBeLessThan(0);
    expect(fromLeft.tripX).toBeGreaterThan(0);
    expect(fromLeft.direction).toBe(1);

    const fromRight = resolveTripStartPlan(355, 1, { width: 320 });
    expect(fromRight.needsEntry).toBe(true);
    expect(fromRight.startX).toBeGreaterThan(320);
    expect(fromRight.tripX).toBeLessThan(320);
    expect(fromRight.direction).toBe(-1);
  });

  it('leva um jogo novo para a Fase 0 dormindo no sofá e um jogo já iniciado para o mapa na última fase liberada', () => {
    expect(
      resolveStartDestination({ computerInternetDown: false }, { completedStages: {} })
    ).toEqual({
      sceneKey: 'RoomZeroScene',
      data: { irisOpen: true, startSleepingOnSofa: true }
    });

    expect(
      resolveStartDestination({ computerInternetDown: true }, { completedStages: {} })
    ).toEqual({
      sceneKey: 'WorldMapScene',
      data: { node: 1, irisOpen: true }
    });

    expect(
      resolveStartDestination(
        { computerInternetDown: true },
        { completedStages: { '1-1': { bestScore: 1000 }, '1-2': { bestScore: 2000 } } }
      )
    ).toEqual({
      sceneKey: 'WorldMapScene',
      data: { node: 3, irisOpen: true }
    });

    expect(
      getLatestUnlockedStageNode({
        '1-1': {},
        '1-2': {},
        '2-1': {}
      })
    ).toBe(4);
  });
});
