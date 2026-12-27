import {
  getYoutubeProfessorFramePosition,
  YOUTUBE_PROFESSOR_GRID
} from '../logic/room-zero.js';

const MONITOR_SRC = 'assets/images/fase0/youtube/youtube-tela.webp';
const STUDIO_SRC = 'assets/images/fase0/youtube/youtube-cenario.webp';
const PROFESSOR_SHEET_SRC = 'assets/images/fase0/youtube/youtube-professor.webp';

export const YOUTUBE_OVERLAY_ASSET_SRCS = Object.freeze([
  MONITOR_SRC,
  STUDIO_SRC,
  PROFESSOR_SHEET_SRC
]);

let preloadedYoutubeImages = null;

export function preloadYoutubeOverlayAssets({ force = false } = {}) {
  if (typeof Image !== 'function') {
    return [];
  }
  if (preloadedYoutubeImages && !force) {
    return preloadedYoutubeImages;
  }
  preloadedYoutubeImages = YOUTUBE_OVERLAY_ASSET_SRCS.map((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
    return img;
  });
  return preloadedYoutubeImages;
}

// Coordenadas percentuais exatas da janela preta do player dentro de youtube-tela
const PLAYER_BOX = Object.freeze({
  left: '25.95%',
  top: '26.79%',
  width: '33.38%',
  height: '29.80%'
});

const NORMAL_FRAME_MS = 185;
const COMFORT_FRAME_MS = 340;
const YOUTUBE_STYLE_ID = 'mundo-python-youtube-overlay-styles';

function ensureYoutubeStyles() {
  if (typeof document === 'undefined' || document.getElementById(YOUTUBE_STYLE_ID)) {
    return;
  }
  const style = document.createElement('style');
  style.id = YOUTUBE_STYLE_ID;
  style.textContent = `
    @keyframes mpYoutubeSpin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    .mp-youtube-spinner {
      width: clamp(22px, 4.2vw, 38px);
      height: clamp(22px, 4.2vw, 38px);
      border: 4px solid rgba(255, 255, 255, 0.25);
      border-top-color: #ffffff;
      border-radius: 50%;
      animation: mpYoutubeSpin 900ms linear infinite;
    }

    .mp-youtube-spinner--comfort {
      animation: mpYoutubeSpin 1800ms steps(8, end) infinite;
    }
  `;
  document.head.appendChild(style);
}

export class YoutubeOverlay {
  constructor({ onClose = null } = {}) {
    this.onClose = onClose;
    this.visible = false;
    this.comfortMode = false;
    this.lockClose = false;
    this.buffering = false;
    this.currentFrame = 0;
    this.animTimer = null;
    this.rootEl = null;
    this.stageEl = null;
    this.professorEl = null;
    this.playerContentEl = null;
    this.bufferingEl = null;
    this.spinnerEl = null;
    this.closeBtnEl = null;
    this.keydownHandler = null;
    this.hideTimer = null;
    this.openGuardUntil = 0;
  }

  ensureElements() {
    if (this.rootEl || typeof document === 'undefined') {
      return;
    }
    ensureYoutubeStyles();

    const root = document.createElement('div');
    root.className = 'mp-youtube-overlay';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Computador — Aula de Python no YouTube');
    root.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:14',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'background:rgba(9, 10, 16, 0.94)',
      'padding:clamp(8px, 2vh, 20px)',
      'opacity:0',
      'transition:opacity 240ms ease-out',
      'user-select:none'
    ].join(';');

    const stage = document.createElement('div');
    stage.className = 'mp-youtube-overlay__stage';
    stage.style.cssText = [
      'position:relative',
      'aspect-ratio:4 / 3',
      'width:min(100%, calc(100vh * 4 / 3))',
      'max-height:100%',
      'overflow:hidden',
      'border-radius:6px',
      'transform:scale(0.86)',
      'transition:transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
      'box-shadow:0 16px 48px rgba(0, 0, 0, 0.85)'
    ].join(';');

    const monitorImg = document.createElement('img');
    monitorImg.src = MONITOR_SRC;
    monitorImg.alt = 'Monitor retrô exibindo aula de Python no YouTube';
    monitorImg.draggable = false;
    monitorImg.style.cssText = [
      'width:100%',
      'height:100%',
      'display:block',
      'object-fit:cover'
    ].join(';');

