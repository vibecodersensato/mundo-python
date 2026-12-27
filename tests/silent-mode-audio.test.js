import { describe, expect, it, vi } from 'vitest';
import {
  applyPlaybackAudioSession,
  buildSilentWavDataUri,
  isMobileSilentBypassTarget,
  MobileSilentAudioUnlock,
  SILENT_WAV_DATA_URI
} from '../src/audio/silent-mode-audio.js';
import { RetroAudio } from '../src/audio/retro-audio.js';

function createFakeAudio() {
  const attrs = new Map();
  const audio = {
    src: '',
    loop: false,
    muted: true,
    volume: 0,
    preload: '',
    playsInline: false,
    controls: true,
    paused: true,
    attrs,
    setAttribute: (k, v) => attrs.set(k, String(v)),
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

function createFakeEnv({
  userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
  platform = 'iPhone',
  maxTouchPoints = 5,
  hasAudioSession = true
} = {}) {
  const winListeners = new Map();
  const docListeners = new Map();
  const audioSession = hasAudioSession ? { type: 'ambient' } : undefined;

  const win = {
    matchMedia: () => ({ matches: true }),
    addEventListener: (ev, fn) => winListeners.set(ev, fn),
    removeEventListener: (ev) => winListeners.delete(ev)
  };
  const doc = {
    hidden: false,
    addEventListener: (ev, fn) => docListeners.set(ev, fn),
    removeEventListener: (ev) => docListeners.delete(ev)
  };
  const nav = {
    userAgent,
    platform,
    maxTouchPoints,
    ...(hasAudioSession ? { audioSession } : {})
  };

  return { win, doc, nav, winListeners, docListeners, audioSession };
}

describe('reprodução de áudio em modo silencioso em dispositivos móveis', () => {
  it('gera WAV PCM silencioso válido inline e detecta dispositivos móveis incluindo iPadOS', () => {
    expect(SILENT_WAV_DATA_URI.startsWith('data:audio/wav;base64,')).toBe(true);
    const raw = Buffer.from(SILENT_WAV_DATA_URI.split(',')[1], 'base64');
    expect(raw.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(raw.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(raw.subarray(36, 40).toString('ascii')).toBe('data');
    // Amostras PCM 8-bit unsigned em 0x80 (silêncio absoluto)
    expect(raw[44]).toBe(0x80);
    expect(buildSilentWavDataUri({ durationSec: 0.05 }).startsWith('data:audio/wav;base64,')).toBe(true);

    expect(
      isMobileSilentBypassTarget(
        { matchMedia: () => ({ matches: false }) },
        { userAgent: 'iPhone', platform: 'iPhone', maxTouchPoints: 5 }
      )
    ).toBe(true);
    expect(
      isMobileSilentBypassTarget(
        { matchMedia: () => ({ matches: false }) },
        { userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 }
      )
    ).toBe(true);
    expect(
      isMobileSilentBypassTarget(
        { matchMedia: () => ({ matches: false }) },
        { userAgent: 'Mozilla/5.0 (Windows NT 10.0)', platform: 'Win32', maxTouchPoints: 0 }
      )
    ).toBe(false);
  });

  it('ativa sessão de áudio playback e canal silencioso na primeira interação em dispositivos móveis', () => {
    const { win, doc, nav, audioSession } = createFakeEnv();
    const fakeAudio = createFakeAudio();

    const unlock = new MobileSilentAudioUnlock({
      win,
      doc,
      nav,
      createAudio: () => fakeAudio,
      audible: true
    });

    expect(applyPlaybackAudioSession(nav)).toBe(true);
    expect(audioSession.type).toBe('playback');

    expect(unlock.activate()).toBe(true);
    expect(fakeAudio.loop).toBe(true);
    expect(fakeAudio.muted).toBe(false);
    expect(fakeAudio.playsInline).toBe(true);
    expect(fakeAudio.controls).toBe(false);
    expect(fakeAudio.attrs.get('x-webkit-airplay')).toBe('deny');
    expect(fakeAudio.src).toBe(SILENT_WAV_DATA_URI);
    expect(fakeAudio.play).toHaveBeenCalledTimes(1);

    unlock.destroy();
  });

  it('integra desbloqueio transparente no RetroAudio sem exibir controles extras', () => {
    const { win, doc, nav, winListeners } = createFakeEnv();
    const resume = vi.fn(() => Promise.resolve());
    const close = vi.fn(() => Promise.resolve());
    win.AudioContext = class FakeAudioContext {
      constructor() {
        this.state = 'suspended';
        this.resume = resume;
        this.close = close;
      }
    };

    const fakeAudio = createFakeAudio();
    const silentUnlock = new MobileSilentAudioUnlock({
      win,
      doc,
      nav,
      createAudio: () => fakeAudio,
      audible: true
    });

    const retro = new RetroAudio({
      musicVolume: 0.5,
      sfxVolume: 0.7,
      win,
      doc,
      nav,
      silentUnlock
    });

    // Primeira interação desbloqueia AudioContext e canal silencioso
    winListeners.get('pointerdown')();
    expect(resume).toHaveBeenCalledTimes(1);
    expect(fakeAudio.play).toHaveBeenCalledTimes(1);
    expect(fakeAudio.controls).toBe(false);

    // Nova interação após suspensão reativa ambos
    fakeAudio.pause();
    winListeners.get('touchstart')();
    expect(fakeAudio.play).toHaveBeenCalledTimes(2);
    expect(resume).toHaveBeenCalledTimes(2);

    retro.destroy();
    expect(fakeAudio.pause).toHaveBeenCalled();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('mantém canal silencioso pausado quando o jogador zera volumes ou silencia o jogo', () => {
    const { win, doc, nav, winListeners } = createFakeEnv();
    const fakeAudio = createFakeAudio();
    const silentUnlock = new MobileSilentAudioUnlock({
      win,
      doc,
      nav,
      createAudio: () => fakeAudio,
      audible: true
    });

    const retro = new RetroAudio({
      musicVolume: 0,
      sfxVolume: 0,
      win,
      doc,
      nav,
      silentUnlock
    });

    winListeners.get('pointerdown')();
    expect(fakeAudio.play).not.toHaveBeenCalled();

    // Aumenta volume e interage: passa a ativar
    retro.setVolumes({ musicVolume: 0.4, sfxVolume: 0.6 });
    winListeners.get('pointerdown')();
    expect(fakeAudio.play).toHaveBeenCalledTimes(1);

    // Silencia o jogo: pausa imediatamente
    retro.setMuted(true);
    expect(fakeAudio.pause).toHaveBeenCalledTimes(1);
    expect(fakeAudio.paused).toBe(true);

    // Zerar volumes também pausa imediatamente
    retro.setMuted(false);
    winListeners.get('pointerdown')();
    expect(fakeAudio.play).toHaveBeenCalledTimes(2);
    retro.setVolumes({ musicVolume: 0, sfxVolume: 0 });
    expect(fakeAudio.pause).toHaveBeenCalledTimes(2);

    retro.destroy();
  });

  it('pausa canal auxiliar ao perder foco ou ocultar aba e só retoma após nova interação', () => {
    const { win, doc, nav, winListeners, docListeners } = createFakeEnv();
    const fakeAudio = createFakeAudio();

    const unlock = new MobileSilentAudioUnlock({
      win,
      doc,
      nav,
      createAudio: () => fakeAudio,
      audible: true
    });

    expect(unlock.activate()).toBe(true);
    expect(fakeAudio.paused).toBe(false);

    // Troca de aba / tela bloqueada
    doc.hidden = true;
    docListeners.get('visibilitychange')();
    expect(fakeAudio.pause).toHaveBeenCalledTimes(1);
    expect(fakeAudio.paused).toBe(true);

    // Enquanto oculta, não retoma
    expect(unlock.activate()).toBe(false);
    expect(fakeAudio.play).toHaveBeenCalledTimes(1);

    // Volta a ficar visível, mas só retoma quando o jogador interage novamente
    doc.hidden = false;
    docListeners.get('visibilitychange')();
    expect(fakeAudio.paused).toBe(true);
    expect(unlock.activate()).toBe(true);
    expect(fakeAudio.play).toHaveBeenCalledTimes(2);

    // Perda de foco (blur / pagehide) também pausa imediatamente
    winListeners.get('blur')();
    expect(fakeAudio.paused).toBe(true);

    unlock.activate();
    winListeners.get('pagehide')();
    expect(fakeAudio.paused).toBe(true);

    unlock.destroy();
    expect(docListeners.size).toBe(0);
    expect(winListeners.size).toBe(0);
  });
});
