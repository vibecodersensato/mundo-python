import { describe, expect, it } from 'vitest';
import {
  classifyEnemyImpact,
  createPlayerActionState,
  evaluateEdgeTeeter,
  KNOCKBACK_VX,
  KNOCKBACK_VY,
  PLAYER_ACTION_STATES,
  startPlayerAction,
  stepPlayerAction,
  TRIP_SLIDE_VX
} from '../src/logic/player-actions.js';

describe('player special actions (trip, knockback, edge teeter, celebrate)', () => {
  it('tropeça e cai de cara quando passa pelo inimigo em movimento', () => {
    const res = classifyEnemyImpact({
      playerX: 204,
      enemyX: 200,
      playerVelocityX: 150,
      facingRight: true
    });
    expect(res.action).toBe(PLAYER_ACTION_STATES.TRIP);
    expect(res.velocityX).toBe(TRIP_SLIDE_VX);
  });

  it('toma dano e é jogado para trás ao encostar de frente no inimigo', () => {
    const res = classifyEnemyImpact({
      playerX: 186,
      enemyX: 200,
      playerVelocityX: 90,
      facingRight: true
    });
    expect(res.action).toBe(PLAYER_ACTION_STATES.KNOCKBACK);
    expect(res.velocityX).toBe(-KNOCKBACK_VX);
    expect(res.velocityY).toBe(KNOCKBACK_VY);
  });

  it('desequilibra e para bem na ponta apenas uma vez por borda', () => {
    let state = createPlayerActionState();

    // Chega à ponta pela 1ª vez -> dispara teeter e marca borda usada
    const first = evaluateEdgeTeeter(state, {
      onGround: true,
      moveDir: 1,
      hasFloorUnder: true,
      hasFloorAhead: false
    });
    expect(first.triggered).toBe(true);
    expect(first.actionState.action).toBe(PLAYER_ACTION_STATES.TEETER);
    expect(first.actionState.teeterUsedForEdge).toBe(true);

    // Termina animação do desequilíbrio
    state = stepPlayerAction(first.actionState, 1.0);
    expect(state.action).toBe(PLAYER_ACTION_STATES.NORMAL);

    // Se continuar empurrando na mesma borda, não trava de novo
    const second = evaluateEdgeTeeter(state, {
      onGround: true,
      moveDir: 1,
      hasFloorUnder: true,
      hasFloorAhead: false
    });
    expect(second.triggered).toBe(false);

    // Ao recuar para piso seguro dentro do cooldown de 2s, ainda não desequilibra de novo
    const reset = evaluateEdgeTeeter(state, {
      onGround: true,
      moveDir: -1,
      hasFloorUnder: true,
      hasFloorAhead: true
    });
    expect(reset.actionState.teeterUsedForEdge).toBe(false);

    // Tentando cair de novo dentro de 2 segundos -> cai direto sem desequilibrar
    const withinCooldown = evaluateEdgeTeeter(reset.actionState, {
      onGround: true,
      moveDir: 1,
      hasFloorUnder: true,
      hasFloorAhead: false
    });
    expect(withinCooldown.triggered).toBe(false);

    // Passados mais de 2 segundos no total -> pode desequilibrar normalmente
    const afterCooldownState = stepPlayerAction(reset.actionState, 1.5);
    expect(afterCooldownState.teeterCooldownTimer).toBe(0);
    const afterCooldown = evaluateEdgeTeeter(afterCooldownState, {
      onGround: true,
      moveDir: 1,
      hasFloorUnder: true,
      hasFloorAhead: false
    });
    expect(afterCooldown.triggered).toBe(true);
  });

  it('inicia e encerra a comemoração de cumprimento vulcano após o tempo previsto', () => {
    let state = createPlayerActionState();
    state = startPlayerAction(state, PLAYER_ACTION_STATES.CELEBRATE);
    expect(state.action).toBe(PLAYER_ACTION_STATES.CELEBRATE);

    state = stepPlayerAction(state, 1.0);
    expect(state.action).toBe(PLAYER_ACTION_STATES.CELEBRATE);

    state = stepPlayerAction(state, 2.0);
    expect(state.action).toBe(PLAYER_ACTION_STATES.NORMAL);
  });

  it('não desequilibra quando a borda é baixa ou tem bloco logo na sequência', () => {
    const state = createPlayerActionState();
    const safeDrop = evaluateEdgeTeeter(state, {
      onGround: true,
      moveDir: 1,
      hasFloorUnder: true,
      hasFloorAhead: false,
      isDangerousDrop: false
    });
    expect(safeDrop.triggered).toBe(false);
    expect(safeDrop.actionState.action).toBe(PLAYER_ACTION_STATES.NORMAL);
    expect(safeDrop.actionState.teeterUsedForEdge).toBe(false);
  });
});
