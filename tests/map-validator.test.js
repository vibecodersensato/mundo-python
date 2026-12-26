import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateStageMap } from '../src/logic/map-validator.js';

const MAPS_DIR = resolve(process.cwd(), 'public/assets/maps');

function makeSyntheticMap({
  width = 180,
  height = 12,
  gapStart = null,
  gapWidth = 0,
  stepCol = null,
  stepHeight = 0,
  includeCheckpoint = true,
  includeEnd = true,
  pendrives = [1, 2, 3]
} = {}) {
  const data = new Array(width * height).fill(0);
  const baseRow = 10;

  for (let col = 0; col < width; col += 1) {
    if (gapStart !== null && col >= gapStart && col < gapStart + gapWidth) {
      continue;
    }
    const topRow = stepCol !== null && col >= stepCol ? baseRow - stepHeight : baseRow;
    for (let row = topRow; row < height; row += 1) {
      data[row * width + col] = 1;
    }
  }

  const objects = [
    { id: 1, type: 'inicio', x: 32, y: (baseRow - 1) * 16 }
  ];
  if (includeCheckpoint) {
    objects.push({ id: 2, type: 'ponto-retorno', x: 1400, y: (baseRow - 1) * 16 });
  }
  if (includeEnd) {
    objects.push({ id: 3, type: 'fim', x: (width - 4) * 16, y: (baseRow - 1) * 16 });
  }
  pendrives.forEach((slot, idx) => {
    objects.push({
      id: 10 + idx,
      type: 'pendrive',
      x: 300 + idx * 400,
      y: (baseRow - 2) * 16,
      properties: [{ name: 'slot', type: 'int', value: slot }]
    });
  });

  return {
    width,
    height,
    tilewidth: 16,
    tileheight: 16,
    layers: [
      { type: 'tilelayer', name: 'terreno', data },
      { type: 'objectgroup', name: 'objetos', objects }
    ]
  };
}

describe('map-validator — conferência automática de fases', () => {
  it('aprova fase válida do Mundo 1 com buraco de até 3 casas, degrau até 3 e 3 pendrives', () => {
    const map = makeSyntheticMap({ gapStart: 40, gapWidth: 3, stepCol: 80, stepHeight: 3 });
    const result = validateStageMap(map, { mapName: '1-1.json', world: 1 });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('acusa ausência de ponto de retorno, fim ou pendrives diferentes de 3', () => {
    const missing = makeSyntheticMap({
      includeCheckpoint: false,
      includeEnd: false,
      pendrives: [1, 2]
    });
    const result = validateStageMap(missing, { mapName: 'quebrada.json', world: 1 });
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toEqual(
      expect.arrayContaining(['MISSING_CHECKPOINT', 'MISSING_END', 'INVALID_PENDRIVE_COUNT'])
    );
    expect(result.errors.every((e) => e.mapName === 'quebrada.json')).toBe(true);
  });

  it('reprova buraco largo demais apontando coluna e aplica limite de 5 casas nos Mundos 2-4', () => {
    const mapGap4 = makeSyntheticMap({ gapStart: 50, gapWidth: 4 });
    const world1 = validateStageMap(mapGap4, { mapName: '1-2.json', world: 1 });
    expect(world1.valid).toBe(false);
    expect(world1.errors[0].code).toBe('GAP_TOO_WIDE');
    expect(world1.errors[0].column).toBe(50);

    const world2Ok = validateStageMap(mapGap4, { mapName: '2-1.json', world: 2 });
    expect(world2Ok.valid).toBe(true);

    const mapGap6 = makeSyntheticMap({ gapStart: 50, gapWidth: 6 });
    const world2Fail = validateStageMap(mapGap6, { mapName: '2-2.json', world: 2 });
    expect(world2Fail.valid).toBe(false);
    expect(world2Fail.errors[0].code).toBe('GAP_TOO_WIDE');
  });

  it('reprova degrau mais alto que 3 casas sem café apontando a coluna exata', () => {
    const highStep = makeSyntheticMap({ stepCol: 72, stepHeight: 4 });
    const result = validateStageMap(highStep, { mapName: '1-3.json', world: 1 });
    expect(result.valid).toBe(false);
    expect(result.errors[0].code).toBe('STEP_TOO_HIGH');
    expect(result.errors[0].column).toBe(72);
  });

  it('aprova degrau maior que 3 casas quando existe plataforma ou bloco de apoio alcançável', () => {
    const highStepWithPlatform = makeSyntheticMap({ stepCol: 72, stepHeight: 5 });
    highStepWithPlatform.layers[1].objects.push({
      id: 98,
      type: 'plataforma',
      x: 68 * 16,
      y: 7 * 16,
      width: 3 * 16,
      height: 16,
      properties: [{ name: 'sprite', type: 'string', value: 'plataforma-bloco' }]
    });
    const result = validateStageMap(highStepWithPlatform, { mapName: '1-2.json', world: 1 });
    expect(result.valid).toBe(true);
  });

  it('reprova bloco com item baixo demais para o jogador entrar embaixo', () => {
    const lowBlock = makeSyntheticMap();
    lowBlock.layers[1].objects.push({
      id: 99,
      type: 'bloco-entrada',
      x: 160,
      y: 128,
      width: 16,
      height: 16,
      properties: [{ name: 'conteudo', type: 'string', value: 'cafe' }]
    });
    const result = validateStageMap(lowBlock, { mapName: '1-1.json', world: 1 });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'LOW_ITEM_BLOCK_CLEARANCE')).toBe(true);
  });

  it('valida todos os arquivos JSON reais em public/assets/maps/', () => {
    const files = readdirSync(MAPS_DIR).filter((name) => name.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const raw = JSON.parse(readFileSync(resolve(MAPS_DIR, file), 'utf-8'));
      const worldMatch = file.match(/mundo-(\d+)-/);
      const world = worldMatch ? Number(worldMatch[1]) : 1;
      const result = validateStageMap(raw, { mapName: file, world });
      if (!result.valid) {
        console.error(result.errors.map((e) => e.message).join('\n'));
      }
      expect(result.valid, result.errors.map((e) => e.message).join('; ')).toBe(true);
    }
  });
});
