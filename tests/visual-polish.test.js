import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  computeParallaxOffset,
  getBadgeIndicatorPositions,
  getSceneryGroundOffset,
  PARALLAX_LAYERS
} from '../src/logic/parallax.js';

const MOUNTAIN_PATH = resolve(
  process.cwd(),
  'public/assets/images/fase1/fundo/fundo-2-montanha.png'
);

const BIG_TREE_PATH = resolve(
  process.cwd(),
  'public/assets/images/fase1/cenario/arvore-grande.png'
);

function decodePngRgba(pngBuffer) {
  const width = pngBuffer.readUInt32BE(16);
  const height = pngBuffer.readUInt32BE(20);
  const colorType = pngBuffer[25];
  const bytesPerPixel = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;

  const idatChunks = [];
  let offset = 8;
  while (offset < pngBuffer.length) {
    const length = pngBuffer.readUInt32BE(offset);
    const type = pngBuffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') {
      idatChunks.push(pngBuffer.subarray(offset + 8, offset + 8 + length));
    }
    offset += 12 + length;
  }

  const raw = inflateSync(Buffer.concat(idatChunks));
  const stride = width * bytesPerPixel;
  const recon = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const dstStart = y * stride;
    for (let i = 0; i < stride; i += 1) {
      const val = raw[rowStart + i];
      const a = i >= bytesPerPixel ? recon[dstStart + i - bytesPerPixel] : 0;
      const b = y > 0 ? recon[dstStart - stride + i] : 0;
      const c = y > 0 && i >= bytesPerPixel ? recon[dstStart - stride + i - bytesPerPixel] : 0;
      let out = val;
      if (filter === 1) {
        out = (val + a) & 0xff;
      } else if (filter === 2) {
        out = (val + b) & 0xff;
      } else if (filter === 3) {
        out = (val + Math.floor((a + b) / 2)) & 0xff;
      } else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        out = (val + pr) & 0xff;
      }
      recon[dstStart + i] = out;
    }
  }

  return { width, height, colorType, stride, data: recon };
}

function hasOpaquePixelOnBottomRow(pngBuffer) {
  const { width, height, colorType, stride, data } = decodePngRgba(pngBuffer);
  if (colorType !== 6) {
    return true;
  }
  const lastRowStart = (height - 1) * stride;
  for (let x = 0; x < width; x += 1) {
    if (data[lastRowStart + x * 4 + 3] >= 128) {
      return true;
    }
  }
  return false;
}

function hasOpaquePixelInRect(pngBuffer, { x0, y0, x1, y1 }) {
  const { colorType, stride, data } = decodePngRgba(pngBuffer);
  if (colorType !== 6) {
    return true;
  }
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      if (data[y * stride + x * 4 + 3] > 0) {
        return true;
      }
    }
  }
  return false;
}

describe('visual polish and parallax regression', () => {
  it('fundo-2-montanha chega até a borda inferior da imagem sem corte', () => {
    const png = readFileSync(MOUNTAIN_PATH);
    expect(hasOpaquePixelOnBottomRow(png)).toBe(true);
  });

  it('arvore-grande não possui arbusto cortado no canto inferior esquerdo', () => {
    const png = readFileSync(BIG_TREE_PATH);
    expect(hasOpaquePixelInRect(png, { x0: 0, y0: 72, x1: 25, y1: 96 })).toBe(false);
  });

  it('camadas de fundo têm fatores crescentes de paralaxe e movimento suave', () => {
    expect(PARALLAX_LAYERS.length).toBe(5);
    for (let i = 1; i < PARALLAX_LAYERS.length; i += 1) {
      expect(PARALLAX_LAYERS[i].factor).toBeGreaterThan(PARALLAX_LAYERS[i - 1].factor);
    }
    expect(PARALLAX_LAYERS[0].factor).toBeGreaterThan(0);

    const farOffset = computeParallaxOffset({
      scrollX: 200,
      elapsedS: 2,
      factor: PARALLAX_LAYERS[1].factor,
      driftSpeed: PARALLAX_LAYERS[1].driftSpeed
    });
    const nearOffset = computeParallaxOffset({
      scrollX: 200,
      elapsedS: 2,
      factor: PARALLAX_LAYERS[4].factor,
      driftSpeed: PARALLAX_LAYERS[4].driftSpeed
    });
    expect(nearOffset).toBeGreaterThan(farOffset);
    expect(farOffset).toBeGreaterThan(0);
  });

  it('enfeites apoiados no chão descem para encostar no solo e cipós suspensos não', () => {
    const grounded = [
      'arbusto',
      'arvore-grande',
      'cogumelos',
      'pedra-grande',
      'pedra-media',
      'pedra-pequena',
      'placa-seta',
      'samambaia',
      'toco-arvore',
      'tronco-caido'
    ];
    for (const key of grounded) {
      expect(getSceneryGroundOffset(key)).toBeGreaterThanOrEqual(4);
    }
    expect(getSceneryGroundOffset('cipo-topo')).toBe(0);
    expect(getSceneryGroundOffset('cipo-arco')).toBe(0);
  });

  it('posiciona crachá no peito do professor e coração de proteção acima da cabeça', () => {
    const rightPos = getBadgeIndicatorPositions({ x: 100, y: 160, facingRight: true });
    const leftPos = getBadgeIndicatorPositions({ x: 100, y: 160, facingRight: false });

    // Crachá no peito (entre y - 14 e y - 8, acompanhando o lado virado)
    expect(rightPos.badge.y).toBeGreaterThanOrEqual(146);
    expect(rightPos.badge.y).toBeLessThanOrEqual(152);
    expect(rightPos.badge.x).toBeGreaterThan(100);
    expect(leftPos.badge.x).toBeLessThan(100);

    // Coração acima da cabeça (acima de y - 30)
    expect(rightPos.heart.y).toBeLessThanOrEqual(128);
    expect(rightPos.heart.x).toBe(100);
  });
});
