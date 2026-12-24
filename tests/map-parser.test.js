import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EXPECTED_TILE_SIZE,
  MAX_MAP_WIDTH_TILES,
  MIN_MAP_WIDTH_TILES,
  parseTestMap
} from '../src/logic/map-parser.js';

const TEST_MAP_PATH = resolve(process.cwd(), 'public/assets/maps/fase-teste.json');
const LOGO_ASSET_PATH = resolve(process.cwd(), 'public/assets/logo.png');

describe('map-parser — validação e contrato do mapa da fase de teste', () => {
  it('dimensões e grade da fase de teste', () => {
    const raw = JSON.parse(readFileSync(TEST_MAP_PATH, 'utf-8'));
    const parsed = parseTestMap(raw);

    expect(parsed.tileSize).toBe(EXPECTED_TILE_SIZE);
    expect(parsed.widthTiles).toBeGreaterThanOrEqual(MIN_MAP_WIDTH_TILES);
    expect(parsed.widthTiles).toBeLessThanOrEqual(MAX_MAP_WIDTH_TILES);
    expect(parsed.start).toBeDefined();
    expect(parsed.checkpoint).not.toBeNull();
    expect(parsed.end).not.toBeNull();
    expect(parsed.codeLines.length).toBeGreaterThan(0);
    expect(parsed.pendrives.length).toBe(3);
    expect(parsed.blocks.some((b) => b.type === 'common')).toBe(true);
    expect(parsed.blocks.some((b) => b.type === 'prompt')).toBe(true);
    expect(parsed.blocks.some((b) => b.type === 'prompt' && b.content === 'cafe')).toBe(true);
    expect(parsed.blocks.some((b) => b.type === 'prompt' && b.content === 'cracha')).toBe(true);
    expect(parsed.blocks.some((b) => b.type === 'prompt' && b.content === 'teclado')).toBe(true);
    expect(parsed.enemies.filter((e) => e.type === 'comum').length).toBeGreaterThanOrEqual(4);
    expect(parsed.enemies.some((e) => e.type === 'elefante')).toBe(true);
    expect(parsed.enemies.some((e) => e.type === 'caranguejo')).toBe(true);
    expect(parsed.enemies.some((e) => e.type === 'bug-mae')).toBe(true);
    expect(parsed.enemies.some((e) => e.type === 'chefe-teste')).toBe(true);
    // Personagens exclusivamente aquáticos não devem aparecer na fase terrestre
    expect(
      parsed.enemies.some(
        (e) =>
          e.sprite === 'personagem-baleia-docker' || e.sprite === 'personagem-golfinho-mysql'
      )
    ).toBe(false);
    expect(parsed.platforms.length).toBeGreaterThan(0);
    for (const plat of parsed.platforms) {
      expect(plat.width).toBeGreaterThanOrEqual(EXPECTED_TILE_SIZE);
      expect(plat.height).toBeGreaterThanOrEqual(EXPECTED_TILE_SIZE);
    }
  });

  it('mantém a logo otimizada dentro do orçamento de pacote inicial', () => {
    const stats = statSync(LOGO_ASSET_PATH);
    expect(stats.size).toBeLessThan(300 * 1024);
  });

  it('rejeita mapa corrompido ou fora dos limites com mensagem clara', () => {
    expect(() => parseTestMap(null)).toThrow(/Mapa inválido/);
    expect(() =>
      parseTestMap({
        width: 50,
        height: 12,
        tilewidth: 16,
        tileheight: 16,
        layers: []
      })
    ).toThrow(/largura/);
    expect(() =>
      parseTestMap({
        width: 200,
        height: 12,
        tilewidth: 32,
        tileheight: 32,
        layers: []
      })
    ).toThrow(/grade/);
    expect(() =>
      parseTestMap({
        width: 200,
        height: 12,
        tilewidth: 16,
        tileheight: 16,
        layers: [{ type: 'tilelayer', name: 'terreno', data: new Array(200 * 12).fill(0) }]
      })
    ).toThrow(/objetos/);
  });
});
