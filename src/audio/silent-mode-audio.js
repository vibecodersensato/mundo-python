function encodeBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  if (typeof globalThis !== 'undefined' && globalThis.Buffer) {
    return globalThis.Buffer.from(bytes).toString('base64');
  }
  return '';
}

export function buildSilentWavDataUri({ sampleRate = 8000, durationSec = 0.1 } = {}) {
  const numSamples = Math.max(1, Math.round(sampleRate * durationSec));
  const totalBytes = 44 + numSamples;
  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const writeAscii = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // ByteRate = sampleRate * 1 * 1
  view.setUint16(32, 1, true); // BlockAlign
  view.setUint16(34, 8, true); // 8-bit unsigned PCM
  writeAscii(36, 'data');
  view.setUint32(40, numSamples, true);
  bytes.fill(0x80, 44); // 0x80 = silêncio absoluto em PCM 8-bit unsigned

  return `data:audio/wav;base64,${encodeBase64(bytes)}`;
}

export const SILENT_WAV_DATA_URI = buildSilentWavDataUri();

export function isMobileSilentBypassTarget(
  win = typeof window !== 'undefined' ? window : null,
  nav = typeof navigator !== 'undefined' ? navigator : null
) {
  if (!win && !nav) {
    return false;
  }
  const ua = String(nav?.userAgent || '');
  if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) {
    return true;
  }
  const platform = String(nav?.platform || '');
  const maxTouchPoints = Number(nav?.maxTouchPoints || 0);
  if (platform === 'MacIntel' && maxTouchPoints > 1) {
    return true;
  }
  const hasCoarse =
    Boolean(win) &&
    typeof win.matchMedia === 'function' &&
    Boolean(
      win.matchMedia('(pointer: coarse)').matches ||
        win.matchMedia('(any-pointer: coarse)').matches
    );
  const hasTouchStart = Boolean(win) && 'ontouchstart' in win;
  return Boolean(hasCoarse || maxTouchPoints > 0 || hasTouchStart);
}

export function applyPlaybackAudioSession(
  nav = typeof navigator !== 'undefined' ? navigator : null
) {
  if (!nav || !nav.audioSession || typeof nav.audioSession !== 'object') {
    return false;
  }
  try {
    if (nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
    return nav.audioSession.type === 'playback';
  } catch {
    return false;
  }
}

export class MobileSilentAudioUnlock {
  constructor({
    win = typeof window !== 'undefined' ? window : null,
    doc = typeof document !== 'undefined' ? document : null,
    nav = typeof navigator !== 'undefined' ? navigator : null,
    createAudio = null,
    audible = true
  } = {}) {
    this.win = win;
    this.doc = doc;
    this.nav = nav;
    this.createAudio = createAudio;
    this.enabled = isMobileSilentBypassTarget(win, nav);
    this.audible = Boolean(audible);
    this.audio = null;
    this.destroyed = false;

    this.onVisibilityChange = () => {
      if (this.doc?.hidden) {
        this.pause();
      }
    };
    this.onPageHideOrBlur = () => {
      this.pause();
    };

    if (this.doc && typeof this.doc.addEventListener === 'function') {
      this.doc.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.win && typeof this.win.addEventListener === 'function') {
      this.win.addEventListener('pagehide', this.onPageHideOrBlur);
      this.win.addEventListener('blur', this.onPageHideOrBlur);
    }
  }

  isHidden() {
    return Boolean(this.doc?.hidden);
  }

  ensureAudio() {
    if (this.audio || this.destroyed) {
      return this.audio;
    }
    let audio = null;
    if (typeof this.createAudio === 'function') {
      audio = this.createAudio();
    } else if (this.doc && typeof this.doc.createElement === 'function') {
      audio = this.doc.createElement('audio');
    } else if (typeof Audio === 'function') {
      audio = new Audio();
    }
    if (!audio) {
      return null;
    }

    audio.loop = true;
    audio.muted = false;
    audio.volume = 1;
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.controls = false;
    if (typeof audio.setAttribute === 'function') {
      audio.setAttribute('playsinline', '');
      audio.setAttribute('webkit-playsinline', '');
      audio.setAttribute('x-webkit-airplay', 'deny');
      audio.setAttribute('aria-hidden', 'true');
    }
    audio.src = SILENT_WAV_DATA_URI;
    this.audio = audio;
    return audio;
  }

  activate() {
    if (this.destroyed || !this.enabled) {
      return false;
    }
    if (!this.audible || this.isHidden()) {
      this.pause();
      return false;
    }

    applyPlaybackAudioSession(this.nav);

    const audio = this.ensureAudio();
    if (!audio || typeof audio.play !== 'function') {
      return false;
    }

    if (audio.paused === false) {
      return true;
    }

    try {
      const result = audio.play();
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  pause() {
    if (this.audio && typeof this.audio.pause === 'function') {
      try {
        this.audio.pause();
      } catch {
        // Ignora erro de pausa em ambientes sem mídia
      }
    }
  }

  setAudible(audible) {
    this.audible = Boolean(audible);
    if (!this.audible) {
      this.pause();
    }
  }

  destroy() {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.pause();
    if (this.audio) {
      try {
        this.audio.src = '';
      } catch {
        // Ignora erro ao limpar src
      }
      this.audio = null;
    }
    if (this.doc && typeof this.doc.removeEventListener === 'function') {
      this.doc.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.win && typeof this.win.removeEventListener === 'function') {
      this.win.removeEventListener('pagehide', this.onPageHideOrBlur);
      this.win.removeEventListener('blur', this.onPageHideOrBlur);
    }
  }
}
