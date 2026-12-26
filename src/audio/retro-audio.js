export class RetroAudio {
  constructor({ musicVolume = 0.5, sfxVolume = 0.7 } = {}) {
    this.ctx = null;
    this.musicVolume = musicVolume;
    this.sfxVolume = sfxVolume;
    this.muted = false;

    this.unlock = () => {
      if (typeof window === 'undefined') {
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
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

    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.unlock, { once: true });
      window.addEventListener('keydown', this.unlock, { once: true });
    }
  }

  setVolumes({ musicVolume, sfxVolume }) {
    if (typeof musicVolume === 'number') {
      this.musicVolume = Math.min(1, Math.max(0, musicVolume));
    }
    if (typeof sfxVolume === 'number') {
      this.sfxVolume = Math.min(1, Math.max(0, sfxVolume));
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  playTone({ freqStart = 440, freqEnd = 440, duration = 0.1, type = 'square' }) {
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
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.unlock);
      window.removeEventListener('keydown', this.unlock);
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
  }
}
