import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ASSET_BUNDLES } from '../src/logic/asset-bundles.js';
import { CREDITS_ENTRIES } from '../src/logic/credits-catalog.js';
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

  it('configura trilha de abertura em loop com pré-tela JOGAR e pausa por foco na Tela de Start', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const preloadCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/preload-scene.js'),
      'utf8'
    );
    const sceneCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/start-screen-scene.js'),
      'utf8'
    );
    expect(preloadCode).toContain('▶ JOGAR');
    expect(preloadCode).toContain("new Audio('assets/audio/abertura.mp3')");
    expect(sceneCode).toContain("new Audio('assets/audio/abertura.mp3')");
    expect(sceneCode).toContain('this.prefs?.volumeMusica');
    expect(sceneCode).toContain('music.loop = true');
    expect(sceneCode).toContain('visibilitychange');
    expect(sceneCode).toContain('this.openingMusic.pause()');
  });

  it('corta a trilha de abertura ao iniciar e toca o efeito sonoro de queda do professor', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const sceneCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/start-screen-scene.js'),
      'utf8'
    );
    expect(sceneCode).toContain("new Audio('assets/audio/guanabara-queda.mp3')");
    const stopIdx = sceneCode.indexOf('this.stopOpeningMusic()');
    const fallIdx = sceneCode.indexOf('this.playFallSfx()');
    expect(stopIdx).toBeGreaterThan(-1);
    expect(fallIdx).toBeGreaterThan(stopIdx);
    expect(sceneCode).toContain('this.prefs?.volumeEfeitos');
  });

  it('pré-carrega abertura.mp3 e guanabara-queda.mp3 no pacote critical e credita a trilha sonora', () => {
    const criticalAudio = ASSET_BUNDLES.critical.assets.filter((a) => a.type === 'audio');
    expect(criticalAudio).toEqual([
      { type: 'audio', key: 'bgm-abertura', path: 'assets/audio/abertura.mp3' },
      { type: 'audio', key: 'sfx-guanabara-queda', path: 'assets/audio/guanabara-queda.mp3' }
    ]);

    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const bundleLoaderCode = fs.readFileSync(
      path.join(appRoot, 'src/objects/bundle-loader.js'),
      'utf8'
    );
    expect(bundleLoaderCode).toContain("item.type === 'audio'");
    expect(bundleLoaderCode).toContain('scene.load.audio(item.key, item.path)');

    const soundtrackCredit = CREDITS_ENTRIES.find((c) => c.item === 'Trilha sonora 8 bits');
    expect(soundtrackCredit).toBeDefined();
    expect(soundtrackCredit.author).toContain('Suno AI');
    expect(soundtrackCredit.license).toBeTruthy();
  });
});
