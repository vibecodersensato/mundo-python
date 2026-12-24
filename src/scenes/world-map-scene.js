import Phaser from 'phaser';
import {
  computePolylineLength,
  getNextNodeIndex,
  getTrailNodeLabel,
  getTrailNodePosition,
  getTrailSegmentPoints,
  samplePolyline
} from '../logic/world-map-trail.js';

const GAME_WIDTH = 320;
const GAME_HEIGHT = 180;
const TRAIL_SPEED_NORM_PER_SEC = 0.38;
const MIN_TRAVEL_SEC = 0.22;
const STICK_DEADZONE = 0.5;
const MARKER_SIZE = 8;

export class WorldMapScene extends Phaser.Scene {
  constructor() {
    super('WorldMapScene');
    this.currentNode = 0;
    this.targetNode = 0;
    this.isMoving = false;
    this.moveElapsed = 0;
    this.moveDuration = MIN_TRAVEL_SEC;
    this.activeSegment = [];
    this.touchDir = 0;
    this.mapRect = { x: 0, y: 0, w: GAME_WIDTH, h: GAME_HEIGHT };
  }

  create() {
    this.currentNode = 0;
    this.targetNode = 0;
    this.isMoving = false;
    this.touchDir = 0;

    this.cameras.main.setBackgroundColor('#0d1117');

    // Imagem do mapa ajustada com contain para preservar alinhamento exato da trilha
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'mapa-mundo');
    const srcW = bg.width || GAME_WIDTH;
    const srcH = bg.height || GAME_HEIGHT;
    const scale = Math.min(GAME_WIDTH / srcW, GAME_HEIGHT / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    bg.setDisplaySize(drawW, drawH);

    this.mapRect = {
      x: (GAME_WIDTH - drawW) / 2,
      y: (GAME_HEIGHT - drawH) / 2,
      w: drawW,
      h: drawH
    };

    // Marcador provisório em forma de quadrado (alto contraste, borda escura)
    this.markerShadow = this.add
      .rectangle(0, 0, MARKER_SIZE + 2, MARKER_SIZE + 2, 0x0d1117, 0.65)
      .setDepth(9);
    this.marker = this.add
      .rectangle(0, 0, MARKER_SIZE, MARKER_SIZE, 0xfacc15, 1)
      .setStrokeStyle(1.5, 0x0d1117, 1)
      .setDepth(10);

    const startPos = getTrailNodePosition(this.currentNode);
    this.placeMarker(startPos);

    this.setupKeyboard();
    this.createOverlayHud();
    this.updateNodeLabel();

    this.events.once('shutdown', () => this.destroyOverlayHud());
    this.events.once('destroy', () => this.destroyOverlayHud());
  }

  setupKeyboard() {
    if (!this.input?.keyboard) {
      this.cursors = null;
      this.keyA = null;
      this.keyD = null;
      return;
    }
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
  }

  createOverlayHud() {
    this.destroyOverlayHud();

    const root = document.getElementById('app') || document.body;
    const hud = document.createElement('div');
    hud.id = 'world-map-hud';
    hud.style.position = 'fixed';
    hud.style.inset = '0';
    hud.style.pointerEvents = 'none';
    hud.style.display = 'flex';
    hud.style.flexDirection = 'column';
    hud.style.justifyContent = 'space-between';
    hud.style.padding = '12px 16px';
    hud.style.zIndex = '20';
    hud.style.boxSizing = 'border-box';

    const topRow = document.createElement('div');
    topRow.style.display = 'flex';
    topRow.style.justifyContent = 'center';

    const badge = document.createElement('div');
    badge.id = 'world-map-node-label';
    badge.setAttribute('aria-live', 'polite');
    badge.style.fontFamily = '"Press Start 2P", monospace';
    badge.style.fontSize = '12px';
    badge.style.color = '#f6b94e';
    badge.style.backgroundColor = 'rgba(13, 17, 23, 0.85)';
    badge.style.border = '2px solid #f6b94e';
    badge.style.borderRadius = '6px';
    badge.style.padding = '8px 14px';
    badge.style.textShadow = '0 1px 0 #000';
    topRow.appendChild(badge);

    const bottomRow = document.createElement('div');
    bottomRow.style.display = 'flex';
    bottomRow.style.justifyContent = 'space-between';
    bottomRow.style.alignItems = 'center';
    bottomRow.style.gap = '12px';

    const makeArrowButton = (label, ariaLabel, dir) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.setAttribute('aria-label', ariaLabel);
      btn.style.pointerEvents = 'auto';
      btn.style.minWidth = '56px';
      btn.style.minHeight = '56px';
      btn.style.fontFamily = '"Press Start 2P", monospace';
      btn.style.fontSize = '18px';
      btn.style.color = '#ffffff';
      btn.style.backgroundColor = 'rgba(24, 27, 39, 0.82)';
      btn.style.border = '2px solid #f6b94e';
      btn.style.borderRadius = '10px';
      btn.style.cursor = 'pointer';
      btn.style.touchAction = 'none';
      btn.style.userSelect = 'none';

      const press = (event) => {
        event.preventDefault();
        this.touchDir = dir;
        if (!this.isMoving) {
          this.tryStartMove(dir);
        }
      };
      const release = () => {
        if (this.touchDir === dir) {
          this.touchDir = 0;
        }
      };

      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('pointercancel', release);
      return btn;
    };

