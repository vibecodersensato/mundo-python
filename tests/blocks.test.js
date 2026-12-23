import { describe, expect, it } from 'vitest';
import {
  BLOCK_TYPES,
  COMMON_BLOCK_POINTS,
  createBlockState,
  resolveBlockHit,
  selectHitBlock
} from '../src/logic/blocks.js';

describe('blocks — quebra de bloco comum e ativação de bloco de entrada', () => {
  it('bloco comum quebra e soma 10 pontos', () => {
    const block = createBlockState({ id: 'b1', type: BLOCK_TYPES.COMMON, centerX: 40 });
    const result = resolveBlockHit(block);

    expect(result.action).toBe('break');
    expect(result.points).toBe(COMMON_BLOCK_POINTS);
    expect(result.block.broken).toBe(true);
  });

  it('bloco de entrada libera conteúdo e vira bloco fixo', () => {
    const promptBlock = createBlockState({
      id: 'p1',
      type: BLOCK_TYPES.PROMPT,
      centerX: 72,
      content: 'cafe'
    });
    const result = resolveBlockHit(promptBlock);

    expect(result.action).toBe('spawn');
    expect(result.content).toBe('cafe');
    expect(result.points).toBe(0);
    expect(result.block.type).toBe(BLOCK_TYPES.FIXED);
    expect(result.block.activated).toBe(true);
  });

  it('na junção entre dois blocos, apenas o mais próximo do centro da cabeça ativa ou quebra', () => {
    const leftBlock = createBlockState({ id: 'left', type: BLOCK_TYPES.COMMON, centerX: 104 });
    const rightBlock = createBlockState({ id: 'right', type: BLOCK_TYPES.PROMPT, centerX: 120 });

    const hitCloserLeft = selectHitBlock(110, [leftBlock, rightBlock]);
    expect(hitCloserLeft.id).toBe('left');

    const hitCloserRight = selectHitBlock(114, [leftBlock, rightBlock]);
    expect(hitCloserRight.id).toBe('right');

    // Empate exato na divisa: desempate determinístico escolhe apenas 1 bloco (esquerda)
    const exactTie = selectHitBlock(112, [rightBlock, leftBlock]);
    expect(exactTie.id).toBe('left');
  });

  it('bloco de entrada já fixo não reativa nem quebra em nova cabeçada', () => {
    const promptBlock = createBlockState({
      id: 'p2',
      type: BLOCK_TYPES.PROMPT,
      centerX: 88,
      content: 'linha'
    });
    const firstHit = resolveBlockHit(promptBlock);
    const secondHit = resolveBlockHit(firstHit.block);

    expect(secondHit.action).toBe('none');
    expect(secondHit.content).toBeNull();
    expect(secondHit.points).toBe(0);
    expect(secondHit.block.type).toBe(BLOCK_TYPES.FIXED);
    expect(secondHit.block.broken).toBe(false);
  });
});
