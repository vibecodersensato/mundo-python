import Phaser from 'phaser';
import { getSoundEngine } from '../audio/sound-engine.js';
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
    this.enterGamepadRaf = null;
    this.urdumeLogoSprite = null;
    this.urdumeCaptionTop = null;
    this.urdumeCaptionBottom = null;
    this.hasEntered = false;
  }

  preload() {
    this.cameras.main.setBackgroundColor('#000000');
    this.createUrdumeCaption();
    this.createLoadingBar();

    this.load.on('filecomplete-spritesheet-logo-urdume', () => {
      this.ensureUrdumeLogo();
    });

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

  createUrdumeCaption() {
    this.urdumeCaptionTop = this.add
      .text(160, 96, 'FEITO COM', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6px',
        color: '#8ce0c0'
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.urdumeCaptionBottom = this.add
      .text(160, 108, 'URDUME', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '9px',
        color: '#8ce0c0'
      })
      .setOrigin(0.5)
      .setDepth(10);
  }

  ensureUrdumeLogo() {
    if (this.urdumeLogoSprite || !this.textures.exists('logo-urdume')) {
      return;
    }

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const prefs = loadPrefs(storage);
    const comfortMode = Boolean(prefs?.confortoVisual);

    if (!this.anims.exists('logo-urdume-spin')) {
      this.anims.create({
        key: 'logo-urdume-spin',
        frames: this.anims.generateFrameNumbers('logo-urdume', { start: 0, end: 23 }),
        frameRate: 24,
        repeat: -1
      });
    }

    this.urdumeLogoSprite = this.add
      .sprite(160, 62, 'logo-urdume', 0)
      .setOrigin(0.5)
      .setScale(0.42)
      .setDepth(10);

    if (!comfortMode) {
      this.urdumeLogoSprite.play('logo-urdume-spin');
    }
  }

  createLoadingBar() {
    const cx = 160;
    const barY = 140;
    const barW = 168;
    const barH = 10;

    this.loadLabel = this.add
      .text(cx, barY - 11, 'Carregando... 0%', {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: '8px',
        color: '#c4c5d6'
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.loadTrack = this.add.graphics().setDepth(10);
    this.loadTrack.fillStyle(0x202331, 1);
    this.loadTrack.fillRect(cx - barW / 2, barY, barW, barH);
    this.loadTrack.lineStyle(2, 0xf6b94e, 1);
    this.loadTrack.strokeRect(cx - barW / 2, barY, barW, barH);

    this.loadFill = this.add.graphics().setDepth(10);
    this.loadBarRect = { x: cx - barW / 2 + 2, y: barY + 2, w: barW - 4, h: barH - 4 };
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
    if (this.loadLabel) {
      this.loadLabel.destroy();
      this.loadLabel = null;
    }
    if (this.loadTrack) {
      this.loadTrack.destroy();
      this.loadTrack = null;
    }
    if (this.loadFill) {
      this.loadFill.destroy();
      this.loadFill = null;
    }
  }

  destroyBranding() {
    if (this.urdumeLogoSprite) {
      this.urdumeLogoSprite.destroy();
      this.urdumeLogoSprite = null;
    }
    if (this.urdumeCaptionTop) {
      this.urdumeCaptionTop.destroy();
      this.urdumeCaptionTop = null;
    }
    if (this.urdumeCaptionBottom) {
      this.urdumeCaptionBottom.destroy();
      this.urdumeCaptionBottom = null;
    }
  }

  cleanupEnterPrompt() {
    if (this.enterGamepadRaf !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.enterGamepadRaf);
      this.enterGamepadRaf = null;
    }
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

    this.ensureUrdumeLogo();
    this.destroyLoadingBar();

    const enterGame = () => {
      if (this.hasEntered || this.hasLoadError || !this.scene.isActive('PreloadScene')) {
        return;
      }
      this.hasEntered = true;
      this.cleanupEnterPrompt();

      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      const prefs = loadPrefs(storage);
      const sound = getSoundEngine();
      sound.setVolumes({
        musicVolume: prefs.volumeMusica,
        sfxVolume: prefs.volumeEfeitos
      });
      sound.unlock();
      sound.preloadSfx();
      sound.playMusic('abertura', { loop: true });

      this.destroyBranding();
      this.scene.start('StartScreenScene');
    };

    if (typeof document === 'undefined') {
      enterGame();
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'preload-enter-overlay';
    overlay.style.cssText = [
      'position:fixed',
      'left:0',
      'right:0',
      'bottom:clamp(22px, 11vh, 84px)',
      'z-index:70',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'pointer-events:none'
    ].join(';');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preload-enter-btn';
    btn.textContent = '▶ JOGAR';
    btn.setAttribute('aria-label', 'Entrar no jogo com som');
    btn.style.cssText = [
      'pointer-events:auto',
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
        if (
          event.code === 'Space' ||
          event.code === 'Enter' ||
          event.code === 'KeyZ' ||
          event.code === 'KeyX'
        ) {
          event.preventDefault();
          enterGame();
        }
      };
      window.addEventListener('keydown', this.enterKeyHandler);

      // Suporte a joystick já na pré-tela ▶ JOGAR via Web Gamepad API
      if (
        typeof requestAnimationFrame === 'function' &&
        typeof navigator !== 'undefined' &&
        typeof navigator.getGamepads === 'function'
      ) {
        const isAnyPadButtonPressed = () => {
          const pads = navigator.getGamepads() || [];
          for (const pad of pads) {
            if (pad && pad.connected && pad.buttons?.some((b) => b?.pressed)) {
              return true;
            }
          }
          return false;
        };
        let prevPressed = isAnyPadButtonPressed();
        const pollPreloadGamepad = () => {
          if (this.hasEntered || !this.enterOverlayEl) {
            this.enterGamepadRaf = null;
            return;
          }
          const nowPressed = isAnyPadButtonPressed();
          if (nowPressed && !prevPressed) {
            enterGame();
            return;
          }
          prevPressed = nowPressed;
          this.enterGamepadRaf = requestAnimationFrame(pollPreloadGamepad);
        };
        this.enterGamepadRaf = requestAnimationFrame(pollPreloadGamepad);
      }
    }

    this.events.once('shutdown', () => this.cleanupEnterPrompt());
    this.events.once('destroy', () => this.cleanupEnterPrompt());
  }

  create() {
    if (this.hasLoadError) {
      return;
    }

    this.ensureUrdumeLogo();
    this.updateLoadingBar(1);
    if (this.loadLabel) {
      this.loadLabel.setText('Pronto!');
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
