const OVERLAY_ID = 'iris-transition-overlay';
const BG_COLOR = '#0d1117';
const DEFAULT_DURATION_MS = 450;

let overlayEl = null;
let activeRafId = null;

function ensureOverlay() {
  if (overlayEl && overlayEl.isConnected) {
    return overlayEl;
  }
  const existing = document.getElementById(OVERLAY_ID);
  if (existing) {
    overlayEl = existing;
    return overlayEl;
  }
  const el = document.createElement('div');
  el.id = OVERLAY_ID;
  el.style.position = 'fixed';
  el.style.inset = '0';
  el.style.backgroundColor = BG_COLOR;
  el.style.pointerEvents = 'none';
  el.style.zIndex = '900';
  el.style.willChange = 'mask-image, -webkit-mask-image';
  el.hidden = true;
  (document.getElementById('app') || document.body).appendChild(el);
  overlayEl = el;
  return el;
}

function getMaxRadius(x, y) {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const dx = Math.max(x, vw - x);
  const dy = Math.max(y, vh - y);
  return Math.ceil(Math.hypot(dx, dy)) + 8;
}

function applyCircleMask(el, x, y, radius) {
  const r = Math.max(0, radius);
  const mask =
    r <= 0.5
      ? 'none'
      : `radial-gradient(circle at ${x}px ${y}px, transparent ${r}px, #000 ${r + 1.5}px)`;
  el.style.maskImage = mask;
  el.style.webkitMaskImage = mask;
}

function cancelActiveAnimation() {
  if (activeRafId !== null) {
    cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
}

export function getElementViewportCenter(el) {
  if (!el || typeof el.getBoundingClientRect !== 'function') {
    return {
      x: (window.innerWidth || 1280) / 2,
      y: (window.innerHeight || 720) / 2
    };
  }
  const rect = el.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2
  };
}

export function getPhaserPointViewportCenter(scene, worldX, worldY) {
  const cam = scene?.cameras?.main;
  const canvas = scene?.game?.canvas;
  if (!cam || !canvas || !cam.worldView?.width || !cam.worldView?.height) {
    return {
      x: (window.innerWidth || 1280) / 2,
      y: (window.innerHeight || 720) / 2
    };
  }
  const rect = canvas.getBoundingClientRect();
  const nx = (worldX - cam.worldView.x) / cam.worldView.width;
  const ny = (worldY - cam.worldView.y) / cam.worldView.height;
  return {
    x: rect.left + nx * rect.width,
    y: rect.top + ny * rect.height
  };
}

export function playIrisClose({
  x,
  y,
  getCenter,
  durationMs = DEFAULT_DURATION_MS,
  onComplete
} = {}) {
  cancelActiveAnimation();
  const el = ensureOverlay();
  const resolveCenter = () => {
    if (typeof getCenter === 'function') {
      const pt = getCenter();
      if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        return pt;
      }
    }
    return {
      x: Number.isFinite(x) ? x : (window.innerWidth || 1280) / 2,
      y: Number.isFinite(y) ? y : (window.innerHeight || 720) / 2
    };
  };

  const initial = resolveCenter();
  const maxR = getMaxRadius(initial.x, initial.y);

  el.hidden = false;
  el.style.pointerEvents = 'auto';
  applyCircleMask(el, initial.x, initial.y, maxR);

  const startTime = performance.now();

  const step = (now) => {
    const progress = Math.min(1, (now - startTime) / durationMs);
    // Ease-in suave para fechar acompanhando o personagem
    const eased = progress * progress;
    const center = resolveCenter();
    const curMaxR = getMaxRadius(center.x, center.y);
    const radius = curMaxR * (1 - eased);
    applyCircleMask(el, center.x, center.y, radius);

    if (progress < 1) {
      activeRafId = requestAnimationFrame(step);
      return;
    }

    activeRafId = null;
    applyCircleMask(el, center.x, center.y, 0);
    if (typeof onComplete === 'function') {
      onComplete();
    }
  };

  activeRafId = requestAnimationFrame(step);
}

export function playIrisOpen({
  x,
  y,
  getCenter,
  durationMs = DEFAULT_DURATION_MS,
  onComplete
} = {}) {
  cancelActiveAnimation();
  const el = ensureOverlay();
  const resolveCenter = () => {
    if (typeof getCenter === 'function') {
      const pt = getCenter();
      if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        return pt;
      }
    }
    return {
      x: Number.isFinite(x) ? x : (window.innerWidth || 1280) / 2,
      y: Number.isFinite(y) ? y : (window.innerHeight || 720) / 2
    };
  };

  const initial = resolveCenter();
  el.hidden = false;
  el.style.pointerEvents = 'none';
  applyCircleMask(el, initial.x, initial.y, 0);

  const startTime = performance.now();

  const step = (now) => {
    const progress = Math.min(1, (now - startTime) / durationMs);
    // Ease-out suave para abrir acompanhando o personagem em movimento
    const eased = 1 - (1 - progress) * (1 - progress);
    const center = resolveCenter();
    const curMaxR = getMaxRadius(center.x, center.y);
    const radius = curMaxR * eased;
    applyCircleMask(el, center.x, center.y, radius);

    if (progress < 1) {
      activeRafId = requestAnimationFrame(step);
      return;
    }

    activeRafId = null;
    el.hidden = true;
    applyCircleMask(el, center.x, center.y, curMaxR);
    if (typeof onComplete === 'function') {
      onComplete();
    }
  };

  activeRafId = requestAnimationFrame(step);
}

export function holdIrisClosed() {
  cancelActiveAnimation();
  const el = ensureOverlay();
  el.hidden = false;
  el.style.pointerEvents = 'auto';
  applyCircleMask(el, 0, 0, 0);
}
