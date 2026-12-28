import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RetroAudio } from '../src/audio/retro-audio.js';
import {
  computeDialogueBlipTone,
  computeSfxNormalizationGain,
  getSoundEngine,
  getTrackIdForStage,
  resetSoundEngine,
  SFX_MAX_PEAK,
  SFX_TARGET_RMS,
  SOUND_EFFECTS,
  SOUND_TRACKS,
  SoundEngine
} from '../src/audio/sound-engine.js';
import { ASSET_BUNDLES } from '../src/logic/asset-bundles.js';

function createFakeAudio(src = '') {
  const audio = {
    src,
    loop: false,
    preload: '',
    volume: 1,
    currentTime: 0,
    paused: true,
    play: vi.fn(() => {
      audio.paused = false;
      return Promise.resolve();
    }),
    pause: vi.fn(() => {
      audio.paused = true;
    })
  };
  return audio;
}

function createFakeEnv() {
  const winListeners = new Map();
  const docListeners = new Map();
  const createdBufferSources = [];
  const createdOscillators = [];

  class FakeAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = { id: 'dest' };
      this.resume = vi.fn(() => Promise.resolve());
      this.close = vi.fn(() => Promise.resolve());
      this.decodeAudioData = vi.fn(async () => ({ decoded: true }));
      this.createGain = vi.fn(() => ({
        gain: {
          value: 1,
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn()
        },
        connect: vi.fn()
      }));
      this.createBufferSource = vi.fn(() => {
        const src = {
          buffer: null,
          connect: vi.fn(),
          start: vi.fn()
        };
        createdBufferSources.push(src);
        return src;
      });
      this.createOscillator = vi.fn(() => {
        const osc = {
          type: 'square',
          frequency: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn()
          },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn()
        };
        createdOscillators.push(osc);
        return osc;
      });
    }
  }

  const win = {
    AudioContext: FakeAudioContext,
    matchMedia: () => ({ matches: false }),
    addEventListener: (ev, fn) => winListeners.set(ev, fn),
    removeEventListener: (ev) => winListeners.delete(ev)
  };
  const doc = {
    hidden: false,
    addEventListener: (ev, fn) => docListeners.set(ev, fn),
    removeEventListener: (ev) => docListeners.delete(ev)
  };
  const nav = {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0)',
    platform: 'Win32',
    maxTouchPoints: 0,
    audioSession: { type: 'ambient' }
  };

  return {
    win,
    doc,
    nav,
    winListeners,
    docListeners,
    createdBufferSources,
    createdOscillators
  };
}