    const leftBtn = makeArrowButton('←', 'Ir para o ponto anterior', -1);
    const rightBtn = makeArrowButton('→', 'Ir para o próximo ponto', 1);

    bottomRow.append(leftBtn, rightBtn);
    hud.append(topRow, bottomRow);
    root.appendChild(hud);

    this.hudEl = hud;
    this.nodeLabelEl = badge;
  }

  destroyOverlayHud() {
    if (this.hudEl) {
      this.hudEl.remove();
      this.hudEl = null;
      this.nodeLabelEl = null;
    }
    const stale = document.getElementById('world-map-hud');
    if (stale) {
      stale.remove();
    }
  }

  updateNodeLabel() {
    if (this.nodeLabelEl) {
      this.nodeLabelEl.textContent = getTrailNodeLabel(this.currentNode);
    }
  }

  normToWorld(pt) {
    return {
      x: this.mapRect.x + pt.x * this.mapRect.w,
      y: this.mapRect.y + pt.y * this.mapRect.h
    };
  }

  placeMarker(normPos) {
    const pos = this.normToWorld(normPos);
    if (this.marker) {
      this.marker.setPosition(pos.x, pos.y);
    }
    if (this.markerShadow) {
      this.markerShadow.setPosition(pos.x + 1, pos.y + 1.5);
    }
  }

  readDirectionInput() {
    // 1. Botões de toque na tela
    if (this.touchDir !== 0) {
      return this.touchDir;
    }

    // 2. Teclado (setas ou A/D)
    const leftKey = Boolean(this.cursors?.left?.isDown || this.keyA?.isDown);
    const rightKey = Boolean(this.cursors?.right?.isDown || this.keyD?.isDown);
    if (rightKey && !leftKey) return 1;
    if (leftKey && !rightKey) return -1;

    // 3. Joystick padrão (D-pad ou analógico esquerdo)
    const pads = this.input?.gamepad?.gamepads || [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const axisX = pad.leftStick?.x ?? 0;
      if (pad.right || axisX > STICK_DEADZONE) return 1;
      if (pad.left || axisX < -STICK_DEADZONE) return -1;
    }

    return 0;
  }

  tryStartMove(direction) {
    const next = getNextNodeIndex(this.currentNode, direction);
    if (next === this.currentNode) {
      return;
    }
    const segment = getTrailSegmentPoints(this.currentNode, next);
    const length = computePolylineLength(segment);
    this.targetNode = next;
    this.activeSegment = segment;
    this.moveElapsed = 0;
    this.moveDuration = Math.max(MIN_TRAVEL_SEC, length / TRAIL_SPEED_NORM_PER_SEC);
    this.isMoving = true;
  }

  update(_time, delta) {
    if (!this.isMoving) {
      const dir = this.readDirectionInput();
      if (dir !== 0) {
        this.tryStartMove(dir);
      }
      return;
    }

    this.moveElapsed += Math.max(0, delta || 0) / 1000;
    const t = Math.min(1, this.moveElapsed / this.moveDuration);
    const pos = samplePolyline(this.activeSegment, t);
    this.placeMarker(pos);

    if (t >= 1) {
      this.currentNode = this.targetNode;
      this.isMoving = false;
      this.activeSegment = [];
      this.placeMarker(getTrailNodePosition(this.currentNode));
      this.updateNodeLabel();
    }
  }
}
