import {
  getYoutubeProfessorFramePosition,
  YOUTUBE_PROFESSOR_GRID
} from '../logic/room-zero.js';

const MONITOR_SRC = 'assets/images/fase0/youtube/youtube-tela.webp';
const STUDIO_SRC = 'assets/images/fase0/youtube/youtube-cenario.webp';
const PROFESSOR_SHEET_SRC = 'assets/images/fase0/youtube/youtube-professor.webp';

// Coordenadas percentuais exatas da janela preta do player dentro de youtube-tela
const PLAYER_BOX = Object.freeze({
  left: '25.95%',
  top: '26.79%',
  width: '33.38%',
  height: '29.80%'
});

const NORMAL_FRAME_MS = 185;
const COMFORT_FRAME_MS = 340;

export class YoutubeOverlay {
  constructor({ onClose = null } = {}) {
    this.onClose = onClose;
    this.visible = false;
    this.comfortMode = false;
    this.currentFrame = 0;
    this.animTimer = null;
    this.rootEl = null;
    this.professorEl = null;
    this.keydownHandler = null;
    this.openGuardUntil = 0;
  }

  ensureElements() {
    if (this.rootEl || typeof document === 'undefined') {
      return;
    }

    const root = document.createElement('div');
    root.className = 'mp-youtube-overlay';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Computador — Aula de Python no YouTube');
    root.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:90',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'background:rgba(9, 10, 16, 0.94)',
      'padding:clamp(8px, 2vh, 20px)',
      'user-select:none'
    ].join(';');

    const stage = document.createElement('div');
    stage.style.cssText = [
      'position:relative',
      'aspect-ratio:4 / 3',
      'width:min(100%, calc(100vh * 4 / 3))',
      'max-height:100%',
      'overflow:hidden',
      'border-radius:6px',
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

    playerViewport.appendChild(studioImg);
    playerViewport.appendChild(professor);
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
    this.professorEl = professor;
  }

  applyFrame(frameIndex) {
    if (!this.professorEl) {
      return;
    }
    const pos = getYoutubeProfessorFramePosition(frameIndex);
    this.professorEl.style.backgroundPosition = `${pos.xPercent.toFixed(4)}% ${pos.yPercent.toFixed(4)}%`;
  }

  show({ comfortMode = false } = {}) {
    this.comfortMode = Boolean(comfortMode);
    this.ensureElements();
    if (!this.rootEl) {
      return;
    }

    this.visible = true;
    this.currentFrame = 0;
    this.openGuardUntil = Date.now() + 260;
    this.applyFrame(0);
    this.rootEl.style.display = 'flex';

    this.stopAnimation();
    const frameMs = this.comfortMode ? COMFORT_FRAME_MS : NORMAL_FRAME_MS;
    this.animTimer = setInterval(() => {
      this.currentFrame =
        (this.currentFrame + 1) % YOUTUBE_PROFESSOR_GRID.totalFrames;
      this.applyFrame(this.currentFrame);
    }, frameMs);

    if (!this.keydownHandler && typeof window !== 'undefined') {
      this.keydownHandler = (event) => {
        if (!this.visible || Date.now() < this.openGuardUntil) {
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

  close() {
    if (!this.visible) {
      return;
    }
    this.visible = false;
    this.stopAnimation();
    if (this.rootEl) {
      this.rootEl.style.display = 'none';
    }
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler, true);
      this.keydownHandler = null;
    }
    if (typeof this.onClose === 'function') {
      this.onClose();
    }
  }

  destroy() {
    this.stopAnimation();
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler, true);
      this.keydownHandler = null;
    }
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    this.rootEl = null;
    this.professorEl = null;
    this.visible = false;
  }
}
