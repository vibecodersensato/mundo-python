import {
  applyPlaybackAudioSession,
  MobileSilentAudioUnlock
} from './silent-mode-audio.js';

export const DEFAULT_SFX_COOLDOWN_MS = 35;

// Padrão global de nivelamento de volume para todos os efeitos sonoros (RMS ativo ~ -13,1 dBFS, teto -1,0 dBFS)
export const SFX_TARGET_RMS = 0.22;
export const SFX_MAX_PEAK = 0.89;
export const SFX_MIN_NORM_GAIN = 0.25;
export const SFX_MAX_NORM_GAIN = 3.0;

export function computeSfxNormalizationGain(
  audioBuffer,
  {
    targetRms = SFX_TARGET_RMS,
    maxPeak = SFX_MAX_PEAK,
    minGain = SFX_MIN_NORM_GAIN,
    maxGain = SFX_MAX_NORM_GAIN
  } = {}
) {
  if (
    !audioBuffer ||
    typeof audioBuffer.getChannelData !== 'function' ||
    !Number.isFinite(audioBuffer.numberOfChannels) ||
    audioBuffer.numberOfChannels <= 0
  ) {
    return 1;
  }

  let peak = 0;
  const channels = [];
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
    const data = audioBuffer.getChannelData(ch);
    if (!data || data.length === 0) {
      continue;
    }
    channels.push(data);
    for (let i = 0; i < data.length; i += 1) {
      const abs = Math.abs(data[i]);
      if (abs > peak) {
        peak = abs;
      }
    }
  }

  if (peak < 1e-4 || channels.length === 0) {
    return 1;
  }

  // Gate relativo para ignorar silêncios no início/fim e medir só o corpo audível do efeito
  const gate = Math.max(0.005, peak * 0.08);
  let sumSq = 0;
  let activeCount = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i += 1) {
      const s = data[i];
      if (Math.abs(s) >= gate) {
        sumSq += s * s;
        activeCount += 1;
      }
    }
  }

  if (activeCount === 0) {
    return 1;
  }

  const activeRms = Math.sqrt(sumSq / activeCount);
  if (activeRms < 1e-4) {
    return 1;
  }

  const desiredGain = targetRms / activeRms;
  const peakLimitedGain = Math.min(desiredGain, maxPeak / peak);
  return Math.min(maxGain, Math.max(minGain, peakLimitedGain));
}

export const SOUND_TRACKS = Object.freeze({
  abertura: 'assets/audio/abertura.mp3',
  'fase0-casa': 'assets/audio/fase0-casa.mp3',
  mapa: 'assets/audio/mapa.mp3',
  'fase1-1': 'assets/audio/fase1-1.mp3',
  'fase1-2': 'assets/audio/fase1-2.mp3',
  'chorus-fim-fase': 'assets/audio/chorus-fim-fase.mp3'
});

export const STAGE_MUSIC_TRACKS = Object.freeze({
  '1-1': 'fase1-1',
  '1-2': 'fase1-2'
});

export function getTrackIdForStage(stageId) {
  return STAGE_MUSIC_TRACKS[stageId] || null;
}

export const SOUND_EFFECTS = Object.freeze({
  'guanabara-queda': 'assets/audio/guanabara-queda.mp3',
  'guanabara-chao': 'assets/audio/guanabara-chao.mp3',
  'guanabara-dano': 'assets/audio/guanabara-dano.mp3',
  'guanabara-encher-vida': 'assets/audio/guanabara-encher-vida.mp3',
  'guanabara-morrer': 'assets/audio/guanabara-morrer.mp3',
  'guanabara-pulo': 'assets/audio/guanabara-pulo.mp3',
  'guanabara-surpresa': 'assets/audio/guanabara-surpresa.mp3',
  'guanabara-tiro': 'assets/audio/guanabara-tiro.mp3',
  'item-bandeira-fase': 'assets/audio/item-bandeira-fase.mp3',
  'item-cafe': 'assets/audio/item-cafe.mp3',
  'item-codigo': 'assets/audio/item-codigo.mp3',
  'item-cracha': 'assets/audio/item-cracha.mp3',
  'item-estrela-surge': 'assets/audio/item-estrela-surge.mp3',
  'item-impacto-bloco1': 'assets/audio/item-impacto-bloco1.mp3',
  'item-impacto-bloco2': 'assets/audio/item-impacto-bloco2.mp3',
  'item-pendrive': 'assets/audio/item-pendrive.mp3',
  'item-teclado': 'assets/audio/item-teclado.mp3',
  'inimigo-morte': 'assets/audio/inimigo-morte.mp3',
  jump: 'assets/audio/guanabara-pulo.mp3',
  hurt: 'assets/audio/guanabara-dano.mp3'
});

