export const PORTRAIT_HANDHELD_CLASS = 'mp-portrait-handheld';
export const PORTRAIT_MAX_WIDTH = 900;

export function detectTouchCapability(
  win = typeof window !== 'undefined' ? window : null,
  nav = typeof navigator !== 'undefined' ? navigator : null
) {
  if (!win && !nav) {
    return false;
  }
  const hasCoarse =
    Boolean(win) &&
    typeof win.matchMedia === 'function' &&
    Boolean(
      win.matchMedia('(pointer: coarse)').matches ||
        win.matchMedia('(any-pointer: coarse)').matches
    );
  const hasTouch = Boolean(nav) && Number(nav.maxTouchPoints || 0) > 0;
  const hasTouchStart = Boolean(win) && 'ontouchstart' in win;
  return Boolean(hasCoarse || hasTouch || hasTouchStart);
}

export function isCompactMobileViewport(
  win = typeof window !== 'undefined' ? window : null,
  nav = typeof navigator !== 'undefined' ? navigator : null
) {
  if (detectTouchCapability(win, nav)) {
    return true;
  }
  if (!win) {
    return false;
  }
  const width = Number(win.innerWidth || 0);
  return Number.isFinite(width) && width > 0 && width <= PORTRAIT_MAX_WIDTH;
}

export function isPortraitHandheldViewport({ width, height, isTouch = false } = {}) {
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return false;
  }
  if (height <= width) {
    return false;
  }
  return Boolean(isTouch || width <= PORTRAIT_MAX_WIDTH);
}

export class ViewportLayoutController {
  constructor({
    targetEl = typeof document !== 'undefined' ? document.documentElement : null,
    win = typeof window !== 'undefined' ? window : null,
    doc = typeof document !== 'undefined' ? document : null,
    nav = typeof navigator !== 'undefined' ? navigator : null,
    refreshScale,
    onChange
  } = {}) {
    this.targetEl = targetEl;
    this.win = win;
    this.doc = doc;
    this.nav = nav;
    this.refreshScale = refreshScale;
    this.onChange = onChange;
    this.isPortraitHandheld = null;
    this.delayedTimers = [];

    this.preventGestureZoom = (event) => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
    };

    this.preventMultiTouchZoom = (event) => {
      if (
        event?.touches &&
        event.touches.length > 1 &&
        typeof event.preventDefault === 'function'
      ) {
        event.preventDefault();
      }
    };

    this.sync = () => {
      if (!this.win) {
        return false;
      }
      if (typeof this.win.scrollTo === 'function') {
        this.win.scrollTo(0, 0);
      }
      const vvWidth = Number(this.win.visualViewport?.width || 0);
      const vvHeight = Number(this.win.visualViewport?.height || 0);
      const width = vvWidth > 0 ? vvWidth : Number(this.win.innerWidth || 0);
      const height = vvHeight > 0 ? vvHeight : Number(this.win.innerHeight || 0);
      const next = isPortraitHandheldViewport({
        width,
        height,
        isTouch: detectTouchCapability(this.win, this.nav)
      });

      const changed = next !== this.isPortraitHandheld;
      this.isPortraitHandheld = next;

      if (this.targetEl?.classList) {
        this.targetEl.classList.toggle(PORTRAIT_HANDHELD_CLASS, next);
      }

      if (typeof this.refreshScale === 'function') {
        this.refreshScale(next);
      }

      if (changed && typeof this.onChange === 'function') {
        this.onChange(next);
      }

      return next;
    };

    this.scheduleSync = () => {
      this.sync();
      this.clearDelayedTimers();
      if (typeof setTimeout === 'function') {
        // iOS Safari atualiza innerWidth/innerHeight e layout fixed 100–350 ms após orientationchange
        this.delayedTimers.push(setTimeout(() => this.sync(), 120));
        this.delayedTimers.push(setTimeout(() => this.sync(), 350));
      }
    };

    if (this.doc && typeof this.doc.addEventListener === 'function') {
      this.doc.addEventListener('gesturestart', this.preventGestureZoom, { passive: false });
      this.doc.addEventListener('gesturechange', this.preventGestureZoom, { passive: false });
      this.doc.addEventListener('gestureend', this.preventGestureZoom, { passive: false });
      this.doc.addEventListener('touchstart', this.preventMultiTouchZoom, { passive: false });
      this.doc.addEventListener('touchmove', this.preventMultiTouchZoom, { passive: false });
    }

    if (this.win && typeof this.win.addEventListener === 'function') {
      this.win.addEventListener('resize', this.sync);
      this.win.addEventListener('orientationchange', this.scheduleSync);
      if (this.win.visualViewport && typeof this.win.visualViewport.addEventListener === 'function') {
        this.win.visualViewport.addEventListener('resize', this.sync);
        this.win.visualViewport.addEventListener('scroll', this.sync);
      }
      this.sync();
    }
  }

  clearDelayedTimers() {
    for (const timer of this.delayedTimers) {
      clearTimeout(timer);
    }
    this.delayedTimers = [];
  }

  destroy() {
    this.clearDelayedTimers();
    if (this.doc && typeof this.doc.removeEventListener === 'function') {
      this.doc.removeEventListener('gesturestart', this.preventGestureZoom);
      this.doc.removeEventListener('gesturechange', this.preventGestureZoom);
      this.doc.removeEventListener('gestureend', this.preventGestureZoom);
      this.doc.removeEventListener('touchstart', this.preventMultiTouchZoom);
      this.doc.removeEventListener('touchmove', this.preventMultiTouchZoom);
    }
    if (this.win && typeof this.win.removeEventListener === 'function') {
      this.win.removeEventListener('resize', this.sync);
      this.win.removeEventListener('orientationchange', this.scheduleSync);
      if (
        this.win.visualViewport &&
        typeof this.win.visualViewport.removeEventListener === 'function'
      ) {
        this.win.visualViewport.removeEventListener('resize', this.sync);
        this.win.visualViewport.removeEventListener('scroll', this.sync);
      }
    }
    if (this.targetEl?.classList) {
      this.targetEl.classList.remove(PORTRAIT_HANDHELD_CLASS);
    }
  }
}
