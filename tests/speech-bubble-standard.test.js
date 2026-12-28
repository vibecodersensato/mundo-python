import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  computeFirstPersonBubbleRect,
  createDialogueInputTracker,
  hasDialogueAdvanceInput,
  isDialogueAdvanceKeyCode
} from '../src/logic/dialogue-standard.js';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('padrão global dos balões de diálogo', () => {
  it('aponta a pontinha para a cabeça em 3ª pessoa e cresce dinamicamente com som 8-bits', () => {
    const bubbleCode = fs.readFileSync(
      path.join(appRoot, 'src/ui/speech-bubble.js'),
      'utf8'
    );
    expect(bubbleCode).toContain('width: fit-content;');
    expect(bubbleCode).toContain('min-width: 72px;');
    expect(bubbleCode).toContain('playDialogueBlip');
    expect(bubbleCode).toContain('this.tailEl.style.display = \'block\'');
    expect(bubbleCode).toContain('this.syncPosition()');

    const worldMapCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/world-map-scene.js'),
      'utf8'
    );
    expect(worldMapCode).toContain('onAdvanceRequest: () => this.handleDialogueAdvance()');
    expect(worldMapCode).toContain('getSpeechBubbleAnchor()');
  });

  it('posiciona balões de 1ª pessoa sem pontinha no quarto inferior da tela do jogo', () => {
    // Desktop 1280x720
    const desktop = computeFirstPersonBubbleRect({
      left: 0,
      top: 0,
      width: 1280,
      height: 720
    });
    expect(desktop.left).toBe(640);
    expect(desktop.top).toBeGreaterThanOrEqual(540);
    expect(desktop.top).toBeLessThanOrEqual(720);
    expect(desktop.maxWidth).toBeLessThanOrEqual(520);

    // Celular retrato: tela do jogo no topo (0..220px de um aparelho de 844px)
    const portraitGame = computeFirstPersonBubbleRect({
      left: 0,
      top: 0,
      width: 390,
      height: 220
    });
    expect(portraitGame.left).toBe(195);
    // Fica dentro do quarto inferior da TELA DO JOGO (165..220), nunca no rodapé do aparelho (844)
    expect(portraitGame.top).toBeGreaterThanOrEqual(165);
    expect(portraitGame.top).toBeLessThanOrEqual(220);
    expect(portraitGame.maxWidth).toBeLessThanOrEqual(370);

    // Paisagem com barras laterais (canvas 640x360 centralizado em 844x390)
    const landscapeGame = computeFirstPersonBubbleRect({
      left: 102,
      top: 15,
      width: 640,
      height: 360
    });
    expect(landscapeGame.left).toBe(422);
    expect(landscapeGame.top).toBeGreaterThanOrEqual(15 + 270);
    expect(landscapeGame.top).toBeLessThanOrEqual(375);

    const bubbleCode = fs.readFileSync(
      path.join(appRoot, 'src/ui/speech-bubble.js'),
      'utf8'
    );
    expect(bubbleCode).toContain('positionInGameLowerQuarter');
    expect(bubbleCode).toContain("this.tailEl.style.display = 'none'");

    const roomZeroCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/room-zero-scene.js'),
      'utf8'
    );
    expect(roomZeroCode).toContain("this.dialogueMode === 'bottom'");
    expect(roomZeroCode).toContain('this.speechBubble.syncPosition()');
  });

  it('avança diálogo com qualquer tecla ou controle do jogo (direcionais, ação e secundário) exceto pausa', () => {
    for (const code of [
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'KeyA',
      'KeyD',
      'KeyW',
      'KeyS',
      'Space',
      'Enter',
      'KeyZ',
      'KeyX',
      'KeyJ',
      'KeyK',
      'Digit1'
    ]) {
      expect(isDialogueAdvanceKeyCode(code), `Deveria aceitar ${code}`).toBe(true);
    }

    for (const blocked of ['Escape', 'Tab', 'F5', 'MetaLeft', 'ControlLeft', 'AltLeft', '']) {
      expect(isDialogueAdvanceKeyCode(blocked), `Deveria bloquear ${blocked}`).toBe(false);
    }

    // Borda de subida impede disparo repetido enquanto tecla permanece segurada
    const tracker = createDialogueInputTracker();
    expect(hasDialogueAdvanceInput({ left: true }, tracker)).toBe(false);
    expect(hasDialogueAdvanceInput({ left: false }, tracker)).toBe(false);
    expect(hasDialogueAdvanceInput({ left: true }, tracker)).toBe(true);
    expect(hasDialogueAdvanceInput({ left: true }, tracker)).toBe(false);
    expect(hasDialogueAdvanceInput({ left: false }, tracker)).toBe(false);
    expect(hasDialogueAdvanceInput({ run: true }, tracker)).toBe(true);
    expect(hasDialogueAdvanceInput({ run: false, fireJustPressed: true }, tracker)).toBe(true);
    expect(hasDialogueAdvanceInput({ jumpJustPressed: true }, tracker)).toBe(true);

    for (const sceneFile of [
      'src/scenes/world-map-scene.js',
      'src/scenes/room-zero-scene.js',
      'src/scenes/test-stage-scene.js',
      'src/scenes/under-construction-scene.js'
    ]) {
      const code = fs.readFileSync(path.join(appRoot, sceneFile), 'utf8');
      expect(code, `${sceneFile} deve usar hasDialogueAdvanceInput`).toContain(
        'hasDialogueAdvanceInput'
      );
    }
  });

  it('congela e retoma o balão durante a pausa sem perder progresso nem avançar com Esc', () => {
    const bubbleCode = fs.readFileSync(
      path.join(appRoot, 'src/ui/speech-bubble.js'),
      'utf8'
    );
    expect(bubbleCode).toContain('if (!this.isOpen || this.isPaused || event.repeat)');
    expect(bubbleCode).toContain('setPaused(paused)');
    expect(bubbleCode).toContain('this.stopTypewriter()');
    expect(bubbleCode).toContain('this.startTypewriter()');
  });
});