const SYNTH_RECIPES = Object.freeze({
  jump: { freqStart: 280, freqEnd: 560, duration: 0.11, type: 'square' },
  block: { freqStart: 220, freqEnd: 110, duration: 0.08, type: 'triangle' },
  collect: { freqStart: 580, freqEnd: 880, duration: 0.12, type: 'sine' },
  stomp: { freqStart: 320, freqEnd: 140, duration: 0.12, type: 'square' },
  hurt: { freqStart: 190, freqEnd: 75, duration: 0.2, type: 'sawtooth' },
  victory: { freqStart: 523, freqEnd: 784, duration: 0.28, type: 'triangle' },
  creak: { freqStart: 150, freqEnd: 95, duration: 0.09, type: 'sawtooth' },
  splash: { freqStart: 420, freqEnd: 120, duration: 0.24, type: 'triangle' },
  gameover: { freqStart: 330, freqEnd: 110, duration: 0.45, type: 'triangle' }
});

function clampUnit(value, fallback = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, value));
}

const DIALOGUE_SKIP_RE = /^[\s.,!?;:…'"()\-—]$/;
const DIALOGUE_PENTATONIC_HZ = Object.freeze([312, 348, 370, 415, 440]);

export function computeDialogueBlipTone(char, stepIndex = 0) {
  if (typeof char !== 'string' || char.length === 0 || DIALOGUE_SKIP_RE.test(char)) {
    return null;
  }
  // Cadência clássica NES (~52 ms entre blips quando cada letra entra a 26 ms)
  if (Number.isInteger(stepIndex) && stepIndex % 2 !== 0) {
    return null;
  }
  const code = char.charCodeAt(0);
  const baseFreq = DIALOGUE_PENTATONIC_HZ[(code + Math.max(0, stepIndex)) % DIALOGUE_PENTATONIC_HZ.length];
  return {
    freqStart: baseFreq,
    freqEnd: Math.round(baseFreq * 0.92),
    duration: 0.038,
    type: 'square',
    gainScale: 0.085
  };
}

export class SoundEngine {
  constructor({
    musicVolume = 0.5,
    sfxVolume = 0.7,
    tracks = SOUND_TRACKS,
    effects = SOUND_EFFECTS,
    win = typeof window !== 'undefined' ? window : null,
    doc = typeof document !== 'undefined' ? document : null,
    nav = typeof navigator !== 'undefined' ? navigator : null,
    createAudio = null,
    fetchImpl = typeof fetch === 'function' ? fetch : null,
    now = () => Date.now(),
    silentUnlock = null
  } = {}) {
    this.win = win;
    this.doc = doc;
    this.nav = nav;
    this.createAudio = createAudio;
    this.fetchImpl = fetchImpl;
    this.now = now;
    this.tracks = { ...tracks };
    this.effects = { ...effects };

    this.musicVolume = clampUnit(musicVolume, 0.5);
    this.sfxVolume = clampUnit(sfxVolume, 0.7);
    this.muted = false;
    this.pausedByFocus = false;
    this.destroyed = false;

    this.ctx = null;
    this.sfxBuffers = new Map();
    this.sfxNormGains = new Map();
    this.sfxLoading = new Map();
    this.sfxFallbackAudio = new Map();
    this.sfxLastPlayedAt = new Map();

    this.currentTrackId = null;
    this.currentMusic = null;
    this.fadeTimer = null;

    this.silentUnlock =
      silentUnlock ||
      new MobileSilentAudioUnlock({
        win,
        doc,
        nav,
        createAudio,
        audible: this.isAudible()
      });

    this.unlock = () => {
      if (this.destroyed || !this.win) {
        return false;
      }
      if (this.isAudible()) {
        applyPlaybackAudioSession(this.nav);
        this.silentUnlock?.activate();
      }
      const AudioCtx = this.win.AudioContext || this.win.webkitAudioContext;
      if (AudioCtx) {
        if (!this.ctx) {
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
          this.ctx.resume().catch(() => {});
        }
      }
      return true;
    };

    this.onVisibilityChange = () => {
      if (this.doc?.hidden) {
        this.handleFocusLost();
      } else {
        this.handleFocusRestored();
      }
    };
    this.onBlur = () => this.handleFocusLost();
    this.onFocus = () => {
      if (!this.doc?.hidden) {
        this.handleFocusRestored();
      }
    };

    if (this.win && typeof this.win.addEventListener === 'function') {
      this.win.addEventListener('pointerdown', this.unlock);
      this.win.addEventListener('touchstart', this.unlock);
      this.win.addEventListener('keydown', this.unlock);
      this.win.addEventListener('blur', this.onBlur);
      this.win.addEventListener('focus', this.onFocus);
    }
    if (this.doc && typeof this.doc.addEventListener === 'function') {
      this.doc.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  isAudible() {
    return !this.muted && (this.musicVolume > 0 || this.sfxVolume > 0);
  }

  createAudioElement(src) {
    let audio = null;
    if (typeof this.createAudio === 'function') {
      audio = this.createAudio(src);
    } else if (typeof Audio === 'function') {
      audio = new Audio(src);
    }
    if (!audio) {
      return null;
    }
    if (src && !audio.src) {
      audio.src = src;
    }
    audio.preload = 'auto';
    return audio;
  }

  clearFadeTimer() {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  handleFocusLost() {
    this.pausedByFocus = true;
    if (this.currentMusic && !this.currentMusic.paused) {
      try {
        this.currentMusic.pause();
      } catch {
        // Ignora erro de pausa
      }
    }
  }

  handleFocusRestored() {
    if (!this.pausedByFocus) {
      return;
    }
    this.pausedByFocus = false;
    if (
      !this.destroyed &&
      !this.muted &&
      this.musicVolume > 0 &&
      this.currentMusic &&
      this.currentMusic.paused
    ) {
      try {
        const p = this.currentMusic.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      } catch {
        // Ignora bloqueio de autoplay ao retomar
      }
    }
  }

  setVolumes({ musicVolume, sfxVolume } = {}) {
    if (typeof musicVolume === 'number') {
      this.musicVolume = clampUnit(musicVolume, this.musicVolume);
    }
    if (typeof sfxVolume === 'number') {
      this.sfxVolume = clampUnit(sfxVolume, this.sfxVolume);
    }
    if (this.silentUnlock) {
      this.silentUnlock.setAudible(this.isAudible());
    }
    if (this.currentMusic) {
      this.currentMusic.volume = this.muted ? 0 : this.musicVolume;
      if (this.musicVolume <= 0 && !this.currentMusic.paused) {
        try {
          this.currentMusic.pause();
        } catch {
          // Ignora erro de pausa
        }
      } else if (
        this.musicVolume > 0 &&
        !this.muted &&
        !this.pausedByFocus &&
        !this.doc?.hidden &&
        this.currentMusic.paused
      ) {
        try {
          const p = this.currentMusic.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {});
          }
        } catch {
          // Ignora erro de reprodução
        }
      }
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.silentUnlock) {
      this.silentUnlock.setAudible(this.isAudible());
    }
    if (this.currentMusic) {
      if (this.muted) {
        try {
          this.currentMusic.pause();
        } catch {
          // Ignora erro de pausa
        }
      } else if (this.musicVolume > 0 && !this.pausedByFocus && !this.doc?.hidden) {
        this.currentMusic.volume = this.musicVolume;
        try {
          const p = this.currentMusic.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {});
          }
        } catch {
          // Ignora erro de reprodução
        }
      }
    }
  }

  playMusic(trackId, { loop = true, restart = false, fadeInMs = 0 } = {}) {
    if (this.destroyed) {
      return false;
    }
    const src = this.tracks[trackId];
    if (!src) {
      return false;
    }

    // Continuidade: se a mesma faixa já está tocando e não pediu reinício, mantém fluindo
    if (
      !restart &&
      this.currentTrackId === trackId &&
      this.currentMusic &&
      !this.currentMusic.paused
    ) {
      this.currentMusic.loop = Boolean(loop);
      this.currentMusic.volume = this.muted ? 0 : this.musicVolume;
      return true;
    }

    this.stopMusic();

    const audio = this.createAudioElement(src);
    if (!audio) {
      return false;
    }

    audio.loop = Boolean(loop);
    this.currentTrackId = trackId;
    this.currentMusic = audio;

    if (this.muted || this.musicVolume <= 0 || this.doc?.hidden) {
      audio.volume = 0;
      return false;
    }

    applyPlaybackAudioSession(this.nav);
    const targetVol = this.musicVolume;
    audio.volume = fadeInMs > 0 ? 0 : targetVol;

    try {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      return false;
    }

    if (fadeInMs > 0 && typeof setInterval === 'function') {
      const steps = Math.max(1, Math.round(fadeInMs / 25));
      let step = 0;
      this.fadeTimer = setInterval(() => {
        step += 1;
        if (!this.currentMusic || this.currentMusic !== audio) {
          this.clearFadeTimer();
          return;
        }
        const frac = Math.min(1, step / steps);
        audio.volume = this.muted ? 0 : targetVol * frac;
        if (frac >= 1) {
          this.clearFadeTimer();
        }
      }, 25);
    }

    return true;
  }

  stopMusic({ fadeOutMs = 0 } = {}) {
    this.clearFadeTimer();
    const audio = this.currentMusic;
    if (!audio) {
      this.currentTrackId = null;
      return;
    }

    if (fadeOutMs > 0 && !audio.paused && typeof setInterval === 'function') {
      const startVol = audio.volume;
      const steps = Math.max(1, Math.round(fadeOutMs / 25));
      let step = 0;
      this.currentTrackId = null;
      this.currentMusic = null;
      const timer = setInterval(() => {
        step += 1;
        const frac = Math.max(0, 1 - step / steps);
        audio.volume = startVol * frac;
        if (frac <= 0) {
          clearInterval(timer);
          try {
            audio.pause();
            audio.currentTime = 0;
          } catch {
            // Ignora erro de pausa
          }
        }
      }, 25);
      return;
    }

    this.currentTrackId = null;
    this.currentMusic = null;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // Ignora erro de pausa
    }
  }

  async preloadSfx(sfxIds = Object.keys(this.effects)) {
    const ids = Array.isArray(sfxIds) ? sfxIds : [sfxIds];
    const tasks = ids.map((id) => this.loadSfxBuffer(id));
    await Promise.all(tasks);
  }

  async loadSfxBuffer(sfxId) {
    const src = this.effects[sfxId];
    if (!src || this.sfxBuffers.has(sfxId)) {
      return this.sfxBuffers.get(sfxId) || null;
    }
    if (this.sfxLoading.has(sfxId)) {
      return this.sfxLoading.get(sfxId);
    }
    if (!this.fetchImpl) {
      return null;
    }

    // Garante fallback HTMLAudioElement pronto caso seja disparado antes do decode terminar
    if (!this.sfxFallbackAudio.has(sfxId)) {
      const fallback = this.createAudioElement(src);
      if (fallback) {
        this.sfxFallbackAudio.set(sfxId, fallback);
      }
    }

    const promise = (async () => {
      try {
        const res = await this.fetchImpl(src);
        if (!res?.ok || typeof res.arrayBuffer !== 'function') {
          return null;
        }
        const arrayBuf = await res.arrayBuffer();
        this.unlock();
        if (!this.ctx || typeof this.ctx.decodeAudioData !== 'function') {
          return null;
        }
        const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        this.sfxBuffers.set(sfxId, decoded);
        this.sfxNormGains.set(sfxId, computeSfxNormalizationGain(decoded));
        return decoded;
      } catch {
        return null;
      } finally {
        this.sfxLoading.delete(sfxId);
      }
    })();

    this.sfxLoading.set(sfxId, promise);
    return promise;
  }

  playTone({
    freqStart = 440,
    freqEnd = 440,
    duration = 0.1,
    type = 'square',
    gainScale = 0.14
  }) {
    if (this.muted || this.sfxVolume <= 0 || !this.ctx || this.ctx.state !== 'running') {
      return false;
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(this.sfxVolume * gainScale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
    return true;
  }

  playDialogueBlip(char, stepIndex = 0) {
    if (this.destroyed || this.muted || this.sfxVolume <= 0) {
      return false;
    }
    const tone = computeDialogueBlipTone(char, stepIndex);
    if (!tone) {
      return false;
    }
    return this.playTone(tone);
  }

  playSfx(kind, { volumeScale = 1, cooldownMs = DEFAULT_SFX_COOLDOWN_MS } = {}) {
    if (this.destroyed || this.muted || this.sfxVolume <= 0) {
      return false;
    }

    const currentMs = this.now();
    const lastMs = this.sfxLastPlayedAt.get(kind);
    if (
      cooldownMs > 0 &&
      typeof lastMs === 'number' &&
      currentMs - lastMs < cooldownMs
    ) {
      return false;
    }
    this.sfxLastPlayedAt.set(kind, currentMs);

    const volume = clampUnit(this.sfxVolume * volumeScale, this.sfxVolume);

    // 1. Efeito real em MP3 pré-decodificado via Web Audio API (polifonia + baixa latência)
    const buffer = this.sfxBuffers.get(kind);
    if (
      buffer &&
      this.ctx &&
      this.ctx.state === 'running' &&
      typeof this.ctx.createBufferSource === 'function'
    ) {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      if (typeof this.ctx.createGain === 'function') {
        const gain = this.ctx.createGain();
        const normGain = this.sfxNormGains.get(kind) ?? 1;
        gain.gain.value = volume * normGain;
        source.connect(gain);
        gain.connect(this.ctx.destination);
      } else {
        source.connect(this.ctx.destination);
      }
      source.start(0);
      return true;
    }

    // 2. Efeito MP3 cadastrado cujo AudioBuffer ainda está carregando: fallback HTMLAudioElement
    if (this.effects[kind]) {
      this.loadSfxBuffer(kind);
      let fallback = this.sfxFallbackAudio.get(kind);
      if (!fallback) {
        fallback = this.createAudioElement(this.effects[kind]);
        if (fallback) {
          this.sfxFallbackAudio.set(kind, fallback);
        }
      }
      if (fallback && typeof fallback.play === 'function') {
        try {
          fallback.volume = volume;
          fallback.currentTime = 0;
          const p = fallback.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {});
          }
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }

    // 3. Fallback automático para o sintetizador 8-bits
    const recipe = SYNTH_RECIPES[kind];
    if (recipe) {
      return this.playTone(recipe);
    }
    return false;
  }

  destroy() {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.stopMusic();
    this.sfxBuffers.clear();
    this.sfxNormGains.clear();
    this.sfxLoading.clear();
    this.sfxFallbackAudio.clear();
    this.sfxLastPlayedAt.clear();

    if (this.win && typeof this.win.removeEventListener === 'function') {
      this.win.removeEventListener('pointerdown', this.unlock);
      this.win.removeEventListener('touchstart', this.unlock);
      this.win.removeEventListener('keydown', this.unlock);
      this.win.removeEventListener('blur', this.onBlur);
      this.win.removeEventListener('focus', this.onFocus);
    }
    if (this.doc && typeof this.doc.removeEventListener === 'function') {
      this.doc.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.silentUnlock && typeof this.silentUnlock.destroy === 'function') {
      this.silentUnlock.destroy();
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}

let sharedSoundEngine = null;

export function getSoundEngine() {
  if (!sharedSoundEngine || sharedSoundEngine.destroyed) {
    sharedSoundEngine = new SoundEngine();
  }
  return sharedSoundEngine;
}

export function resetSoundEngine() {
  if (sharedSoundEngine) {
    sharedSoundEngine.destroy();
    sharedSoundEngine = null;
  }
}
