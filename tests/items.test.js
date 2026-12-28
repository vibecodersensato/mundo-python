import { describe, expect, it } from 'vitest';
import {
  BADGE_HEAL_AMOUNT,
  collectItem,
  createEnemyState,
  createItemState,
  DUPLICATE_BADGE_BONUS,
  KEYBOARD_AMMO_PER_PICKUP,
  MAX_KEYBOARD_AMMO,
  resolveKeyProjectileHit,
  stepItemTimers,
  tryFireKey
} from '../src/logic/items.js';
import { resolvePlayerHit, createCombatState } from '../src/logic/combat.js';
import {
  COFFEE_DURATION_S,
  COFFEE_SPEED,
  createMovementState,
  getHorizontalSpeed,
  isCoffeeActive,
  stepCoffeeTimer
} from '../src/logic/physics.js';

describe('special items logic', () => {
  it('ativa café por 10 s a 190 px/s e reinicia duração ao coletar outro', () => {
    let movementState = createMovementState();
    const itemState = createItemState();

    const first = collectItem({ itemState, movementState }, 'cafe');
    movementState = first.movementState;
    expect(movementState.coffeeTimer).toBe(COFFEE_DURATION_S);
    expect(isCoffeeActive(movementState)).toBe(true);
    expect(getHorizontalSpeed({ isRunning: true, hasCoffee: isCoffeeActive(movementState) })).toBe(
      COFFEE_SPEED
    );

    // Passam 6 segundos
    movementState = stepCoffeeTimer(movementState, 6);
    expect(movementState.coffeeTimer).toBeCloseTo(4, 2);

    // Coleta segundo café e reinicia para 10 s
    const second = collectItem({ itemState, movementState }, 'cafe');
    expect(second.movementState.coffeeTimer).toBe(COFFEE_DURATION_S);
  });

  it('ativa proteção do crachá contra 1 golpe, recupera 15% da vida e soma 100 pontos se repetido', () => {
    const movementState = createMovementState();
    let itemState = createItemState();

    const first = collectItem({ itemState, movementState }, 'cracha');
    itemState = first.itemState;
    expect(itemState.hasBadge).toBe(true);
    expect(first.bonusPoints).toBe(0);
    expect(first.healAmount).toBe(BADGE_HEAL_AMOUNT);
    expect(first.healAmount).toBe(15);

    const second = collectItem({ itemState, movementState }, 'cracha');
    expect(second.itemState.hasBadge).toBe(true);
    expect(second.bonusPoints).toBe(DUPLICATE_BADGE_BONUS);
    expect(second.healAmount).toBe(BADGE_HEAL_AMOUNT);
  });

  it('soma 10 teclas por teclado capturado acumulando até 30 e respeita resistências de cada inimigo', () => {
    const movementState = createMovementState();
    let itemState = collectItem({ itemState: createItemState(), movementState }, 'teclado').itemState;
    expect(itemState.keyboardAmmo).toBe(KEYBOARD_AMMO_PER_PICKUP);
    expect(itemState.keyboardAmmo).toBe(10);

    // Dispara 1ª tecla
    const fire1 = tryFireKey(itemState, 0);
    expect(fire1.fired).toBe(true);
    expect(fire1.itemState.keyboardAmmo).toBe(9);

    // Não dispara se já há 1 tecla ativa em voo
    const blocked = tryFireKey(stepItemTimers(fire1.itemState, 1), 1);
    expect(blocked.fired).toBe(false);

    // Acumula +10 teclas a cada novo teclado capturado até o teto de 30
    const pickup2 = collectItem({ itemState: fire1.itemState, movementState }, 'teclado');
    expect(pickup2.itemState.keyboardAmmo).toBe(19);
    const pickup3 = collectItem({ itemState: pickup2.itemState, movementState }, 'teclado');
    expect(pickup3.itemState.keyboardAmmo).toBe(29);
    const pickup4 = collectItem({ itemState: pickup3.itemState, movementState }, 'teclado');
    expect(pickup4.itemState.keyboardAmmo).toBe(MAX_KEYBOARD_AMMO);
    expect(pickup4.itemState.keyboardAmmo).toBe(30);

    // Resistências de inimigos:
    const commonHit = resolveKeyProjectileHit(createEnemyState({ id: 1, type: 'comum' }));
    expect(commonHit.defeated).toBe(true);
    expect(commonHit.points).toBe(100);

    const elephant1 = resolveKeyProjectileHit(createEnemyState({ id: 2, type: 'elefante' }));
    expect(elephant1.hit).toBe(true);
    expect(elephant1.defeated).toBe(false);
    const elephant2 = resolveKeyProjectileHit(elephant1.enemyState);
    expect(elephant2.defeated).toBe(true);
    expect(elephant2.points).toBe(100);

    const crabUp = resolveKeyProjectileHit(
      createEnemyState({ id: 3, type: 'caranguejo', clawsRaised: true })
    );
    expect(crabUp.ricochet).toBe(true);
    expect(crabUp.defeated).toBe(false);

    const crabDown = resolveKeyProjectileHit(
      createEnemyState({ id: 4, type: 'caranguejo', clawsRaised: false })
    );
    expect(crabDown.defeated).toBe(true);

    const motherHit = resolveKeyProjectileHit(createEnemyState({ id: 5, type: 'bug-mae' }));
    expect(motherHit.defeated).toBe(true);
    expect(motherHit.spawnSmallBugs).toBe(2);
  });

  it('ricocheteia tecla sem ferir chefe e remove teclado ao perder vida', () => {
    const boss = createEnemyState({ id: 10, type: 'chefe-teste', vulnerable: true });
    const res = resolveKeyProjectileHit(boss);
    expect(res.hit).toBe(false);
    expect(res.ricochet).toBe(true);
    expect(res.defeated).toBe(false);
    expect(res.enemyState.hp).toBe(boss.hp);

    const combat = createCombatState({ lives: 5, hp: 25 });
    const items = { ...createItemState(), keyboardAmmo: 7 };
    const died = resolvePlayerHit(combat, items);
    expect(died.lifeLost).toBe(true);
    expect(died.itemState.keyboardAmmo).toBe(0);
  });
});
