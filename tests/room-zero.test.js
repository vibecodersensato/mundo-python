import { describe, expect, it } from 'vitest';
import {
  clampRoomZeroX,
  findNearestInteractable,
  getInteractHintMessage,
  HINT_IDLE_DELAY_MS,
  ROOM_ZERO_BOUNDS,
  ROOM_ZERO_INTERACTABLES,
  SOFA_REST_POSITION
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
  });

  it('retorna a dica de interação correta para cada modo de controle', () => {
    expect(getInteractHintMessage('keyboard')).toBe('Aperte ESPAÇO para interagir');
    expect(getInteractHintMessage('touch')).toBe('Aperte ▲ para interagir');
    expect(getInteractHintMessage('gamepad')).toBe('Aperte A para interagir');
    expect(HINT_IDLE_DELAY_MS).toBe(30000);
  });
});
