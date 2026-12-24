export const MIN_MAP_WIDTH_TILES = 180;
export const MAX_MAP_WIDTH_TILES = 240;
export const EXPECTED_TILE_SIZE = 16;

export const ALLOWED_BLOCK_CONTENTS = Object.freeze([
  'linha',
  'cafe',
  'cracha',
  'teclado'
]);

export const ALLOWED_ENEMY_TYPES = Object.freeze([
  'comum',
  'elefante',
  'caranguejo',
  'bug-mae',
  'popup',
  'chefe-teste'
]);

function readProperty(obj, name, fallback = null) {
  if (!obj || !Array.isArray(obj.properties)) {
    return fallback;
  }
  const found = obj.properties.find((prop) => prop && prop.name === name);
  return found !== undefined ? found.value : fallback;
}

export function parseTestMap(rawMap) {
  if (!rawMap || typeof rawMap !== 'object') {
    throw new Error('Mapa inválido: o arquivo JSON da fase está vazio ou corrompido.');
  }

  const { width, height, tilewidth, tileheight, layers } = rawMap;

  if (
    !Number.isInteger(width) ||
    width < MIN_MAP_WIDTH_TILES ||
    width > MAX_MAP_WIDTH_TILES
  ) {
    throw new Error(
      `Mapa inválido: largura deve ficar entre ${MIN_MAP_WIDTH_TILES} e ${MAX_MAP_WIDTH_TILES} casas.`
    );
  }

  if (!Number.isInteger(height) || height < 10) {
    throw new Error('Mapa inválido: altura mínima de 10 casas não atendida.');
  }

  if (tilewidth !== EXPECTED_TILE_SIZE || tileheight !== EXPECTED_TILE_SIZE) {
    throw new Error(
      `Mapa inválido: grade deve ser ${EXPECTED_TILE_SIZE}x${EXPECTED_TILE_SIZE} pontos.`
    );
  }

  if (!Array.isArray(layers)) {
    throw new Error('Mapa inválido: camadas ausentes no arquivo da fase.');
  }

  const terrainLayer = layers.find(
    (layer) => layer && layer.type === 'tilelayer' && layer.name === 'terreno'
  );
  if (
    !terrainLayer ||
    !Array.isArray(terrainLayer.data) ||
    terrainLayer.data.length !== width * height
  ) {
    throw new Error('Mapa inválido: camada "terreno" ausente ou com tamanho incorreto.');
  }

  const objectsLayer = layers.find(
    (layer) => layer && layer.type === 'objectgroup' && layer.name === 'objetos'
  );
  if (!objectsLayer || !Array.isArray(objectsLayer.objects)) {
    throw new Error('Mapa inválido: camada de objetos "objetos" ausente.');
  }

  const objects = objectsLayer.objects;
  const start = objects.find((o) => o && o.type === 'inicio');
  if (!start || typeof start.x !== 'number' || typeof start.y !== 'number') {
    throw new Error('Mapa inválido: ponto de início ("inicio") não encontrado.');
  }

  const end = objects.find((o) => o && o.type === 'fim') || null;
  const checkpointObj =
    objects.find((o) => o && o.type === 'ponto-retorno') || null;

  const codeLines = objects
    .filter((o) => o && o.type === 'linha-codigo')
    .map((o) => ({
      id: o.id,
      x: o.x,
      y: o.y
    }));

  const pendrives = objects
    .filter((o) => o && o.type === 'pendrive')
    .map((o, idx) => {
      const rawSlot = Number(readProperty(o, 'slot', idx + 1));
      const slot = Number.isInteger(rawSlot) && rawSlot >= 1 && rawSlot <= 3 ? rawSlot : idx + 1;
      return {
        id: o.id,
        slot,
        x: o.x,
        y: o.y
      };
    });

  const blocks = objects
    .filter((o) => o && (o.type === 'bloco-comum' || o.type === 'bloco-entrada'))
    .map((o) => {
      const rawContent = readProperty(o, 'conteudo', 'linha');
      const content = ALLOWED_BLOCK_CONTENTS.includes(rawContent) ? rawContent : 'linha';
      return {
        id: o.id,
        type: o.type === 'bloco-comum' ? 'common' : 'prompt',
        x: o.x,
        y: o.y,
        width: o.width || EXPECTED_TILE_SIZE,
        height: o.height || EXPECTED_TILE_SIZE,
        content
      };
    });

  const platforms = objects
    .filter((o) => o && o.type === 'plataforma')
    .map((o) => ({
      id: o.id,
      x: o.x,
      y: o.y,
      width: o.width || EXPECTED_TILE_SIZE * 3,
      height: o.height || EXPECTED_TILE_SIZE,
      sprite: readProperty(o, 'sprite', 'plataforma-grande')
    }));

  const scenery = objects
    .filter((o) => o && o.type === 'enfeite')
    .map((o) => ({
      id: o.id,
      x: o.x,
      y: o.y,
      sprite: readProperty(o, 'sprite', 'arbusto')
    }));

  const enemies = objects
    .filter((o) => o && o.type === 'inimigo')
    .map((o) => {
      const rawType = readProperty(o, 'tipo', 'comum');
      const type = ALLOWED_ENEMY_TYPES.includes(rawType) ? rawType : 'comum';
      const rawPatrol = Number(readProperty(o, 'patrulha', 48));
      return {
        id: o.id,
        type,
        x: o.x,
        y: o.y,
        patrolRange: Number.isFinite(rawPatrol) && rawPatrol >= 0 ? rawPatrol : 48,
        sprite: readProperty(o, 'sprite', null)
      };
    });

  return {
    widthTiles: width,
    heightTiles: height,
    tileSize: EXPECTED_TILE_SIZE,
    widthPx: width * EXPECTED_TILE_SIZE,
    heightPx: height * EXPECTED_TILE_SIZE,
    terrainData: terrainLayer.data,
    start: { x: start.x, y: start.y },
    checkpoint: checkpointObj
      ? { x: checkpointObj.x, y: checkpointObj.y }
      : null,
    end: end ? { x: end.x, y: end.y } : null,
    codeLines,
    pendrives,
    blocks,
    platforms,
    scenery,
    enemies
  };
}
