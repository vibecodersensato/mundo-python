import { getSoundEngine } from '../audio/sound-engine.js';
import {
  computeFirstPersonBubbleRect,
  isDialogueAdvanceKeyCode
} from '../logic/dialogue-standard.js';

const STYLE_ELEMENT_ID = 'mundo-python-speech-bubble-styles';
const TYPEWRITER_CHAR_MS = 26;

function ensureSpeechBubbleStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ELEMENT_ID)) {
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
    @keyframes mpBubblePopIn {
      0% {
        opacity: 0;
        transform: translate(-50%, -100%) scale(0.35, 0.25) translateY(12px);
      }
      65% {
        opacity: 1;
        transform: translate(-50%, -100%) scale(1.06, 1.05) translateY(-3px);
      }
      100% {
        opacity: 1;
        transform: translate(-50%, -100%) scale(1, 1) translateY(0);
      }
    }

    @keyframes mpBubbleNextPulse {
      0% {
        transform: translate(-50%, -100%) scale(0.94, 0.92);
      }
      55% {
        transform: translate(-50%, -100%) scale(1.04, 1.03);
      }
      100% {
        transform: translate(-50%, -100%) scale(1, 1);
      }
    }

    @keyframes mpBubblePopOut {
      0% {
        opacity: 1;
        transform: translate(-50%, -100%) scale(1, 1);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -100%) scale(0.5, 0.35) translateY(8px);
      }
    }

    @keyframes mpBubbleArrowBob {
      0%, 100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(3px);
      }
    }

    .mp-speech-bubble {
      position: fixed;
      z-index: 120;
      width: fit-content;
      min-width: 72px;
      max-width: min(360px, 86vw);
      padding: 12px 16px 14px;
      background: #181b27;
      color: #eff0ff;
      font-family: var(--font-arcade, 'Press Start 2P', monospace);
      font-size: clamp(9px, 1.55vw, 12px);
      line-height: 1.7;
      letter-spacing: 0.03em;
      text-shadow: 0 2px 0 #090a10;
      border: 3px solid #f6b94e;
      border-radius: 2px;
      box-shadow:
        inset 3px 3px 0 #2f354c,
        inset -3px -3px 0 #0e1018,
        0 0 0 3px #090a10,
        0 7px 0 rgba(0, 0, 0, 0.72);
      image-rendering: pixelated;
      user-select: none;
      cursor: pointer;
      transform-origin: bottom center;
      transform: translate(-50%, -100%);
    }

    .mp-speech-bubble--enter {
      animation: mpBubblePopIn 260ms cubic-bezier(0.22, 1.28, 0.36, 1) forwards;
    }

    .mp-speech-bubble--pulse {
      animation: mpBubbleNextPulse 180ms cubic-bezier(0.22, 1.2, 0.36, 1) forwards;
    }

    .mp-speech-bubble--exit {
      animation: mpBubblePopOut 150ms ease-in forwards;
      pointer-events: none;
    }

    .mp-speech-bubble--bottom {
      width: fit-content;
      min-width: 72px;
      transform-origin: bottom center;
      transform: translate(-50%, -100%);
    }

    @keyframes mpBubbleBottomIn {
      0% {
        opacity: 0;
        transform: translate(-50%, -100%) translateY(18px) scale(0.92);
      }
      70% {
        opacity: 1;
        transform: translate(-50%, -100%) translateY(-2px) scale(1.02);
      }
      100% {
        opacity: 1;
        transform: translate(-50%, -100%) translateY(0) scale(1);
      }
    }

    @keyframes mpBubbleBottomPulse {
      0% {
        transform: translate(-50%, -100%) scale(0.96);
      }
      60% {
        transform: translate(-50%, -100%) scale(1.02);
      }
      100% {
        transform: translate(-50%, -100%) scale(1);
      }
    }

    @keyframes mpBubbleBottomOut {
      0% {
        opacity: 1;
        transform: translate(-50%, -100%) translateY(0) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -100%) translateY(14px) scale(0.94);
      }
    }

    .mp-speech-bubble--bottom.mp-speech-bubble--enter {
      animation: mpBubbleBottomIn 280ms cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
    }

    .mp-speech-bubble--bottom.mp-speech-bubble--pulse {
      animation: mpBubbleBottomPulse 180ms cubic-bezier(0.22, 1.2, 0.36, 1) forwards;
    }

    .mp-speech-bubble--bottom.mp-speech-bubble--exit {
      animation: mpBubbleBottomOut 170ms ease-in forwards;
      pointer-events: none;
    }

    .mp-speech-bubble--comfort {
      animation: none !important;
      transition: opacity 140ms ease;
    }

    .mp-speech-bubble__text {
      display: block;
      min-height: 1.7em;
      padding-right: 16px;
      word-break: break-word;
    }

    .mp-speech-bubble__arrow {
      position: absolute;
      right: 10px;
      bottom: 7px;
      color: #f6b94e;
      font-size: 9px;
      line-height: 1;
      animation: mpBubbleArrowBob 700ms steps(2, end) infinite;
    }

    .mp-speech-bubble--comfort .mp-speech-bubble__arrow {
      animation: none;
    }

    .mp-speech-bubble__tail {
      position: absolute;
      bottom: -15px;
      width: 24px;
      height: 19px;
      transform: translateX(-50%);
      pointer-events: none;
    }
  `;
  document.head.appendChild(style);
}

export class SpeechBubble {
  constructor({ comfortMode = false, onAdvanceRequest = null } = {}) {
    this.comfortMode = Boolean(comfortMode);
    this.onAdvanceRequest = onAdvanceRequest;
    this.el = null;
    this.textEl = null;
    this.arrowEl = null;
    this.tailEl = null;
    this.lastAnchorX = null;
    this.lastAnchorY = null;
    this.currentMode = 'anchored';
    this.fullText = '';
    this.visibleChars = 0;
    this.typeTimer = null;
    this.hideTimer = null;
    this.isTyping = false;
    this.isOpen = false;
    this.isPaused = false;

    this.onGlobalKeyDown = (event) => {
      if (!this.isOpen || this.isPaused || event.repeat) {
        return;
      }
      if (!isDialogueAdvanceKeyCode(event.code)) {
        return;
      }
      if (typeof this.onAdvanceRequest === 'function') {
        event.preventDefault();
        this.onAdvanceRequest();
      }
    };

    this.onViewportResize = () => {
      if (!this.isOpen || this.isPaused) {
        return;
      }
      this.syncPosition();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onGlobalKeyDown);
      window.addEventListener('resize', this.onViewportResize);
      window.addEventListener('orientationchange', this.onViewportResize);
    }
  }

  getGameScreenRect() {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return { left: 0, top: 0, width: 1280, height: 720 };
    }
    const candidates = [
      document.querySelector('.mp-youtube-overlay:not([hidden]) .mp-youtube-overlay__stage'),
      document.querySelector('#world-map-stage'),
      document.querySelector('#game-container canvas'),
      document.getElementById('game-container')
    ];
    for (const node of candidates) {
      if (!node || typeof node.getBoundingClientRect !== 'function') {
        continue;
      }
      const rect = node.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        return {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height
        };
      }
    }
    return {
      left: 0,
      top: 0,
      width: window.innerWidth || 1280,
      height: window.innerHeight || 720
    };
  }

  positionInGameLowerQuarter() {
    if (!this.el) {
      return;
    }
    const gameRect = this.getGameScreenRect();
    const pos = computeFirstPersonBubbleRect(gameRect);
    this.el.style.left = `${pos.left}px`;
    this.el.style.top = `${pos.top}px`;
    this.el.style.bottom = 'auto';
    this.el.style.maxWidth = `${pos.maxWidth}px`;
  }

  syncPosition() {
    if (!this.el) {
      return;
    }
    if (this.currentMode === 'bottom') {
      this.positionInGameLowerQuarter();
      return;
    }
    if (Number.isFinite(this.lastAnchorX) && Number.isFinite(this.lastAnchorY)) {
      this.setPosition(this.lastAnchorX, this.lastAnchorY);
    }
  }

  ensureElements() {
    if (this.el || typeof document === 'undefined') {
      return;
    }
    ensureSpeechBubbleStyles();

    const el = document.createElement('div');
    el.className = 'mp-speech-bubble';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');

    const textEl = document.createElement('span');
    textEl.className = 'mp-speech-bubble__text';

    const arrowEl = document.createElement('span');
    arrowEl.className = 'mp-speech-bubble__arrow';
    arrowEl.textContent = '▼';
    arrowEl.style.visibility = 'hidden';

    // Cauda em pixel art 16 bits conectada sem costura ao interior do balão
    const tailEl = document.createElement('div');
    tailEl.className = 'mp-speech-bubble__tail';
    tailEl.innerHTML = `
      <svg width="24" height="19" viewBox="0 0 24 19" shape-rendering="crispEdges" aria-hidden="true">
        <rect x="6" y="0" width="12" height="7" fill="#181b27"/>
        <rect x="3" y="4" width="3" height="6" fill="#f6b94e"/>
        <rect x="18" y="4" width="3" height="6" fill="#f6b94e"/>
        <rect x="0" y="7" width="3" height="3" fill="#090a10"/>
        <rect x="21" y="7" width="3" height="3" fill="#090a10"/>
        <rect x="6" y="7" width="12" height="3" fill="#181b27"/>
        <rect x="3" y="10" width="3" height="3" fill="#090a10"/>
        <rect x="18" y="10" width="3" height="3" fill="#090a10"/>
        <rect x="6" y="10" width="3" height="3" fill="#f6b94e"/>
        <rect x="15" y="10" width="3" height="3" fill="#f6b94e"/>
        <rect x="9" y="10" width="6" height="3" fill="#181b27"/>
        <rect x="6" y="13" width="3" height="3" fill="#090a10"/>
        <rect x="15" y="13" width="3" height="3" fill="#090a10"/>
        <rect x="9" y="13" width="6" height="3" fill="#f6b94e"/>
        <rect x="9" y="16" width="6" height="3" fill="#090a10"/>
      </svg>
    `;

    el.appendChild(textEl);
    el.appendChild(arrowEl);
    el.appendChild(tailEl);

    el.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      if (typeof this.onAdvanceRequest === 'function') {
        this.onAdvanceRequest();
      }
    });

    const root = document.getElementById('app') || document.body;
    root.appendChild(el);

    this.el = el;
    this.textEl = textEl;
    this.arrowEl = arrowEl;
    this.tailEl = tailEl;
  }

  setPosition(anchorX, anchorY) {
    if (!this.el || typeof window === 'undefined') {
      return;
    }
    this.lastAnchorX = anchorX;
    this.lastAnchorY = anchorY;

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const rect = this.el.getBoundingClientRect();
    const bubbleWidth = rect.width > 20 ? rect.width : Math.min(280, vw * 0.78);
    const halfWidth = bubbleWidth / 2;
    const clampedX = Math.max(halfWidth + 12, Math.min(vw - halfWidth - 12, anchorX));
    // Mantém a ponta da alça (15px) sempre a ~4px acima do topo da cabeça em qualquer resolução
    const targetBottomY = anchorY - 19;
    const clampedY = Math.max(84, Math.min(vh - 36, targetBottomY));

    this.el.style.left = `${Math.round(clampedX)}px`;
    this.el.style.top = `${Math.round(clampedY)}px`;

    if (this.tailEl) {
      const bubbleLeft = clampedX - halfWidth;
      const tailX = Math.max(18, Math.min(bubbleWidth - 18, anchorX - bubbleLeft));
      this.tailEl.style.left = `${Math.round(tailX)}px`;
    }
  }

  showLine(
    text,
    {
      x,
      y,
      mode = 'anchored',
      comfortMode = this.comfortMode,
      isContinuation = false
    } = {}
  ) {
    this.comfortMode = Boolean(comfortMode);
    this.ensureElements();
    if (!this.el) {
      return;
    }

    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    this.stopTypewriter();

    this.fullText = String(text ?? '');
    this.isOpen = true;
    this.isPaused = false;
    this.el.style.display = 'block';
    this.el.style.visibility = 'visible';
    this.el.style.pointerEvents = 'auto';
    this.el.classList.remove(
      'mp-speech-bubble--enter',
      'mp-speech-bubble--pulse',
      'mp-speech-bubble--exit',
      'mp-speech-bubble--bottom',
      'mp-speech-bubble--comfort'
    );

    const isBottom = mode === 'bottom';
    this.currentMode = isBottom ? 'bottom' : 'anchored';
    if (isBottom) {
      this.el.classList.add('mp-speech-bubble--bottom');
      if (this.tailEl) {
        this.tailEl.style.display = 'none';
      }
      this.positionInGameLowerQuarter();
    } else {
      this.el.style.bottom = '';
      this.el.style.maxWidth = '';
      if (this.tailEl) {
        this.tailEl.style.display = 'block';
      }
    }

    if (this.comfortMode) {
      this.el.classList.add('mp-speech-bubble--comfort');
      this.el.style.opacity = '1';
    } else {
      // Reinicia animação CSS com reflow limpo
      void this.el.offsetWidth;
      this.el.classList.add(
        isContinuation ? 'mp-speech-bubble--pulse' : 'mp-speech-bubble--enter'
      );
    }

    if (!isBottom && Number.isFinite(x) && Number.isFinite(y)) {
      this.setPosition(x, y);
    }
    requestAnimationFrame(() => {
      if (this.isOpen && !this.isPaused) {
        this.syncPosition();
      }
    });

    if (this.comfortMode) {
      this.completeTyping();
      return;
    }

    this.visibleChars = 0;
    this.isTyping = true;
    this.textEl.textContent = '';
    this.arrowEl.style.visibility = 'hidden';
    this.startTypewriter();
  }

  startTypewriter() {
    this.stopTypewriter();
    if (!this.isTyping || this.isPaused) {
      return;
    }
    this.typeTimer = setInterval(() => {
      if (this.isPaused) {
        return;
      }
      this.visibleChars += 1;
      const nextChar = this.fullText.charAt(this.visibleChars - 1);
      this.textEl.textContent = this.fullText.slice(0, this.visibleChars);
      getSoundEngine().playDialogueBlip(nextChar, this.visibleChars);
      this.syncPosition();
      if (this.visibleChars >= this.fullText.length) {
        this.completeTyping();
      }
    }, TYPEWRITER_CHAR_MS);
  }

  setPaused(paused) {
    const next = Boolean(paused);
    if (this.isPaused === next) {
      return;
    }
    this.isPaused = next;
    if (next) {
      this.stopTypewriter();
      if (this.el) {
        this.el.style.visibility = 'hidden';
        this.el.style.pointerEvents = 'none';
      }
      return;
    }
    if (this.isOpen && this.el) {
      this.el.style.visibility = 'visible';
      this.el.style.pointerEvents = 'auto';
      if (this.isTyping) {
        this.startTypewriter();
      }
    }
  }

  stopTypewriter() {
    if (this.typeTimer) {
      clearInterval(this.typeTimer);
      this.typeTimer = null;
    }
  }

  completeTyping() {
    this.stopTypewriter();
    this.isTyping = false;
    this.visibleChars = this.fullText.length;
    if (this.textEl) {
      this.textEl.textContent = this.fullText;
    }
    if (this.arrowEl) {
      this.arrowEl.style.visibility = 'visible';
    }
    this.syncPosition();
  }

  hide() {
    this.stopTypewriter();
    this.isTyping = false;
    this.isOpen = false;
    if (!this.el) {
      return;
    }
    if (this.comfortMode) {
      this.el.style.display = 'none';
      return;
    }
    this.el.classList.remove('mp-speech-bubble--enter', 'mp-speech-bubble--pulse');
    this.el.classList.add('mp-speech-bubble--exit');
    this.hideTimer = setTimeout(() => {
      this.hideTimer = null;
      if (this.el && !this.isOpen) {
        this.el.style.display = 'none';
      }
    }, 160);
  }

  destroy() {
    this.stopTypewriter();
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onGlobalKeyDown);
      window.removeEventListener('resize', this.onViewportResize);
      window.removeEventListener('orientationchange', this.onViewportResize);
    }
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
    this.textEl = null;
    this.arrowEl = null;
    this.tailEl = null;
    this.isOpen = false;
    this.isTyping = false;
  }
}
