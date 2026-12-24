import { describe, expect, it } from 'vitest';
import {
  BLINK_HALF_PERIOD_S,
  createCombatState,
  INVINCIBILITY_DURATION_S,
  isStompCollision,
  resetCombo,
  resolvePitFall,
  resolvePlayerHit,
  resolveStompOnEnemy,
  stepInvincibility,
  STOMP_BOUNCE_VELOCITY
} from '../src/logic/combat.js';
import { createEnemyState, createItemState } from '../src/logic/items.js';

describe('combat logic', () => {
  it('derrota inimigo vulnerável ao cair por cima e aplica quique', () => {
    const stomp = isStompCollision({
      playerBottom: 106,
      playerVelocityY: 140,
      enemyTop: 100,
      enemyHeight: 16
    });
    expect(stomp).toBe(true);

    const notStompRising = isStompCollision({
      playerBottom: 106,
      playerVelocityY: -80,
      enemyTop: 100,
      enemyHeight: 16
    });
    expect(notStompRising).toBe(false);

    const combat = createCombatState();
    const enemy = createEnemyState({ id: 1, type: 'comum' });
    const res = resolveStompOnEnemy(combat, enemy);

    expect(res.outcome).toBe('defeated');
    expect(res.enemyState.defeated).toBe(true);
    expect(res.points).toBe(100);
    expect(res.bounceVelocity).toBe(STOMP_BOUNCE_VELOCITY);
  });

  it('calcula combo crescente 100/200/400/800+ e reinicia ao pousar', () => {
    let combat = createCombatState();
    let total = 0;

    const expected = [100, 200, 400, 800, 800];
    for (let i = 0; i < expected.length; i += 1) {
      const res = resolveStompOnEnemy(combat, createEnemyState({ id: i + 1, type: 'comum' }));
      expect(res.points).toBe(expected[i]);
      combat = res.combatState;
      if (i < 4) {
        total += res.points;
      }
    }

    expect(total).toBe(1500);
    expect(combat.comboCount).toBe(5);

    const landed = resetCombo(combat);
    expect(landed.comboCount).toBe(0);
    const nextRes = resolveStompOnEnemy(landed, createEnemyState({ id: 9, type: 'comum' }));
    expect(nextRes.points).toBe(100);
  });

  it('consome crachá ou tira 1 vida no contato lateral/inferior com invencibilidade de 2 s e piscada <= 3 Hz', () => {
    let combat = createCombatState({ lives: 5 });
    let items = { ...createItemState(), hasBadge: true, keyboardAmmo: 6 };

    const hitWithBadge = resolvePlayerHit(combat, items);
    expect(hitWithBadge.badgeAbsorbed).toBe(true);
    expect(hitWithBadge.lifeLost).toBe(false);
    expect(hitWithBadge.itemState.hasBadge).toBe(false);
    expect(hitWithBadge.combatState.lives).toBe(5);
    expect(hitWithBadge.combatState.invincibilityTimer).toBe(INVINCIBILITY_DURATION_S);

    // Durante a invencibilidade, novo contato é ignorado
    const ignoredHit = resolvePlayerHit(hitWithBadge.combatState, hitWithBadge.itemState);
    expect(ignoredHit.ignored).toBe(true);

    // Frequência de piscada: 1 ciclo completo = 2 * BLINK_HALF_PERIOD_S => <= 3 Hz
    const blinkHz = 1 / (2 * BLINK_HALF_PERIOD_S);
    expect(blinkHz).toBeLessThanOrEqual(3);

    // Avança 2 segundos para encerrar a invencibilidade
    combat = hitWithBadge.combatState;
    items = hitWithBadge.itemState;
    let transitions = 0;
    let lastVisible = true;
    for (let i = 0; i < 120; i += 1) {
      const step = stepInvincibility(combat, 1 / 60);
      combat = step.combatState;
      if (step.isVisible !== lastVisible) {
        transitions += 1;
        lastVisible = step.isVisible;
      }
    }
    expect(combat.invincibilityTimer).toBe(0);
    expect(transitions / 2 / 2).toBeLessThanOrEqual(3);

    // Sem crachá, primeiro golpe tira 25 HP (100 -> 75) sem perder vida ainda
    const hitWithoutBadge = resolvePlayerHit(combat, items);
    expect(hitWithoutBadge.lifeLost).toBe(false);
    expect(hitWithoutBadge.combatState.hp).toBe(75);
    expect(hitWithoutBadge.combatState.lives).toBe(5);
    expect(hitWithoutBadge.combatState.invincibilityTimer).toBe(INVINCIBILITY_DURATION_S);

    // Quando HP chega a 0 (ex.: 25 HP -> 0), perde 1 vida, perde teclado e restaura 100 HP
    const lethalHit = resolvePlayerHit(
      { ...hitWithoutBadge.combatState, hp: 25, invincibilityTimer: 0 },
      items
    );
    expect(lethalHit.lifeLost).toBe(true);
    expect(lethalHit.combatState.lives).toBe(4);
    expect(lethalHit.combatState.hp).toBe(100);
    expect(lethalHit.itemState.keyboardAmmo).toBe(0);
    expect(lethalHit.combatState.invincibilityTimer).toBe(INVINCIBILITY_DURATION_S);
  });

  it('tira 1 vida imediatamente ao cair no buraco mesmo com crachá ou invencibilidade', () => {
    const combat = {
      ...createCombatState({ lives: 3 }),
      invincibilityTimer: 1.5,
      comboCount: 2
    };
    const items = { ...createItemState(), hasBadge: true, keyboardAmmo: 8 };

    const res = resolvePitFall(combat, items);
    expect(res.lifeLost).toBe(true);
    expect(res.respawnAtStart).toBe(true);
    expect(res.stageReset).toBe(false);
    expect(res.combatState.lives).toBe(2);
    expect(res.combatState.comboCount).toBe(0);
    expect(res.itemState.keyboardAmmo).toBe(0);
  });
});
