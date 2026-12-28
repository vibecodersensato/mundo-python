import { describe, expect, it } from 'vitest';
import {
  createStageIntroState,
  INTRO_SALUTE_DURATION_S,
  INTRO_WALK_SPEED,
  isStageIntroActive,
  shouldDeferStage11IntroMusic,
  STAGE_11_FRAMBOESA_MUSIC_DELAY_MS,
  STAGE_11_INTRO_DIALOGUE_KEY,
  STAGE_11_INTRO_DIALOGUE_LINES,
  STAGE_INTRO_PHASES,
  stepStageIntro
} from '../src/logic/stage-intro.js';

describe('stage-intro — entrada e cumprimento vulcano no início da fase', () => {
  it('começa caminhando de fora da tela para a posição inicial', () => {
    const intro = createStageIntroState({ targetX: 56 });
    expect(intro.phase).toBe(STAGE_INTRO_PHASES.WALK_IN);
    expect(intro.startX).toBeLessThan(0);
    expect(isStageIntroActive(intro)).toBe(true);

    const step = stepStageIntro(intro, 0.25, { currentX: intro.startX });
    expect(step.velocityX).toBe(INTRO_WALK_SPEED);
    expect(step.phaseChanged).toBe(false);
    expect(step.finished).toBe(false);
    expect(step.state.phase).toBe(STAGE_INTRO_PHASES.WALK_IN);
  });

  it('ao chegar no ponto inicial, faz o cumprimento vulcano e depois libera a fase', () => {
    let intro = createStageIntroState({ targetX: 56, startX: 40 });
    const arrive = stepStageIntro(intro, 0.5, { currentX: 40 });
    expect(arrive.phaseChanged).toBe(true);
    expect(arrive.finished).toBe(false);
    expect(arrive.snapX).toBe(56);
    expect(arrive.velocityX).toBe(0);
    expect(arrive.state.phase).toBe(STAGE_INTRO_PHASES.SALUTE);

    intro = arrive.state;
    const mid = stepStageIntro(intro, INTRO_SALUTE_DURATION_S / 2, { currentX: 56 });
    expect(mid.finished).toBe(false);
    expect(mid.state.phase).toBe(STAGE_INTRO_PHASES.SALUTE);
    expect(isStageIntroActive(mid.state)).toBe(true);

    const end = stepStageIntro(mid.state, INTRO_SALUTE_DURATION_S, { currentX: 56 });
    expect(end.phaseChanged).toBe(true);
    expect(end.finished).toBe(true);
    expect(end.state.phase).toBe(STAGE_INTRO_PHASES.DONE);
    expect(isStageIntroActive(end.state)).toBe(false);
  });

  it('se já começar no targetX, vai direto para o cumprimento vulcano', () => {
    const intro = createStageIntroState({ targetX: 56, startX: 56 });
    expect(intro.phase).toBe(STAGE_INTRO_PHASES.SALUTE);
    expect(isStageIntroActive(intro)).toBe(true);
  });

  it('pula o cumprimento vulcano quando skipSalute está ativo (primeira entrada na 1-1)', () => {
    const intro = createStageIntroState({ targetX: 56, startX: 40, skipSalute: true });
    expect(intro.phase).toBe(STAGE_INTRO_PHASES.WALK_IN);
    const arrive = stepStageIntro(intro, 0.5, { currentX: 40 });
    expect(arrive.phaseChanged).toBe(true);
    expect(arrive.finished).toBe(true);
    expect(arrive.state.phase).toBe(STAGE_INTRO_PHASES.DONE);
    expect(isStageIntroActive(arrive.state)).toBe(false);
  });

  it('expõe o diálogo de primeira entrada da fase 1-1 na ordem esperada', () => {
    expect(STAGE_11_INTRO_DIALOGUE_KEY).toBe('1-1:intro-dialogue');
    expect(STAGE_11_INTRO_DIALOGUE_LINES).toEqual([
      'Estranho! Parece que já estive nesse lugar antes!',
      'Estou me sentindo dentro da aula de Python',
      'Só falta cair uma framboesa dessa árvore...'
    ]);
  });

  it('adia a música da fase 1-1 somente na primeira entrada, com atraso de 500 ms após a framboesa cair', () => {
    expect(STAGE_11_FRAMBOESA_MUSIC_DELAY_MS).toBe(500);
    expect(
      shouldDeferStage11IntroMusic({
        stageId: '1-1',
        hasIntroDialogueSeen: false,
        hasFramboesaCollected: false
      })
    ).toBe(true);
    expect(
      shouldDeferStage11IntroMusic({
        stageId: '1-1',
        hasIntroDialogueSeen: true,
        hasFramboesaCollected: false
      })
    ).toBe(false);
    expect(
      shouldDeferStage11IntroMusic({
        stageId: '1-1',
        hasIntroDialogueSeen: false,
        hasFramboesaCollected: true
      })
    ).toBe(false);
    expect(
      shouldDeferStage11IntroMusic({
        stageId: '1-2',
        hasIntroDialogueSeen: false,
        hasFramboesaCollected: false
      })
    ).toBe(false);
  });
});
