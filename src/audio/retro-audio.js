import { MobileSilentAudioUnlock } from './silent-mode-audio.js';
import { getSoundEngine } from './sound-engine.js';

export class RetroAudio {
  constructor({
    musicVolume = 0.5,
    sfxVolume = 0.7,
    win,
    doc,
    nav,
    silentUnlock = null
  } = {}) {
    const isIsolated =
      win !== undefined || doc !== undefined || nav !== undefined || silentUnlock !== null;
    this.sharedEngine = isIsolated ? null : getSoundEngine();

    if (this.sharedEngine) {
      this.sharedEngine.setVolumes({ musicVolume, sfxVolume });
      this.unlock = () => this.sharedEngine.unlock();
      return;
    }

    const resolvedWin = win !== undefined ? win : typeof window !== 'undefined' ? window : null;
    const resolvedDoc = doc !== undefined ? doc : typeof document !== 'undefined' ? document : null;
    const resolvedNav = nav !== undefined ? nav : typeof navigator !== 'undefined' ? navigator : null;

    this.win = resolvedWin;
    this.ctx = null;
    this.musicVolume = musicVolume;
    this.sfxVolume = sfxVolume;
    this.muted = false;
    this.silentUnlock =
      silentUnlock ||
      new MobileSilentAudioUnlock({
        win: resolvedWin,
        doc: resolvedDoc,
        nav: resolvedNav,
        audible: this.isAudible()
      });

    this.unlock = () => {
      if (!this.win) {
        return;
      }
      if (this.isAudible() && this.silentUnlock) {
        this.silentUnlock.activate();
      }
      const AudioCtx = this.win.AudioContext || this.win.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };

    if (this.win && typeof this.win.addEventListener === 'function') {
      this.win.addEventListener('pointerdown', this.unlock);
      this.win.addEventListener('touchstart', this.unlock);
      this.win.addEventListener('keydown', this.unlock);
    }
  }

  isAudible() {
    if (this.sharedEngine) {
      return this.sharedEngine.isAudible();
    }
    return !this.muted && (this.musicVolume > 0 || this.sfxVolume > 0);
  }

  setVolumes({ musicVolume, sfxVolume }) {
    if (this.sharedEngine) {
      this.sharedEngine.setVolumes({ musicVolume, sfxVolume });
      return;
    }
    if (typeof musicVolume === 'number') {
      this.musicVolume = Math.min(1, Math.max(0, musicVolume));
    }
    if (typeof sfxVolume === 'number') {
      this.sfxVolume = Math.min(1, Math.max(0, sfxVolume));
    }
    if (this.silentUnlock) {
      this.silentUnlock.setAudible(this.isAudible());
    }
  }

  setMuted(muted) {
    if (this.sharedEngine) {
      this.sharedEngine.setMuted(muted);
      return;
    }
    this.muted = Boolean(muted);
    if (this.silentUnlock) {
      this.silentUnlock.setAudible(this.isAudible());
    }
  }

  playTone({ freqStart = 440, freqEnd = 440, duration = 0.1, type = 'square' }) {
    if (this.sharedEngine) {
      this.sharedEngine.playTone({ freqStart, freqEnd, duration, type });
      return;
    }
    if (this.muted || this.sfxVolume <= 0 || !this.ctx || this.ctx.state !== 'running') {
      return;
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(this.sfxVolume * 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playSfx(kind) {
    if (this.sharedEngine) {
      this.sharedEngine.playSfx(kind);
      return;
    }
    switch (kind) {
      case 'jump':
        this.playTone({ freqStart: 280, freqEnd: 560, duration: 0.11, type: 'square' });
        break;
      case 'block':
        this.playTone({ freqStart: 220, freqEnd: 110, duration: 0.08, type: 'triangle' });
        break;
      case 'collect':
        this.playTone({ freqStart: 580, freqEnd: 880, duration: 0.12, type: 'sine' });
        break;
      case 'stomp':
        this.playTone({ freqStart: 320, freqEnd: 140, duration: 0.12, type: 'square' });
        break;
      case 'hurt':
        this.playTone({ freqStart: 190, freqEnd: 75, duration: 0.2, type: 'sawtooth' });
        break;
      case 'victory':
        this.playTone({ freqStart: 523, freqEnd: 784, duration: 0.28, type: 'triangle' });
        break;
      case 'creak':
        this.playTone({ freqStart: 150, freqEnd: 95, duration: 0.09, type: 'sawtooth' });
        break;
      case 'splash':
        this.playTone({ freqStart: 420, freqEnd: 120, duration: 0.24, type: 'triangle' });
        break;
      case 'gameover':
        this.playTone({ freqStart: 330, freqEnd: 110, duration: 0.45, type: 'triangle' });
        break;
      default:
        break;
    }
  }

  destroy() {
    if (this.sharedEngine) {
      return;
    }
    if (this.win && typeof this.win.removeEventListener === 'function') {
      this.win.removeEventListener('pointerdown', this.unlock);
      this.win.removeEventListener('touchstart', this.unlock);
      this.win.removeEventListener('keydown', this.unlock);
    }
    if (this.silentUnlock && typeof this.silentUnlock.destroy === 'function') {
      this.silentUnlock.destroy();
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
  }
}
