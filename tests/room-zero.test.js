import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SOUND_TRACKS } from '../src/audio/sound-engine.js';
import { ASSET_BUNDLES } from '../src/logic/asset-bundles.js';
import {
  advanceDialogueState,
  clampRoomZeroX,
  COMPUTER_INTRO_DIALOGUE_PART1,
  COMPUTER_INTRO_DIALOGUE_PART2,
  COMPUTER_INTRO_POST_ZOOM_LINE,
  COMPUTER_STILL_DOWN_LINES,
  createDialogueState,
  DOOR_BLOCKED_LINES,
  findNearestInteractable,
  getInteractHintMessage,
  getYoutubeProfessorFramePosition,
  HINT_IDLE_DELAY_MS,
  nextComputerStillDownMessage,
  nextDoorBlockedMessage,
  ROOM_ZERO_BOUNDS,
  ROOM_ZERO_INTERACTABLES,
  SOFA_REST_POSITION,
  WAKEUP_DIALOGUE_LINES,
  YOUTUBE_PROFESSOR_GRID
} from '../src/logic/room-zero.js';

describe('room-zero', () => {
  it('mantém os limites horizontais fechados dentro do cômodo', () => {
    expect(clampRoomZeroX(-50)).toBe(ROOM_ZERO_BOUNDS.minX);
    expect(clampRoomZeroX(500)).toBe(ROOM_ZERO_BOUNDS.maxX);
    expect(clampRoomZeroX(160)).toBe(160);
    expect(clampRoomZeroX(Number.NaN)).toBe(ROOM_ZERO_BOUNDS.spawnX);
  });

  it('expõe os quatro objetos interativos esperados (sofá, abajour, porta e computador)', () => {
    expect(ROOM_ZERO_INTERACTABLES.map((item) => item.id)).toEqual([
      'sofa',
      'abajour',
      'porta',
      'computador'
    ]);
  });

  it('identifica o objeto mais próximo quando dentro do raio de interação', () => {
    expect(findNearestInteractable(75)?.id).toBe('sofa');
    expect(findNearestInteractable(113)?.id).toBe('abajour');
    expect(findNearestInteractable(160)?.id).toBe('porta');
    expect(findNearestInteractable(262)?.id).toBe('computador');
    expect(findNearestInteractable(130)).toBeNull();
    expect(findNearestInteractable(215)).toBeNull();
  });

  it('posiciona o descanso do sofá dentro dos limites e sobre o assento', () => {
    expect(SOFA_REST_POSITION.x).toBeGreaterThanOrEqual(ROOM_ZERO_BOUNDS.minX);
    expect(SOFA_REST_POSITION.x).toBeLessThanOrEqual(ROOM_ZERO_BOUNDS.maxX);
    expect(SOFA_REST_POSITION.y).toBeLessThan(ROOM_ZERO_BOUNDS.floorY);
    expect(ROOM_ZERO_BOUNDS.doorSpawnX).toBe(160);
  });

  it('retorna a dica de interação correta para cada modo de controle', () => {
    expect(getInteractHintMessage('keyboard')).toBe('Aperte ESPAÇO para interagir');
    expect(getInteractHintMessage('touch')).toBe('Aperte ▲ para interagir');
    expect(getInteractHintMessage('gamepad')).toBe('Aperte A para interagir');
    expect(HINT_IDLE_DELAY_MS).toBe(30000);
  });

  it('percorre corretamente os diálogos de despertar do sofá e encerra ao final', () => {
    expect(WAKEUP_DIALOGUE_LINES).toEqual([
      'Ufa! Foi só um sonho!',
      'Preciso voltar a estudar'
    ]);

    const initial = createDialogueState();
    expect(initial.active).toBe(true);
    expect(initial.index).toBe(0);
    expect(initial.lines[initial.index]).toBe('Ufa! Foi só um sonho!');

    const step1 = advanceDialogueState(initial);
    expect(step1.finished).toBe(false);
    expect(step1.state.active).toBe(true);
    expect(step1.state.index).toBe(1);
    expect(step1.state.lines[step1.state.index]).toBe('Preciso voltar a estudar');

    const step2 = advanceDialogueState(step1.state);
    expect(step2.finished).toBe(true);
    expect(step2.state.active).toBe(false);
  });

  it('cicla corretamente as 6 falas ao tentar sair pela porta antes de estudar', () => {
    expect(DOOR_BLOCKED_LINES).toEqual([
      'Nada de sair, preciso estudar',
      'Estudo em primeiro lugar',
      'Preciso continuar meu curso de Python',
      'O Python me espera',
      'O pai Gafanhoto me chama',
      'Obrigações primeiro, já pro PC!'
    ]);

    let idx = 0;
    const seen = [];
    for (let i = 0; i < DOOR_BLOCKED_LINES.length + 1; i += 1) {
      const res = nextDoorBlockedMessage(idx);
      seen.push(res.text);
      idx = res.nextIndex;
    }
    expect(seen.slice(0, 6)).toEqual(DOOR_BLOCKED_LINES);
    expect(seen[6]).toBe(DOOR_BLOCKED_LINES[0]);
  });

  it('mapeia corretamente os 24 quadros (6x4) do professor na aula do YouTube com wrap-around', () => {
    expect(YOUTUBE_PROFESSOR_GRID.totalFrames).toBe(24);
    expect(getYoutubeProfessorFramePosition(0)).toEqual({
      frame: 0,
      col: 0,
      row: 0,
      xPercent: 0,
      yPercent: 0
    });
    expect(getYoutubeProfessorFramePosition(5)).toEqual({
      frame: 5,
      col: 5,
      row: 0,
      xPercent: 100,
      yPercent: 0
    });
    expect(getYoutubeProfessorFramePosition(23)).toEqual({
      frame: 23,
      col: 5,
      row: 3,
      xPercent: 100,
      yPercent: 100
    });
    expect(getYoutubeProfessorFramePosition(24).frame).toBe(0);
  });

  it('expõe os diálogos de introdução do computador em duas partes na ordem esperada', () => {
    expect(COMPUTER_INTRO_DIALOGUE_PART1).toEqual([
      'Esse curso de Python é o máximo!',
      'Ele ensina a programar como se estivéssemos dentro de um videogame!',
      'E essa temática de jogos me incentiva muito a continuar...'
    ]);
    expect(COMPUTER_INTRO_DIALOGUE_PART2).toEqual([
      'Vixe! Travou?',
      'A Internet caiu de novo?'
    ]);
    expect(COMPUTER_INTRO_POST_ZOOM_LINE).toBe(
      'Acho que vou achar a solução lá fora...'
    );
  });

  it('cicla corretamente as 5 falas nas visitas seguintes ao computador travado', () => {
    expect(COMPUTER_STILL_DOWN_LINES).toEqual([
      'Nada ainda... Continua travado',
      'Acho que não vai voltar tão cedo...',
      'Meu Deus do céu, quando vou poder continuar?',
      'Gafanhoto dos céus, me ajuda!',
      'Acho que vou assinar outra Internet'
    ]);

    let idx = 0;
    const seen = [];
    for (let i = 0; i < COMPUTER_STILL_DOWN_LINES.length + 1; i += 1) {
      const res = nextComputerStillDownMessage(idx);
      seen.push(res.text);
      idx = res.nextIndex;
    }
    expect(seen.slice(0, 5)).toEqual(COMPUTER_STILL_DOWN_LINES);
    expect(seen[5]).toBe(COMPUTER_STILL_DOWN_LINES[0]);
  });

  it('toca a trilha fase0-casa em loop com fade-in e ajuste de volume ao vivo na Fase 0', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const sceneCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/room-zero-scene.js'),
      'utf8'
    );
    expect(sceneCode).toContain('getSoundEngine()');
    expect(sceneCode).toContain("this.audio.playMusic('fase0-casa', { loop: true, fadeInMs: 450 })");
    expect(sceneCode).toContain('this.audio?.setVolumes(');
  });

  it('encerra a trilha fase0-casa com fade-out ao sair da Fase 0', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const sceneCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/room-zero-scene.js'),
      'utf8'
    );
    expect(sceneCode).toContain("this.audio.currentTrackId === 'fase0-casa'");
    expect(sceneCode).toContain('this.audio.stopMusic({ fadeOutMs: 250 })');
  });

  it('registra fase0-casa.mp3 na SoundEngine e no pacote offline room-zero', () => {
    expect(SOUND_TRACKS['fase0-casa']).toBe('assets/audio/fase0-casa.mp3');
    expect(ASSET_BUNDLES['room-zero'].cacheOnlyUrls).toContain(
      'assets/audio/fase0-casa.mp3'
    );
  });

  it('levanta do sofa tocando guanabara-pulo direto em pe no chao e impede reentrada automatica no PC apos zoom-out', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const sceneCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/room-zero-scene.js'),
      'utf8'
    );
    const standUpMatch = sceneCode.match(/standUpFromSofa\(\)\s*\{[\s\S]*?\n {2}\}/);
    expect(standUpMatch).toBeTruthy();
    expect(standUpMatch[0]).toContain("getSoundEngine().playSfx('guanabara-pulo')");
    expect(standUpMatch[0]).toContain('ROOM_ZERO_BOUNDS.floorY');
    expect(standUpMatch[0]).not.toContain('professor-jump');

    const dialogueAdvanceMatch = sceneCode.match(/handleDialogueAdvance\(\)\s*\{[\s\S]*?\n {2}\}/);
    expect(dialogueAdvanceMatch).toBeTruthy();
    expect(dialogueAdvanceMatch[0]).toContain('this.interactionGuardUntilMs = Date.now() + 350');
    expect(dialogueAdvanceMatch[0]).toContain('this.inputManager?.releaseAll()');

    expect(sceneCode).toContain('Date.now() >= this.interactionGuardUntilMs');
  });
});
