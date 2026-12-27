import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  detectTouchCapability,
  isCompactMobileViewport,
  isPortraitHandheldViewport,
  PORTRAIT_HANDHELD_CLASS,
  ViewportLayoutController
} from '../src/ui/viewport-layout.js';
import {
  getPauseButtonIconSvg,
  PAUSE_BUTTON_ID,
  PauseButton
} from '../src/ui/pause-button.js';
import {
  resolveActionSlideState,
  resolveDpadSlideAction
} from '../src/input/touch-input.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');

function createFakeClassList() {
  const set = new Set();
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    toggle: (cls, force) => {
      if (force === undefined) {
        if (set.has(cls)) {
          set.delete(cls);
          return false;
        }
        set.add(cls);
        return true;
      }
      if (force) {
        set.add(cls);
        return true;
      }
      set.delete(cls);
      return false;
    },
    contains: (cls) => set.has(cls)
  };
}

function createFakeDomEnv() {
  const byId = new Map();
  const children = [];

  const createEl = (tag) => {
    const listeners = new Map();
    const attrs = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      _id: '',
      get id() {
        return this._id;
      },
      set id(val) {
        if (this._id && byId.get(this._id) === this) {
          byId.delete(this._id);
        }
        this._id = val;
        if (val) {
          byId.set(val, this);
        }
      },
      className: '',
      dataset: {},
      hidden: false,
      innerHTML: '',
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      addEventListener: (ev, fn) => listeners.set(ev, fn),
      removeEventListener: (ev) => listeners.delete(ev),
      click: () => {
        const fn = listeners.get('click');
        if (fn) {
          fn({ preventDefault: vi.fn(), stopPropagation: vi.fn() });
        }
      },
      blur: vi.fn(),
      remove: () => {
        if (el._id && byId.get(el._id) === el) {
          byId.delete(el._id);
        }
        const idx = children.indexOf(el);
        if (idx >= 0) {
          children.splice(idx, 1);
        }
      }
    };
    return el;
  };

  const root = {
    children,
    appendChild: (el) => {
      children.push(el);
      return el;
    }
  };

  const doc = {
    body: root,
    getElementById: (id) => (id === 'app' ? root : byId.get(id) ?? null),
    createElement: createEl
  };

  return { doc, root, children };
}