describe('SoundEngine unificada (BGM em streaming + SFX em Web Audio)', () => {
  afterEach(() => {
    resetSoundEngine();
  });

  it('gerencia BGM única com continuidade entre cenas, corte seco, volume ao vivo e pausa por foco', () => {
    const { win, doc, nav, docListeners } = createFakeEnv();
    const createdAudios = [];
    const engine = new SoundEngine({
      musicVolume: 0.5,
      sfxVolume: 0.7,
      tracks: { ...SOUND_TRACKS, mapa: 'assets/audio/mapa.mp3' },
      win,
      doc,
      nav,
      createAudio: (src) => {
        const a = createFakeAudio(src);
        createdAudios.push(a);
        return a;
      }
    });

    // Inicia abertura em loop
    expect(engine.playMusic('abertura', { loop: true })).toBe(true);
    expect(createdAudios).toHaveLength(1);
    expect(createdAudios[0].src).toBe(SOUND_TRACKS.abertura);
    expect(createdAudios[0].volume).toBe(0.5);
    expect(createdAudios[0].paused).toBe(false);

    // Continuidade: pedir a mesma faixa novamente não cria novo elemento nem reinicia
    expect(engine.playMusic('abertura', { loop: true })).toBe(true);
    expect(createdAudios).toHaveLength(1);

    // Ajuste de volume ao vivo
    engine.setVolumes({ musicVolume: 0.25 });
    expect(createdAudios[0].volume).toBe(0.25);

    // Pausa automática ao ocultar a aba e retomada ao voltar
    doc.hidden = true;
    docListeners.get('visibilitychange')();
    expect(createdAudios[0].paused).toBe(true);

    doc.hidden = false;
    docListeners.get('visibilitychange')();
    expect(createdAudios[0].paused).toBe(false);

    // Corte seco imediato
    engine.stopMusic();
    expect(createdAudios[0].paused).toBe(true);
    expect(createdAudios[0].currentTime).toBe(0);
    expect(engine.currentTrackId).toBeNull();

    engine.destroy();
  });

  it('reproduz SFX em MP3 via Web Audio AudioBuffer com polifonia, cooldown anti-estouro e fallback 8-bits', async () => {
    const { win, doc, nav, createdBufferSources, createdOscillators } = createFakeEnv();
    let clockMs = 1000;
    const fakeFetch = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16)
    }));

    const engine = new SoundEngine({
      musicVolume: 0.5,
      sfxVolume: 0.8,
      effects: SOUND_EFFECTS,
      win,
      doc,
      nav,
      fetchImpl: fakeFetch,
      createAudio: (src) => createFakeAudio(src),
      now: () => clockMs
    });

    await engine.preloadSfx(['guanabara-queda']);
    expect(fakeFetch).toHaveBeenCalledWith(SOUND_EFFECTS['guanabara-queda']);

    // Primeiro disparo usa AudioBuffer (Web Audio API)
    expect(engine.playSfx('guanabara-queda')).toBe(true);
    expect(createdBufferSources).toHaveLength(1);

    // Dentro do cooldown (35 ms): bloqueado contra estouro
    clockMs += 10;
    expect(engine.playSfx('guanabara-queda')).toBe(false);
    expect(createdBufferSources).toHaveLength(1);

    // Após cooldown: toca segunda voz simultânea (polifonia real)
    clockMs += 50;
    expect(engine.playSfx('guanabara-queda')).toBe(true);
    expect(createdBufferSources).toHaveLength(2);

    // Efeito sem MP3 cai automaticamente no sintetizador 8-bits
    expect(engine.playSfx('collect')).toBe(true);
    expect(createdOscillators).toHaveLength(1);

    // Mudo bloqueia qualquer SFX
    engine.setMuted(true);
    clockMs += 100;
    expect(engine.playSfx('guanabara-queda')).toBe(false);

    engine.destroy();
  });

  it('compartilha singleton global entre cenas e delega RetroAudio para a mesma SoundEngine', () => {
    const a = getSoundEngine();
    const b = getSoundEngine();
    expect(a).toBe(b);

    const retro = new RetroAudio({ musicVolume: 0.3, sfxVolume: 0.9 });
    expect(a.musicVolume).toBe(0.3);
    expect(a.sfxVolume).toBe(0.9);

    retro.setMuted(true);
    expect(a.muted).toBe(true);

    // Destruir RetroAudio de uma cena não derruba a engine compartilhada
    retro.destroy();
    expect(a.destroyed).toBe(false);
  });

  it('integra trilha do Mapa dos mundos na WorldMapScene com volume ao vivo e fade-out', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const worldMapCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/world-map-scene.js'),
      'utf8'
    );
    expect(worldMapCode).toContain("this.audio.playMusic('mapa', { loop: true, fadeInMs: 400 })");
    expect(worldMapCode).toContain("this.audio.currentTrackId === 'mapa'");
    expect(worldMapCode).toContain('this.audio?.setVolumes(');
  });

  it('mapeia e toca as trilhas das fases 1-1 e 1-2 na TestStageScene com fade-out ao sair', () => {
    expect(getTrackIdForStage('1-1')).toBe('fase1-1');
    expect(getTrackIdForStage('1-2')).toBe('fase1-2');
    expect(getTrackIdForStage('9-9')).toBeNull();

    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const stageCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/test-stage-scene.js'),
      'utf8'
    );
    expect(stageCode).toContain('getTrackIdForStage(this.stageId)');
    expect(stageCode).toContain('getSoundEngine().playMusic(this.stageMusicTrackId');
    expect(stageCode).toContain('getSoundEngine().stopMusic({ fadeOutMs: 250 })');
  });

  it('registra mapa.mp3, fase1-1.mp3 e fase1-2.mp3 na SoundEngine e nos pacotes offline', () => {
    expect(SOUND_TRACKS.mapa).toBe('assets/audio/mapa.mp3');
    expect(SOUND_TRACKS['fase1-1']).toBe('assets/audio/fase1-1.mp3');
    expect(SOUND_TRACKS['fase1-2']).toBe('assets/audio/fase1-2.mp3');
    expect(ASSET_BUNDLES.critical.cacheOnlyUrls).toContain('assets/audio/mapa.mp3');
    expect(ASSET_BUNDLES['world-1'].cacheOnlyUrls).toContain('assets/audio/fase1-1.mp3');
    expect(ASSET_BUNDLES['world-1'].cacheOnlyUrls).toContain('assets/audio/fase1-2.mp3');
  });

  it('sintetiza blips 8-bits em onda quadrada para letras de diálogo pulando espaços e pontuação', () => {
    expect(computeDialogueBlipTone(' ', 2)).toBeNull();
    expect(computeDialogueBlipTone('!', 2)).toBeNull();
    expect(computeDialogueBlipTone('a', 1)).toBeNull();

    const tone = computeDialogueBlipTone('A', 2);
    expect(tone).not.toBeNull();
    expect(tone.type).toBe('square');
    expect(tone.duration).toBeGreaterThan(0);
    expect(tone.freqStart).toBeGreaterThanOrEqual(300);

    const { win, doc, nav, createdOscillators } = createFakeEnv();
    const engine = new SoundEngine({ win, doc, nav, sfxVolume: 0.8 });
    engine.unlock();
    expect(engine.playDialogueBlip('P', 2)).toBe(true);
    expect(createdOscillators).toHaveLength(1);
    expect(createdOscillators[0].type).toBe('square');

    // Quando efeitos estão no mudo, não dispara blip
    engine.setVolumes({ sfxVolume: 0 });
    expect(engine.playDialogueBlip('y', 4)).toBe(false);
    expect(createdOscillators).toHaveLength(1);
    engine.destroy();
  });

  it('registra todos os 8 efeitos globais do professor Guanabara em SOUND_EFFECTS, disco e cache offline', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const effects = [
      'guanabara-queda',
      'guanabara-chao',
      'guanabara-dano',
      'guanabara-encher-vida',
      'guanabara-morrer',
      'guanabara-pulo',
      'guanabara-surpresa',
      'guanabara-tiro',
      'item-cafe',
      'item-codigo',
      'item-cracha',
      'item-estrela-surge',
      'item-impacto-bloco1',
      'item-impacto-bloco2',
      'item-teclado',
      'inimigo-morte'
    ];

    for (const id of effects) {
      const relPath = SOUND_EFFECTS[id];
      expect(relPath).toBe(`assets/audio/${id}.mp3`);
      expect(fs.existsSync(path.join(appRoot, 'public', relPath))).toBe(true);
    }

    expect(SOUND_TRACKS['chorus-fim-fase']).toBe('assets/audio/chorus-fim-fase.mp3');
    expect(
      fs.existsSync(path.join(appRoot, 'public', SOUND_TRACKS['chorus-fim-fase']))
    ).toBe(true);

    expect(SOUND_EFFECTS.jump).toBe('assets/audio/guanabara-pulo.mp3');
    expect(SOUND_EFFECTS.hurt).toBe('assets/audio/guanabara-dano.mp3');

    const startCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/start-screen-scene.js'),
      'utf8'
    );
    expect(startCode).toContain("playSfx('guanabara-queda')");

    const playerCode = fs.readFileSync(
      path.join(appRoot, 'src/objects/player.js'),
      'utf8'
    );
    expect(playerCode).toContain("playSfx('guanabara-pulo')");
    expect(playerCode).toContain("playSfx('guanabara-morrer')");
    expect(playerCode).toContain("'guanabara-chao'");
    expect(playerCode).toContain("'guanabara-dano'");
    expect(playerCode).not.toContain('guanabara-queda');

    const testStageCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/test-stage-scene.js'),
      'utf8'
    );
    expect(testStageCode).toContain("playSfx('guanabara-surpresa')");
    expect(testStageCode).toContain("playSfx('item-codigo')");
    expect(testStageCode).toContain("playSfx('item-impacto-bloco1')");
    expect(testStageCode).toContain("playSfx('item-impacto-bloco2')");
    expect(testStageCode).toContain("playSfx('inimigo-morte')");
    expect(testStageCode).toContain("playSfx('item-estrela-surge')");
    expect(testStageCode).toContain("playMusic('chorus-fim-fase'");
    expect(testStageCode).toMatch(/completeStage\(\)\s*\{[\s\S]{0,400}chorus-fim-fase/);

    const stage22IntroCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/stage-22-intro-scene.js'),
      'utf8'
    );
    expect(stage22IntroCode).toContain("playSfx('guanabara-surpresa')");

    const stage22UnderwaterCode = fs.readFileSync(
      path.join(appRoot, 'src/scenes/stage-22-underwater-scene.js'),
      'utf8'
    );
    expect(stage22UnderwaterCode).toContain("'item-codigo'");
    expect(stage22UnderwaterCode).toContain("playSfx('item-impacto-bloco1')");
    expect(stage22UnderwaterCode).toContain("playSfx('item-impacto-bloco2')");
    expect(stage22UnderwaterCode).toContain("playSfx('inimigo-morte')");
    expect(stage22UnderwaterCode).toContain("playSfx('item-estrela-surge')");
    expect(stage22UnderwaterCode).toContain("playMusic('chorus-fim-fase'");
  });

  it('nivela automaticamente o volume de efeitos altos e baixos pelo padrão global de RMS ativo com proteção de pico', async () => {
    const makeBuffer = (amplitude, { activeSamples = 200, silenceTail = 0 } = {}) => {
      const data = new Float32Array(activeSamples + silenceTail);
      for (let i = 0; i < activeSamples; i += 1) {
        data[i] = i % 2 === 0 ? amplitude : -amplitude;
      }
      return {
        numberOfChannels: 1,
        getChannelData: () => data
      };
    };

    const quietBuf = makeBuffer(0.08);
    const loudBuf = makeBuffer(0.95);
    const tailBuf = makeBuffer(0.08, { activeSamples: 200, silenceTail: 2000 });
    const silentBuf = makeBuffer(0);

    const quietGain = computeSfxNormalizationGain(quietBuf);
    const loudGain = computeSfxNormalizationGain(loudBuf);
    const tailGain = computeSfxNormalizationGain(tailBuf);

    // Efeito baixo é amplificado e efeito alto é atenuado para ficarem no mesmo nível percebido
    expect(quietGain).toBeGreaterThan(2.0);
    expect(loudGain).toBeLessThan(0.35);
    expect(Math.abs(0.08 * quietGain - SFX_TARGET_RMS)).toBeLessThan(0.01);
    expect(Math.abs(0.95 * loudGain - SFX_TARGET_RMS)).toBeLessThan(0.03);
    // Cauda silenciosa não distorce o nivelamento
    expect(tailGain).toBeCloseTo(quietGain, 3);
    // Pico nunca ultrapassa o teto anti-clipping
    expect(0.08 * quietGain).toBeLessThanOrEqual(SFX_MAX_PEAK + 0.001);
    expect(0.95 * loudGain).toBeLessThanOrEqual(SFX_MAX_PEAK + 0.001);
    // Buffer silencioso ou mock sem getChannelData retorna ganho neutro 1
    expect(computeSfxNormalizationGain(silentBuf)).toBe(1);
    expect(computeSfxNormalizationGain({ decoded: true })).toBe(1);

    // Verifica que SoundEngine aplica o ganho calculado no GainNode ao tocar o SFX
    const { win, doc, nav } = createFakeEnv();
    const appliedGains = [];
    const OrigCtx = win.AudioContext;
    win.AudioContext = class LevelingAudioContext extends OrigCtx {
      constructor() {
        super();
        this.decodeAudioData = vi.fn(async () => loudBuf);
        this.createGain = vi.fn(() => {
          const g = {
            gain: { value: 1 },
            connect: vi.fn()
          };
          appliedGains.push(g);
          return g;
        });
      }
    };

    const fetchImpl = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16)
    }));

    const engine = new SoundEngine({ win, doc, nav, fetchImpl, sfxVolume: 1 });
    engine.unlock();
    await engine.preloadSfx(['item-codigo']);
    expect(engine.playSfx('item-codigo')).toBe(true);
    expect(appliedGains).toHaveLength(1);
    expect(appliedGains[0].gain.value).toBeCloseTo(loudGain, 3);
    engine.destroy();
  });
});
