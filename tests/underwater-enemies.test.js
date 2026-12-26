import { describe, expect, it } from 'vitest';
import {
  createUnderwaterEnemy,
  stepUnderwaterEnemy
} from '../src/logic/underwater-enemies.js';

function runSteps(enemy, seconds, context = {}) {
  const dt = 0.05;
  const steps = Math.ceil(seconds / dt);
  let cur = enemy;
  const bubbles = [];
  for (let i = 0; i < steps; i += 1) {
    const res = stepUnderwaterEnemy(cur, dt, context);
    cur = res.enemy;
    bubbles.push(...res.spawnedBubbles);
  }
  return { enemy: cur, bubbles };
}

describe('underwater-enemies — comportamento e ataques dos 4 inimigos da fase 2-2', () => {
  it('mantém o caranguejo Rust no fundo e alterna garras baixas e levantadas', () => {
    const crab = createUnderwaterEnemy({
      id: 'crab-1',
      type: 'caranguejo',
      x: 240,
      y: 150,
      minX: 200,
      maxX: 280
    });
    expect(crab.staysOnFloor).toBe(true);
    expect(crab.clawsRaised).toBe(false);

    const afterPatrol = runSteps(crab, 2.4, { playerX: 220, playerY: 150, floorY: 150 });
    expect(afterPatrol.enemy.y).toBe(150);
    expect(afterPatrol.enemy.clawsRaised).toBe(true);
    expect(afterPatrol.enemy.phase).toBe('guard');
  });

  it('faz o golfinho MySQL nadar em ondas e disparar bolha contra o jogador', () => {
    const dolphin = createUnderwaterEnemy({
      id: 'dolphin-1',
      type: 'golfinho',
      x: 400,
      y: 92,
      minX: 340,
      maxX: 460
    });
    const { enemy, bubbles } = runSteps(dolphin, 2.5, {
      playerX: 320,
      playerY: 100,
      floorY: 150
    });

    expect(enemy.y).not.toBe(150);
    expect(bubbles.length).toBeGreaterThanOrEqual(1);
    expect(bubbles[0].source).toBe('golfinho');
    expect(bubbles[0].vx).toBeLessThan(0);
  });

  it('faz a baleia Docker exigir 2 acertos e disparar salva de 3 bolhas', () => {
    const whale = createUnderwaterEnemy({
      id: 'whale-1',
      type: 'baleia',
      x: 770,
      y: 78,
      minX: 700,
      maxX: 840
    });
    expect(whale.hp).toBe(2);

    const { bubbles } = runSteps(whale, 3.0, {
      playerX: 660,
      playerY: 96,
      floorY: 150
    });

    expect(bubbles.length).toBe(3);
    expect(bubbles.every((b) => b.source === 'baleia')).toBe(true);
  });

  it('faz o gato GitHub avisar e executar investida subaquática em direção ao jogador', () => {
    const cat = createUnderwaterEnemy({
      id: 'cat-1',
      type: 'gato',
      x: 580,
      y: 95,
      minX: 520,
      maxX: 640
    });
    const { enemy: inDash } = runSteps(cat, 1.85, {
      playerX: 500,
      playerY: 120,
      floorY: 150
    });

    expect(inDash.phase).toBe('dash');
    expect(inDash.x).toBeLessThan(580);
  });
});