describe('experiência mobile global, retrato/paisagem e botão de pausa único', () => {
  it('menu Controle exibe as 4 opções de tamanho incluindo Gigante', () => {
    const pauseOverlayCode = fs.readFileSync(
      path.join(APP_ROOT, 'src/ui/pause-overlay.js'),
      'utf8'
    );
    expect(pauseOverlayCode).toContain("{ value: 'pequeno', label: 'Pequeno' }");
    expect(pauseOverlayCode).toContain("{ value: 'medio', label: 'Médio' }");
    expect(pauseOverlayCode).toContain("{ value: 'grande', label: 'Grande' }");
    expect(pauseOverlayCode).toContain("{ value: 'gigante', label: 'Gigante' }");

    const tokensCss = fs.readFileSync(path.join(APP_ROOT, 'src/ui/tokens.css'), 'utf8');
    expect(tokensCss).toContain('.touch-controls--gigante .button-touch-arcade');

    // Emulação mobile / tela pequena detecta suporte a toque mesmo antes do primeiro toque
    expect(detectTouchCapability({ ontouchstart: null, matchMedia: () => ({ matches: false }) }, { maxTouchPoints: 0 })).toBe(true);
    expect(isCompactMobileViewport({ innerWidth: 390, matchMedia: () => ({ matches: false }) }, { maxTouchPoints: 0 })).toBe(true);
    expect(isCompactMobileViewport({ innerWidth: 1280, matchMedia: () => ({ matches: false }) }, { maxTouchPoints: 0 })).toBe(false);
    expect(pauseOverlayCode).toContain('isCompactMobileViewport()');
  });

  it('nenhuma cena bloqueia ou pausa por orientação retrato e manifesto usa orientation any', () => {
    const scenesDir = path.join(APP_ROOT, 'src/scenes');
    const sceneFiles = fs.readdirSync(scenesDir).filter((f) => f.endsWith('.js'));

    for (const file of sceneFiles) {
      const code = fs.readFileSync(path.join(scenesDir, file), 'utf8');
      expect(code).not.toContain("applyPauseReason('portrait')");
      expect(code).not.toContain('OrientationWatcher');
      expect(code).not.toContain('touchTamanho');
      expect(code).not.toContain('touchPosicao');
    }

    const manifest = JSON.parse(
      fs.readFileSync(path.join(APP_ROOT, 'public/manifest.webmanifest'), 'utf8')
    );
    expect(manifest.orientation).toBe('any');
  });

  it('detecta modo portátil em retrato mobile e aplica classe de layout sem cobrir a área de jogo', () => {
    expect(isPortraitHandheldViewport({ width: 390, height: 844, isTouch: true })).toBe(true);
    expect(isPortraitHandheldViewport({ width: 844, height: 390, isTouch: true })).toBe(false);
    expect(isPortraitHandheldViewport({ width: 1280, height: 720, isTouch: false })).toBe(false);
    expect(isPortraitHandheldViewport({ width: 420, height: 760, isTouch: false })).toBe(true);

    const tokensCss = fs.readFileSync(path.join(APP_ROOT, 'src/ui/tokens.css'), 'utf8');
    expect(tokensCss).toContain(`html.${PORTRAIT_HANDHELD_CLASS} #game-container`);
    expect(tokensCss).toContain(`html.${PORTRAIT_HANDHELD_CLASS} .touch-controls`);
    expect(tokensCss).toContain(`html.${PORTRAIT_HANDHELD_CLASS} .under-construction-banner`);
    expect(tokensCss).toContain(
      `html.${PORTRAIT_HANDHELD_CLASS}[data-touch-pos='baixa'] .under-construction-banner`
    );
    expect(tokensCss).toContain(`html.${PORTRAIT_HANDHELD_CLASS} #world-map-hud`);
    expect(tokensCss).toContain(`html.${PORTRAIT_HANDHELD_CLASS} #world-map-stage`);
    expect(tokensCss).toContain(`html.${PORTRAIT_HANDHELD_CLASS} .mp-youtube-overlay`);
    expect(tokensCss).toContain(`html.${PORTRAIT_HANDHELD_CLASS} .mp-speech-bubble--bottom`);
    expect(tokensCss).not.toContain('grid-template-columns: repeat(2');
    expect(tokensCss).toContain('.credits-dialog__body');
    expect(tokensCss).toContain('.credits-dialog__footer');
    expect(tokensCss).toContain('html.mp-portrait-handheld.mp-start-screen-active #game-container');
    expect(tokensCss).toContain('html.mp-portrait-handheld .mp-unified-hud');
    expect(tokensCss).toContain("html.mp-portrait-handheld[data-touch-pos='alta'] .mp-unified-hud");

    const worldMapCode = fs.readFileSync(
      path.join(APP_ROOT, 'src/scenes/world-map-scene.js'),
      'utf8'
    );
    expect(worldMapCode).toContain('new TouchInput(');
    expect(worldMapCode).not.toContain('world-map-node-label');

    const youtubeCode = fs.readFileSync(
      path.join(APP_ROOT, 'src/ui/youtube-overlay.js'),
      'utf8'
    );
    expect(youtubeCode).toContain("'z-index:14'");
  });

  it('reage à mudança entre retrato e paisagem atualizando classe e chamando scale.refresh sem reiniciar cena', () => {
    const listeners = new Map();
    const fakeWin = {
      innerWidth: 390,
      innerHeight: 844,
      matchMedia: () => ({ matches: true }),
      addEventListener: (ev, fn) => listeners.set(ev, fn),
      removeEventListener: (ev) => listeners.delete(ev)
    };
    const fakeTarget = { classList: createFakeClassList() };
    const refreshScale = vi.fn();
    const onChange = vi.fn();

    const controller = new ViewportLayoutController({
      targetEl: fakeTarget,
      win: fakeWin,
      nav: { maxTouchPoints: 5 },
      refreshScale,
      onChange
    });

    expect(fakeTarget.classList.contains(PORTRAIT_HANDHELD_CLASS)).toBe(true);
    expect(refreshScale).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);

    // Gira para paisagem
    fakeWin.innerWidth = 844;
    fakeWin.innerHeight = 390;
    listeners.get('orientationchange')();

    expect(fakeTarget.classList.contains(PORTRAIT_HANDHELD_CLASS)).toBe(false);
    expect(refreshScale).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(false);

    controller.destroy();
    expect(listeners.size).toBe(0);
  });

  it('PauseButton mantém exatamente um botão padronizado no DOM sem duplicação no TouchInput ou HealthHud', () => {
    const prevDoc = globalThis.document;
    const { doc, root, children } = createFakeDomEnv();
    globalThis.document = doc;

    try {
      const first = new PauseButton({ root, onClick: vi.fn() });
      expect(children).toHaveLength(1);
      expect(first.el.id).toBe(PAUSE_BUTTON_ID);
      expect(first.el.innerHTML).toContain('<svg');

      // Criar uma segunda instância substitui a primeira (nunca duplica)
      const second = new PauseButton({ root, onClick: vi.fn() });
      expect(children).toHaveLength(1);
      expect(second.el.id).toBe(PAUSE_BUTTON_ID);

      second.destroy();
      expect(children).toHaveLength(0);
    } finally {
      globalThis.document = prevDoc;
    }

    const touchCode = fs.readFileSync(path.join(APP_ROOT, 'src/input/touch-input.js'), 'utf8');
    expect(touchCode).not.toContain('touch-controls__pause');

    const healthHudCode = fs.readFileSync(path.join(APP_ROOT, 'src/ui/health-hud.js'), 'utf8');
    expect(healthHudCode).toContain('PauseButton');
    expect(healthHudCode).not.toContain("text(PAUSE_BTN_X, PAUSE_BTN_Y, 'II'");
  });

  it('acionar o botão único de pausa dispara o callback da cena e suporta alternância para modo fechar', () => {
    const prevDoc = globalThis.document;
    const { doc, root } = createFakeDomEnv();
    globalThis.document = doc;

    try {
      const onClick = vi.fn();
      const btn = new PauseButton({ root, onClick });

      expect(btn.el.dataset.mode).toBe('pause');
      expect(btn.el.innerHTML).toBe(getPauseButtonIconSvg('pause'));

      btn.el.click();
      expect(onClick).toHaveBeenCalledTimes(1);

      btn.setMode('close', 'Fechar Tamagotchi');
      expect(btn.el.dataset.mode).toBe('close');
      expect(btn.el.getAttribute('aria-label')).toBe('Fechar Tamagotchi');
      expect(btn.el.innerHTML).toBe(getPauseButtonIconSvg('close'));

      btn.setMode('pause', 'Pausar');
      expect(btn.el.dataset.mode).toBe('pause');
      expect(btn.el.innerHTML).toBe(getPauseButtonIconSvg('pause'));

      btn.destroy();
    } finally {
      globalThis.document = prevDoc;
    }
  });

  it('resolveDpadSlideAction alterna direção ao arrastar o dedo entre as setas esquerda e direita', () => {
    const leftRect = { left: 16, right: 90 };
    const rightRect = { left: 98, right: 172 };

    // Midpoint = 94
    expect(resolveDpadSlideAction({ clientX: 50, leftRect, rightRect })).toBe('left');
    expect(resolveDpadSlideAction({ clientX: 94, leftRect, rightRect })).toBe('left');
    expect(resolveDpadSlideAction({ clientX: 95, leftRect, rightRect })).toBe('right');
    expect(resolveDpadSlideAction({ clientX: 150, leftRect, rightRect })).toBe('right');
    expect(resolveDpadSlideAction({ clientX: Number.NaN, leftRect, rightRect })).toBe(null);
  });

  it('resolveActionSlideState permite deslizar de Correr para Pular mantendo a corrida ativa', () => {
    const runRect = { left: 200, right: 274 };
    const jumpRect = { left: 282, right: 356 };

    // Midpoint = 278
    expect(resolveActionSlideState({ current: 'run', clientX: 250, runRect, jumpRect })).toBe('run');
    expect(resolveActionSlideState({ current: 'run', clientX: 280, runRect, jumpRect })).toBe('run+jump');
    expect(resolveActionSlideState({ current: 'run+jump', clientX: 310, runRect, jumpRect })).toBe('run+jump');
    expect(resolveActionSlideState({ current: 'run+jump', clientX: 240, runRect, jumpRect })).toBe('run');
    expect(resolveActionSlideState({ current: 'jump', clientX: 240, runRect, jumpRect })).toBe('jump');
  });

  it('mantém alinhamento entre desenho e área sensível após retrato → paisagem → retrato sem translateZ(0) e resetando scroll', () => {
    const tokensCss = fs.readFileSync(path.join(APP_ROOT, 'src/ui/tokens.css'), 'utf8');
    expect(tokensCss).not.toContain('transform: translateZ(0)');
    expect(tokensCss).not.toContain('-webkit-transform: translateZ(0)');
    expect(tokensCss).toContain('height: 100dvh;');
    expect(tokensCss).toContain('overscroll-behavior: none;');

    // No modo portátil em retrato, .touch-controls participa do fluxo flex de #app (position: relative; flex: 1 1 auto)
    const portraitTouchRule = tokensCss.match(
      /html\.mp-portrait-handheld\s+\.touch-controls\s*\{[\s\S]*?\}/
    );
    expect(portraitTouchRule).not.toBeNull();
    expect(portraitTouchRule[0]).toContain('position: relative;');
    expect(portraitTouchRule[0]).toContain('flex: 1 1 auto;');

    const winListeners = new Map();
    const vvListeners = new Map();
    const scrollTo = vi.fn();
    const fakeWin = {
      innerWidth: 390,
      innerHeight: 844,
      scrollTo,
      visualViewport: {
        width: 390,
        height: 844,
        offsetTop: 0,
        addEventListener: (ev, fn) => vvListeners.set(ev, fn),
        removeEventListener: (ev) => vvListeners.delete(ev)
      },
      matchMedia: () => ({ matches: true }),
      addEventListener: (ev, fn) => winListeners.set(ev, fn),
      removeEventListener: (ev) => winListeners.delete(ev)
    };
    const fakeTarget = { classList: createFakeClassList() };

    const controller = new ViewportLayoutController({
      targetEl: fakeTarget,
      win: fakeWin,
      nav: { maxTouchPoints: 5 },
      refreshScale: vi.fn()
    });

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(vvListeners.has('scroll')).toBe(true);

    // Retrato → Paisagem → Retrato
    fakeWin.innerWidth = 844;
    fakeWin.innerHeight = 390;
    fakeWin.visualViewport.width = 844;
    fakeWin.visualViewport.height = 390;
    winListeners.get('orientationchange')();
    expect(fakeTarget.classList.contains(PORTRAIT_HANDHELD_CLASS)).toBe(false);

    fakeWin.innerWidth = 390;
    fakeWin.innerHeight = 844;
    fakeWin.visualViewport.width = 390;
    fakeWin.visualViewport.height = 844;
    winListeners.get('orientationchange')();
    expect(fakeTarget.classList.contains(PORTRAIT_HANDHELD_CLASS)).toBe(true);
    expect(scrollTo.mock.calls.length).toBeGreaterThanOrEqual(3);

    controller.destroy();
    expect(vvListeners.size).toBe(0);
  });

  it('bloqueia zoom acidental com dois dedos e gestos pinch sem interferir em toques simples', () => {
    const indexHtml = fs.readFileSync(path.join(APP_ROOT, 'index.html'), 'utf8');
    expect(indexHtml).toContain('maximum-scale=1.0');
    expect(indexHtml).toContain('user-scalable=no');

    const tokensCss = fs.readFileSync(path.join(APP_ROOT, 'src/ui/tokens.css'), 'utf8');
    expect(tokensCss).toContain('touch-action: none;');
    expect(tokensCss).toContain('touch-action: pan-y;');

    const docListeners = new Map();
    const fakeDoc = {
      addEventListener: (ev, fn, opts) => docListeners.set(ev, { fn, opts }),
      removeEventListener: (ev) => docListeners.delete(ev)
    };
    const fakeWin = {
      innerWidth: 390,
      innerHeight: 844,
      scrollTo: vi.fn(),
      matchMedia: () => ({ matches: true }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    };

    const controller = new ViewportLayoutController({
      targetEl: { classList: createFakeClassList() },
      win: fakeWin,
      doc: fakeDoc,
      nav: { maxTouchPoints: 5 }
    });

    // Gestos nativos do iOS Safari são sempre bloqueados com passive: false
    for (const evName of ['gesturestart', 'gesturechange', 'gestureend']) {
      const entry = docListeners.get(evName);
      expect(entry).toBeDefined();
      expect(entry.opts).toEqual({ passive: false });
      const preventDefault = vi.fn();
      entry.fn({ preventDefault });
      expect(preventDefault).toHaveBeenCalledTimes(1);
    }

    // Dois dedos em touchstart / touchmove são bloqueados; um dedo permanece livre
    for (const evName of ['touchstart', 'touchmove']) {
      const entry = docListeners.get(evName);
      expect(entry).toBeDefined();
      expect(entry.opts).toEqual({ passive: false });

      const singlePrevent = vi.fn();
      entry.fn({ touches: [{ identifier: 1 }], preventDefault: singlePrevent });
      expect(singlePrevent).not.toHaveBeenCalled();

      const multiPrevent = vi.fn();
      entry.fn({ touches: [{ identifier: 1 }, { identifier: 2 }], preventDefault: multiPrevent });
      expect(multiPrevent).toHaveBeenCalledTimes(1);
    }

    controller.destroy();
    expect(docListeners.size).toBe(0);
  });
});
