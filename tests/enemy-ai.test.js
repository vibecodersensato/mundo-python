import { describe, expect, it } from 'vitest';
import {
  canEnemyChase,
  ENEMY_ATTACK_PATTERNS,
  evaluateEnemyAttackAction,
  getEnemyAttackPattern,
  stepEnemyAi
} from '../src/logic/enemy-ai.js';

describe('enemy-ai', () => {
  it('patrulha dentro do alcance quando o jogador está longe', () => {
    const res = stepEnemyAi({
      enemyType: 'comum',
      enemyX: 100,
      enemyY: 160,
      originX: 150,
      patrolRange: 48,
      baseSpeed: 36,
      dir: -1,
      chasing: false,
      playerX: 400,
      playerY: 160
    });

    expect(res.chasing).toBe(false);
    expect(res.dir).toBe(1);
    expect(res.velocityX).toBe(36);
  });

  it('entra em perseguição mais rápida quando o jogador está no campo de visão frontal', () => {
    const res = stepEnemyAi({
      enemyType: 'comum',
      enemyX: 250,
      enemyY: 160,
      originX: 100,
      patrolRange: 48,
      baseSpeed: 36,
      dir: 1,
      chasing: false,
      playerX: 330,
      playerY: 160
    });

    expect(res.chasing).toBe(true);
    expect(res.dir).toBe(1);
    expect(res.speed).toBeGreaterThan(36);
    expect(res.velocityX).toBe(res.speed);
  });

  it('não inicia perseguição se o inimigo estiver de costas para o jogador', () => {
    const res = stepEnemyAi({
      enemyType: 'comum',
      enemyX: 250,
      enemyY: 160,
      originX: 250,
      patrolRange: 48,
      baseSpeed: 36,
      dir: -1,
      chasing: false,
      playerX: 330,
      playerY: 160
    });

    expect(res.chasing).toBe(false);
    expect(res.dir).toBe(-1);
    expect(res.speed).toBe(36);
  });

  it('não detecta jogador em plataforma fora do campo vertical de visão', () => {
    const res = stepEnemyAi({
      enemyType: 'comum',
      enemyX: 250,
      enemyY: 160,
      originX: 250,
      patrolRange: 48,
      baseSpeed: 36,
      dir: 1,
      chasing: false,
      playerX: 310,
      playerY: 112
    });

    expect(res.chasing).toBe(false);
  });

  it('não persegue chefe nem janela pop-up', () => {
    expect(canEnemyChase('chefe-teste')).toBe(false);
    expect(canEnemyChase('popup')).toBe(false);
    expect(canEnemyChase('comum')).toBe(true);
    expect(canEnemyChase('bug-mae')).toBe(true);
  });

  it('mantém perseguição até o jogador sair da distância de perda de foco', () => {
    const res = stepEnemyAi({
      enemyType: 'elefante',
      enemyX: 100,
      enemyY: 160,
      originX: 100,
      patrolRange: 48,
      baseSpeed: 28,
      dir: 1,
      chasing: true,
      playerX: 250,
      playerY: 160
    });

    expect(res.chasing).toBe(true);
    expect(res.dir).toBe(1);
  });

  it('vira para trás na beira do penhasco quando está em patrulha sem exclamação', () => {
    const res = stepEnemyAi({
      enemyType: 'comum',
      enemyX: 100,
      enemyY: 160,
      originX: 100,
      patrolRange: 48,
      baseSpeed: 36,
      dir: 1,
      chasing: false,
      hasFloorAhead: false,
      playerX: 400,
      playerY: 160
    });

    expect(res.chasing).toBe(false);
    expect(res.dir).toBe(-1);
    expect(res.velocityX).toBe(-36);
  });

  it('pode cair da beira do penhasco quando está no modo de ataque com exclamação', () => {
    const res = stepEnemyAi({
      enemyType: 'comum',
      enemyX: 100,
      enemyY: 160,
      originX: 100,
      patrolRange: 48,
      baseSpeed: 36,
      dir: 1,
      chasing: true,
      hasFloorAhead: false,
      playerX: 150,
      playerY: 160
    });

    expect(res.chasing).toBe(true);
    expect(res.dir).toBe(1);
    expect(res.velocityX).toBeGreaterThan(36);
  });

  it('atribui exatamente um padrão de ataque por inimigo comum', () => {
    const validKinds = ['dash', 'jump', 'shoot'];
    for (const pattern of Object.values(ENEMY_ATTACK_PATTERNS)) {
      expect(validKinds).toContain(pattern.kind);
    }
    expect(getEnemyAttackPattern({ textureKey: 'personagem-bug-software' })?.kind).toBe('dash');
    expect(getEnemyAttackPattern({ textureKey: 'personagem-elefante-php' })?.kind).toBe('dash');
    expect(getEnemyAttackPattern({ textureKey: 'personagem-gopher-go' })?.kind).toBe('jump');
    expect(getEnemyAttackPattern({ textureKey: 'personagem-cobra-azul-python' })?.kind).toBe('jump');
    expect(getEnemyAttackPattern({ textureKey: 'personagem-pato-borracha' })?.kind).toBe('jump');
    expect(getEnemyAttackPattern({ textureKey: 'personagem-cobra-amarela-python' })?.kind).toBe('shoot');
  });

  it('salto e tiro só disparam quando o inimigo está olhando para o jogador e fora de cooldown', () => {
    // De costas: não dispara
    const backTurned = evaluateEnemyAttackAction({
      textureKey: 'personagem-cobra-amarela-python',
      enemyX: 200,
      enemyY: 160,
      dir: -1,
      playerX: 280,
      playerY: 160
    });
    expect(backTurned.inFov).toBe(false);
    expect(backTurned.shouldShoot).toBe(false);

    // De frente: dispara 1 tiro
    const facingShot = evaluateEnemyAttackAction({
      textureKey: 'personagem-cobra-amarela-python',
      enemyX: 200,
      enemyY: 160,
      dir: 1,
      playerX: 280,
      playerY: 160
    });
    expect(facingShot.inFov).toBe(true);
    expect(facingShot.shouldShoot).toBe(true);
    expect(facingShot.nextCooldown).toBeGreaterThan(0);

    // Gopher de frente no chão: salta
    const gopherJump = evaluateEnemyAttackAction({
      textureKey: 'personagem-gopher-go',
      enemyX: 200,
      enemyY: 160,
      dir: 1,
      playerX: 260,
      playerY: 160,
      onGround: true
    });
    expect(gopherJump.shouldJump).toBe(true);
    expect(gopherJump.shouldShoot).toBe(false);

    // Gopher entra em modo agressivo (!) mas não acelera (apenas salta)
    const gopherMove = stepEnemyAi({
      textureKey: 'personagem-gopher-go',
      enemyX: 200,
      enemyY: 160,
      originX: 200,
      baseSpeed: 36,
      dir: 1,
      playerX: 260,
      playerY: 160
    });
    expect(gopherMove.chasing).toBe(true);
    expect(gopherMove.speed).toBe(36);
  });
});
