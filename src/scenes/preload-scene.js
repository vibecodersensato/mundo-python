import Phaser from 'phaser';
import { applyPlaybackAudioSession } from '../audio/silent-mode-audio.js';
import { loadPrefs } from '../logic/prefs.js';
import {
  enqueueBundleAssets,
  registerBundleAnimations
} from '../objects/bundle-loader.js';
import { showLoadError } from '../ui/error-overlay.js';
import { preloadYoutubeOverlayAssets } from '../ui/youtube-overlay.js';
import { preloadWorldMapAssets } from './world-map-scene.js';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
    this.hasLoadError = false;
    this.enterOverlayEl = null;
    this.enterKeyHandler = null;
    this.hasEntered = false;
  }

  preload() {
    this.createLoadingBar();

    this.load.on('progress', (value) => {
      this.updateLoadingBar(value);
    });

    this.load.on('loaderror', (file) => {
      this.hasLoadError = true;
      showLoadError(
        `Não foi possível carregar o recurso "${file?.key || 'desconhecido'}". Clique em recarregar para tentar novamente.`
      );
    });

    enqueueBundleAssets(this, 'critical');
  }

  createLoadingBar() {
    const cx = 160;
    const cy = 92;
    const barW = 168;
    const barH = 12;

    this.loadTitle = this.add
      .text(cx, cy - 26, 'MUNDO PYTHON', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '10px',
        color: '#f6b94e'
      })
      .setOrigin(0.5);

    this.loadLabel = this.add
      .text(cx, cy - 11, 'Carregando... 0%', {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: '8px',
        color: '#c4c5d6'
      })
      .setOrigin(0.5);

    this.loadTrack = this.add.graphics();
    this.loadTrack.fillStyle(0x202331, 1);
    this.loadTrack.fillRect(cx - barW / 2, cy, barW, barH);
    this.loadTrack.lineStyle(2, 0xf6b94e, 1);
    this.loadTrack.strokeRect(cx - barW / 2, cy, barW, barH);

    this.loadFill = this.add.graphics();
    this.loadBarRect = { x: cx - barW / 2 + 2, y: cy + 2, w: barW - 4, h: barH - 4 };
  }

  updateLoadingBar(value) {
    if (!this.loadFill || !this.loadBarRect) {
      return;
    }
    const clamped = Math.max(0, Math.min(1, value));
    const fillW = Math.round(this.loadBarRect.w * clamped);
    this.loadFill.clear();
    if (fillW > 0) {
      this.loadFill.fillStyle(0xf6b94e, 1);
      this.loadFill.fillRect(this.loadBarRect.x, this.loadBarRect.y, fillW, this.loadBarRect.h);
    }
    if (this.loadLabel) {
      this.loadLabel.setText(`Carregando... ${Math.round(clamped * 100)}%`);
    }
  }

  warmPortraitTexture() {
    const smallKey = 'logo-portrait-32';
    if (!this.textures.exists('logo-portrait') || this.textures.exists(smallKey)) {
      return;
    }
    const src = this.textures.get('logo-portrait').getSourceImage();
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, 0, 0, 32, 32);
    }
    this.textures.addCanvas(smallKey, canvas);
  }

  destroyLoadingBar() {
    if (this.loadTitle) this.loadTitle.destroy();
    if (this.loadLabel) this.loadLabel.destroy();
    if (this.loadTrack) this.loadTrack.destroy();
    if (this.loadFill) this.loadFill.destroy();
  }

  cleanupEnterPrompt() {
    if (this.enterKeyHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.enterKeyHandler);
      this.enterKeyHandler = null;
    }
    if (this.enterOverlayEl && this.enterOverlayEl.parentNode) {
      this.enterOverlayEl.parentNode.removeChild(this.enterOverlayEl);
    }
    this.enterOverlayEl = null;
  }

  showEnterPrompt() {
    if (this.hasLoadError || !this.scene.isActive('PreloadScene') || this.enterOverlayEl) {
      return;
    }
    if (this.loadLabel) {
      this.loadLabel.setText('Pronto para começar!');
    }
    if (this.loadTrack) this.loadTrack.setVisible(false);
    if (this.loadFill) this.loadFill.setVisible(false);

    const enterGame = () => {
      if (this.hasEntered || this.hasLoadError || !this.scene.isActive('PreloadScene')) {
        return;
      }
      this.hasEntered = true;
      this.cleanupEnterPrompt();

      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      const prefs = loadPrefs(storage);
      let openingMusic = null;

      if ((prefs?.volumeMusica ?? 0) > 0 && typeof Audio === 'function') {
        applyPlaybackAudioSession();
        openingMusic = new Audio('assets/audio/abertura.mp3');
        openingMusic.loop = true;
        openingMusic.preload = 'auto';
        openingMusic.volume = Math.min(1, Math.max(0, prefs.volumeMusica));
        const p = openingMusic.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      }

      this.destroyLoadingBar();
      this.scene.start('StartScreenScene', { openingMusic });
    };

    if (typeof document === 'undefined') {
      enterGame();
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'preload-enter-overlay';
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:70',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding-top:72px',
      'pointer-events:auto'
    ].join(';');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preload-enter-btn';
    btn.textContent = '▶ JOGAR';
    btn.setAttribute('aria-label', 'Entrar no jogo com som');
    btn.style.cssText = [
      'padding:14px 28px',
      'border:3px solid #f6b94e',
      'border-radius:8px',
      'background:#f6b94e',
      'color:#281900',
      "font-family:'Press Start 2P', monospace",
      'font-size:14px',
      'letter-spacing:0.06em',
      'box-shadow:0 5px 0 #604100',
      'cursor:pointer',
      'touch-action:manipulation'
    ].join(';');

    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      enterGame();
    });

    overlay.appendChild(btn);
    const root = document.getElementById('app') || document.body;
    root.appendChild(overlay);
    this.enterOverlayEl = overlay;

    if (typeof btn.focus === 'function') {
      btn.focus();
    }

    if (typeof window !== 'undefined') {
      this.enterKeyHandler = (event) => {
        if (event.code === 'Space' || event.code === 'Enter') {
          event.preventDefault();
          enterGame();
        }
      };
      window.addEventListener('keydown', this.enterKeyHandler);
    }

    this.events.once('shutdown', () => this.cleanupEnterPrompt());
    this.events.once('destroy', () => this.cleanupEnterPrompt());
  }

  create() {
    if (this.hasLoadError) {
      return;
    }

    this.updateLoadingBar(1);
    if (this.loadLabel) {
      this.loadLabel.setText('Preparando abertura...');
    }

    registerBundleAnimations(this.anims, 'critical');
    this.warmPortraitTexture();
    preloadWorldMapAssets();
    preloadYoutubeOverlayAssets();

    const fontsPromise =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready,
            new Promise((resolve) => setTimeout(resolve, 400))
          ])
        : Promise.resolve();

    fontsPromise.then(() => {
      this.time.delayedCall(120, () => this.showEnterPrompt());
    });
  }
}
