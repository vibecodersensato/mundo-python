import { describe, expect, it } from 'vitest';
import {
  canEnterUnderConstructionStage,
  createRunnerState,
  getConstructionContentForStage,
  getMinimumObstacleGapPx,
  getUnderConstructionStageForNode,
  isUnderConstructionStage,
  loadRunnerBestScore,
  OPEN_SOURCE_REPO_URL,
  RUNNER_BASE_SPEED,
  RUNNER_COLLECTIBLE_POINTS,
  RUNNER_GROUND_Y,
  RUNNER_PLAYER_X,
  RUNNER_STORAGE_KEY,
  saveRunnerBestScore,
  stepRunnerState,
  UNDER_CONSTRUCTION_STAGES
} from '../src/logic/under-construction.js';
import {
  createDefaultPlayerState,
  loadGlobalPlayerState,
  saveGlobalPlayerState
} from '../src/logic/player-state.js';
import { createDefaultSave, loadSave, SAVE_STORAGE_KEY } from '../src/logic/save-storage.js';
import { LCD_COLS, LCD_ROWS, LCD_SPRITES } from '../src/ui/tamagotchi-overlay.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    keys() {
      return Array.from(map.keys());
    }
  };
}

describe('Fase em Construcao e Minigame Corrida Infinita', () => {
  it('permite entrada em 3-1 a 4-2 quando liberada no mapa ou em devMode', () => {
    for (const stageId of UNDER_CONSTRUCTION_STAGES) {
      expect(isUnderConstructionStage(stageId)).toBe(true);
      expect(canEnterUnderConstructionStage(stageId, { devMode: true })).toBe(true);
      expect(canEnterUnderConstructionStage(stageId, { devMode: false, unlocked: true })).toBe(true);
    }
    expect(getUnderConstructionStageForNode(5)).toBe('3-1');
    expect(getUnderConstructionStageForNode(6)).toBe('3-2');
    expect(getUnderConstructionStageForNode(7)).toBe('4-1');
    expect(getUnderConstructionStageForNode(8)).toBe('4-2');
    expect(canEnterUnderConstructionStage('1-1', { devMode: true, unlocked: true })).toBe(false);
  });

  it('bloqueia entrada em 3-1 a 4-2 quando bloqueada no mapa e devMode desligado', () => {
    for (const stageId of UNDER_CONSTRUCTION_STAGES) {
      expect(canEnterUnderConstructionStage(stageId, { devMode: false, unlocked: false })).toBe(false);
      expect(canEnterUnderConstructionStage(stageId, { devMode: false })).toBe(false);
      expect(canEnterUnderConstructionStage(stageId)).toBe(false);
    }
  });

  it('fornece falas tematicas distintas por mundo e link open source para 3-1 a 4-2', () => {
    const contents = UNDER_CONSTRUCTION_STAGES.map((id) => getConstructionContentForStage(id));
    const firstLines = new Set(contents.map((c) => c.dialogLines[0]));

    expect(firstLines.size).toBe(4);

    for (const content of contents) {
      expect(content.repoUrl).toBe(OPEN_SOURCE_REPO_URL);
      expect(content.bannerText).toMatch(/open source/i);
      expect(['TODO', '404']).toContain(content.blockWord);
      expect(content.dialogLines.length).toBeGreaterThanOrEqual(2);
    }

    expect(contents[0].worldTitle).toMatch(/Funções/i);
    expect(contents[1].dialogLines.join(' ')).toMatch(/Recursão/i);
    expect(contents[2].dialogLines.join(' ')).toMatch(/instanciar|classe/i);
    expect(contents[3].dialogLines.join(' ')).toMatch(/Classe Faz-Tudo/i);
  });

  it('executa corrida infinita com pulo de 1 botao, aceleracao gradual, obstaculos justos e coleta de linhas', () => {
    let state = createRunnerState(0);

    // Pulo de 1 botão tira o professor do chão
    state = stepRunnerState(state, { dtSec: 1 / 60, jumpPressed: true, jumpJustPressed: true, rng: () => 0.1 });
    expect(state.grounded).toBe(false);
    expect(state.playerY).toBeLessThan(RUNNER_GROUND_Y);

    // Avança 4 segundos com RNG determinístico e sem colisão (pulo contínuo quando no chão)
    let minObservedGap = Infinity;
    for (let i = 0; i < 240; i += 1) {
      const needJump = state.obstacles.some(
        (obs) => obs.kind !== 'popup' && obs.x > RUNNER_PLAYER_X && obs.x - RUNNER_PLAYER_X < 38
      );
      state = stepRunnerState(state, {
        dtSec: 1 / 60,
        jumpPressed: needJump,
        jumpJustPressed: needJump,
        rng: () => 0.5
      });
      if (state.obstacles.length >= 2) {
        const sorted = [...state.obstacles].sort((a, b) => a.x - b.x);
        for (let j = 1; j < sorted.length; j += 1) {
          minObservedGap = Math.min(minObservedGap, sorted[j].x - sorted[j - 1].x);
        }
      }
      if (state.gameOver) {
        break;
      }
    }

    expect(state.speedPxPerSec).toBeGreaterThan(RUNNER_BASE_SPEED);
    if (Number.isFinite(minObservedGap)) {
      expect(minObservedGap).toBeGreaterThanOrEqual(getMinimumObstacleGapPx(RUNNER_BASE_SPEED) - 2);
    }

    // Coleta de linha de código soma exatamente RUNNER_COLLECTIBLE_POINTS
    const collectState = {
      ...createRunnerState(0),
      collectibles: [{ id: 1, x: RUNNER_PLAYER_X + 2, y: RUNNER_GROUND_Y - 4, width: 12, height: 12 }]
    };
    const afterCollect = stepRunnerState(collectState, { dtSec: 1 / 60, rng: () => 0.1 });
    expect(afterCollect.bonusScore).toBe(RUNNER_COLLECTIBLE_POINTS);
    expect(afterCollect.collectibles.length).toBe(0);
  });

  it('encerra rodada ao colidir e persiste recorde local validado em chave propria', () => {
    const storage = createMemoryStorage();

    // JSON corrompido cai com segurança para 0
    storage.setItem(RUNNER_STORAGE_KEY, '{invalido');
    expect(loadRunnerBestScore(storage)).toBe(0);

    // Colisão encerra rodada
    const collidingState = {
      ...createRunnerState(50),
      elapsedSec: 10,
      bonusScore: 25,
      obstacles: [{ id: 1, kind: 'bug', x: RUNNER_PLAYER_X + 2, y: RUNNER_GROUND_Y, width: 16, height: 14 }]
    };
    const ended = stepRunnerState(collidingState, { dtSec: 1 / 60 });
    expect(ended.gameOver).toBe(true);
    expect(ended.active).toBe(false);
    expect(ended.score).toBeGreaterThan(50);

    // Persiste recorde novo e ignora pontuação menor
    const firstSave = saveRunnerBestScore(storage, ended.score);
    expect(firstSave.isNewRecord).toBe(true);
    expect(firstSave.bestScore).toBe(ended.score);
    expect(loadRunnerBestScore(storage)).toBe(ended.score);

    const lowerSave = saveRunnerBestScore(storage, 10);
    expect(lowerSave.isNewRecord).toBe(false);
    expect(lowerSave.bestScore).toBe(ended.score);
  });

  it('mantem vidas, HP, itens, pendrives e pontuacao da campanha inalterados apos jogar o minigame', () => {
    const storage = createMemoryStorage();

    const campaignPlayer = {
      ...createDefaultPlayerState(),
      lives: 5,
      hp: 70,
      codeLines: 42,
      score: 12340,
      hasBadge: true,
      keyboardAmmo: 7,
      devMode: true
    };
    saveGlobalPlayerState(storage, campaignPlayer);

    const campaignSave = createDefaultSave();
    campaignSave.completedStages['1-1'] = { bestScore: 3000, pendrives: [1, 2] };
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(campaignSave));

    // Joga e perde uma rodada no minigame salvando recorde
    let state = {
      ...createRunnerState(loadRunnerBestScore(storage)),
      elapsedSec: 15,
      bonusScore: 50,
      obstacles: [{ id: 1, kind: 'bloqueio', x: RUNNER_PLAYER_X + 1, y: RUNNER_GROUND_Y, width: 18, height: 18 }]
    };
    state = stepRunnerState(state, { dtSec: 1 / 60 });
    expect(state.gameOver).toBe(true);
    saveRunnerBestScore(storage, state.score);

    // Estado da campanha permanece 100% intacto
    const afterPlayer = loadGlobalPlayerState(storage);
    const afterSave = loadSave(storage).save;

    expect(afterPlayer.lives).toBe(5);
    expect(afterPlayer.hp).toBe(70);
    expect(afterPlayer.codeLines).toBe(42);
    expect(afterPlayer.score).toBe(12340);
    expect(afterPlayer.hasBadge).toBe(true);
    expect(afterPlayer.keyboardAmmo).toBe(7);
    expect(afterPlayer.devMode).toBe(true);
    expect(afterSave.completedStages['1-1']).toEqual({
      bestScore: 3000,
      pendrives: [1, 2]
    });
  });

  it('fornece assets em baixa resolucao em matriz binaria para tela LCD do Tamagotchi', () => {
    expect(LCD_COLS).toBeGreaterThanOrEqual(32);
    expect(LCD_ROWS).toBeGreaterThanOrEqual(16);

    const requiredSprites = [
      'playerRun1',
      'playerRun2',
      'playerJump',
      'playerCrash',
      'bug1',
      'bug2',
      'obstacleLow',
      'obstacleHigh',
      'obstacleAir',
      'codeItem'
    ];

    for (const key of requiredSprites) {
      const bitmap = LCD_SPRITES[key];
      expect(Array.isArray(bitmap)).toBe(true);
      expect(bitmap.length).toBeGreaterThan(0);
      expect(bitmap.length).toBeLessThan(LCD_ROWS);
      for (const row of bitmap) {
        expect(row).toMatch(/^[01]+$/);
        expect(row.length).toBeLessThan(LCD_COLS);
      }
    }

    expect(LCD_SPRITES.obstacleHigh.length).toBeGreaterThan(LCD_SPRITES.obstacleLow.length);

    // Colisão com obstáculo alto encerra a rodada
    const highHit = stepRunnerState(
      {
        ...createRunnerState(0),
        obstacles: [{ id: 1, kind: 'alto', x: RUNNER_PLAYER_X + 1, y: RUNNER_GROUND_Y, width: 14, height: 24 }]
      },
      { dtSec: 1 / 60 }
    );
    expect(highHit.gameOver).toBe(true);
  });
});