    const playerViewport = document.createElement('div');
    playerViewport.style.cssText = [
      'position:absolute',
      `left:${PLAYER_BOX.left}`,
      `top:${PLAYER_BOX.top}`,
      `width:${PLAYER_BOX.width}`,
      `height:${PLAYER_BOX.height}`,
      'border-radius:6px',
      'overflow:hidden',
      'background:#0c0e14'
    ].join(';');

    const studioImg = document.createElement('img');
    studioImg.src = STUDIO_SRC;
    studioImg.alt = 'Estúdio do Curso em Vídeo';
    studioImg.draggable = false;
    studioImg.style.cssText = [
      'position:absolute',
      'inset:0',
      'width:100%',
      'height:100%',
      'object-fit:cover',
      'object-position:center',
      'image-rendering:pixelated'
    ].join(';');

    const professor = document.createElement('div');
    professor.setAttribute('aria-hidden', 'true');
    professor.style.cssText = [
      'position:absolute',
      'left:48%',
      'bottom:0',
      'transform:translateX(-50%)',
      'height:76%',
      'aspect-ratio:192 / 216',
      `background-image:url(${PROFESSOR_SHEET_SRC})`,
      'background-repeat:no-repeat',
      `background-size:${YOUTUBE_PROFESSOR_GRID.cols * 100}% ${YOUTUBE_PROFESSOR_GRID.rows * 100}%`,
      'background-position:0% 0%',
      'image-rendering:pixelated',
      'pointer-events:none'
    ].join(';');

    const crtGlare = document.createElement('div');
    crtGlare.style.cssText = [
      'position:absolute',
      'inset:0',
      'pointer-events:none',
      'background:linear-gradient(135deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.03) 36%, rgba(0,0,0,0) 62%)'
    ].join(';');

    const playerContent = document.createElement('div');
    playerContent.style.cssText = [
      'position:absolute',
      'inset:0',
      'transition:filter 220ms ease'
    ].join(';');

    playerContent.appendChild(studioImg);
    playerContent.appendChild(professor);

    const buffering = document.createElement('div');
    buffering.style.cssText = [
      'position:absolute',
      'inset:0',
      'display:none',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'gap:8px',
      'background:rgba(0, 0, 0, 0.42)',
      'pointer-events:none'
    ].join(';');

    const spinner = document.createElement('div');
    spinner.className = 'mp-youtube-spinner';

    const loadingLabel = document.createElement('div');
    loadingLabel.textContent = 'CARREGANDO...';
    loadingLabel.style.cssText = [
      "font-family:var(--font-arcade, 'Press Start 2P', monospace)",
      'font-size:clamp(6px, 1vw, 9px)',
      'letter-spacing:0.08em',
      'color:#ffffff',
      'text-shadow:0 2px 0 #000000'
    ].join(';');

    buffering.appendChild(spinner);
    buffering.appendChild(loadingLabel);

