function isTouchDevice() {
  if (typeof window === 'undefined') {
    return false;
  }
  const hasCoarse =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const hasTouch =
    typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0;
  return Boolean(hasCoarse || hasTouch);
}

export function isPortraitOnTouchDevice() {
  if (typeof window === 'undefined' || !isTouchDevice()) {
    return false;
  }
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(orientation: portrait)').matches;
  }
  return window.innerHeight > window.innerWidth;
}

export class OrientationWatcher {
  constructor(onChange) {
    this.onChange = onChange;
    this.lastPortrait = null;

    this.check = () => {
      const portrait = isPortraitOnTouchDevice();
      if (portrait !== this.lastPortrait) {
        this.lastPortrait = portrait;
        if (typeof this.onChange === 'function') {
          this.onChange(portrait);
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.check);
      window.addEventListener('orientationchange', this.check);
      this.check();
    }
  }

  destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.check);
      window.removeEventListener('orientationchange', this.check);
    }
  }
}