    playerViewport.appendChild(playerContent);
    playerViewport.appendChild(buffering);
    playerViewport.appendChild(crtGlare);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'SAIR DO PC';
    closeBtn.style.cssText = [
      'position:absolute',
      'right:clamp(10px, 2vw, 18px)',
      'bottom:clamp(10px, 2vh, 18px)',
      'padding:10px 14px',
      "font-family:var(--font-arcade, 'Press Start 2P', monospace)",
      'font-size:clamp(9px, 1.4vw, 11px)',
      'letter-spacing:0.05em',
      'color:#eff0ff',
      'background:#181b27',
      'border:2px solid #f6b94e',
      'border-radius:4px',
      'box-shadow:0 4px 0 #090a10',
      'cursor:pointer'
    ].join(';');
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.close();
    });

    stage.appendChild(monitorImg);
    stage.appendChild(playerViewport);
    stage.appendChild(closeBtn);
    root.appendChild(stage);

    const parent = document.getElementById('app') || document.body;
    parent.appendChild(root);

    this.rootEl = root;
    this.stageEl = stage;
    this.professorEl = professor;
    this.playerContentEl = playerContent;
    this.bufferingEl = buffering;
    this.spinnerEl = spinner;
    this.closeBtnEl = closeBtn;
  }

  setBuffering(active) {
    this.buffering = Boolean(active);
    if (this.buffering) {
      this.stopAnimation();
    }
    if (this.playerContentEl) {
      this.playerContentEl.style.filter = this.buffering ? 'brightness(0.62)' : 'none';
    }
    if (this.bufferingEl) {
      this.bufferingEl.style.display = this.buffering ? 'flex' : 'none';
    }
    if (this.spinnerEl) {
      this.spinnerEl.classList.toggle('mp-youtube-spinner--comfort', this.comfortMode);
    }
  }

  applyFrame(frameIndex) {
    if (!this.professorEl) {
      return;
    }
    const pos = getYoutubeProfessorFramePosition(frameIndex);
    this.professorEl.style.backgroundPosition = `${pos.xPercent.toFixed(4)}% ${pos.yPercent.toFixed(4)}%`;
  }

  show({ comfortMode = false, lockClose = false, initialBuffering = false } = {}) {
    this.comfortMode = Boolean(comfortMode);
    this.lockClose = Boolean(lockClose);
    this.ensureElements();
    if (!this.rootEl) {
      return;
    }

    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }

    this.visible = true;
    this.currentFrame = initialBuffering ? 3 : 0;
    this.openGuardUntil = Date.now() + 320;
    this.applyFrame(this.currentFrame);
    this.setBuffering(Boolean(initialBuffering));
    if (this.closeBtnEl) {
      this.closeBtnEl.style.display = this.lockClose ? 'none' : 'block';
    }

    const enterMs = this.comfortMode ? 120 : 300;
    this.rootEl.style.transition = `opacity ${enterMs}ms ease-out`;
    this.rootEl.style.opacity = '0';
    this.rootEl.style.display = 'flex';
    if (this.stageEl) {
      this.stageEl.style.transition = this.comfortMode
        ? 'none'
        : `transform ${enterMs + 40}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      this.stageEl.style.transform = this.comfortMode ? 'scale(1)' : 'scale(0.92)';
    }

    requestAnimationFrame(() => {
      if (!this.visible || !this.rootEl) {
        return;
      }
      this.rootEl.style.opacity = '1';
      if (this.stageEl) {
        this.stageEl.style.transform = 'scale(1)';
      }
    });

    this.stopAnimation();
    if (!initialBuffering) {
      const frameMs = this.comfortMode ? COMFORT_FRAME_MS : NORMAL_FRAME_MS;
      this.animTimer = setInterval(() => {
        this.currentFrame =
          (this.currentFrame + 1) % YOUTUBE_PROFESSOR_GRID.totalFrames;
        this.applyFrame(this.currentFrame);
      }, frameMs);
    }

    if (!this.keydownHandler && typeof window !== 'undefined') {
      this.keydownHandler = (event) => {
        if (!this.visible || this.lockClose || Date.now() < this.openGuardUntil) {
          return;
        }
        if (
          event.code === 'Escape' ||
          event.code === 'Space' ||
          event.code === 'Enter' ||
          event.code === 'KeyX' ||
          event.code === 'KeyZ'
        ) {
          event.preventDefault();
          event.stopPropagation();
          this.close();
        }
      };
      window.addEventListener('keydown', this.keydownHandler, true);
    }
  }

  stopAnimation() {
    if (this.animTimer) {
      clearInterval(this.animTimer);
      this.animTimer = null;
    }
  }

  close({ force = false } = {}) {
    if (!this.visible || (this.lockClose && !force)) {
      return;
    }
    this.visible = false;
    this.lockClose = false;
    this.stopAnimation();
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler, true);
      this.keydownHandler = null;
    }

    const exitMs = this.comfortMode ? 110 : 220;
    if (this.rootEl) {
      this.rootEl.style.transition = `opacity ${exitMs}ms ease-in`;
      this.rootEl.style.opacity = '0';
    }
    if (this.stageEl && !this.comfortMode) {
      this.stageEl.style.transition = `transform ${exitMs}ms ease-in`;
      this.stageEl.style.transform = 'scale(0.86)';
    }

    if (typeof this.onClose === 'function') {
      this.onClose();
    }

    this.hideTimer = setTimeout(() => {
      this.hideTimer = null;
      if (this.rootEl && !this.visible) {
        this.rootEl.style.display = 'none';
      }
    }, exitMs + 20);
  }

  destroy() {
    this.stopAnimation();
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler, true);
      this.keydownHandler = null;
    }
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    this.rootEl = null;
    this.stageEl = null;
    this.professorEl = null;
    this.visible = false;
  }
}
