import { EXPECTED_TILE_SIZE, parseTestMap } from './map-parser.js';

export const MAX_STEP_UP_TILES = 3;
export const REQUIRED_PENDRIVES = 3;
export const MIN_ITEM_BLOCK_CLEARANCE_PX = 26;

export function getMaxGapTilesForWorld(world = 1) {
  return world <= 1 ? 3 : 5;
}

function addError(errors, { code, mapName, column = null, message }) {
  errors.push({
    code,
    mapName,
    column,
    xPx: column !== null ? column * EXPECTED_TILE_SIZE : null,
    message
  });
}

function buildColumnFloorInfo(parsed) {
  const { widthTiles, heightTiles, terrainData, platforms, tileSize } = parsed;
  const terrainTopByCol = new Array(widthTiles).fill(null);
  const bridgeTopByCol = new Array(widthTiles).fill(null);

  for (let col = 0; col < widthTiles; col += 1) {
    for (let row = 0; row < heightTiles; row += 1) {
      const tileId = terrainData[row * widthTiles + col];
      if (tileId && tileId > 0) {
        terrainTopByCol[col] = row;
        bridgeTopByCol[col] = row;
        break;
      }
    }
  }

  // Plataformas suspensas cobrem buracos (bridge), mas não viram degraus obrigatórios sobre chão sólido
  for (const plat of platforms) {
    const startCol = Math.max(0, Math.floor(plat.x / tileSize));
    const endCol = Math.min(
      widthTiles - 1,
      Math.ceil((plat.x + plat.width) / tileSize) - 1
    );
    const platRow = Math.max(0, Math.min(heightTiles - 1, Math.floor(plat.y / tileSize)));
    for (let col = startCol; col <= endCol; col += 1) {
      if (bridgeTopByCol[col] === null || platRow < bridgeTopByCol[col]) {
        bridgeTopByCol[col] = platRow;
      }
    }
  }

  return { terrainTopByCol, bridgeTopByCol };
}

export function validateStageMap(rawMap, { mapName = 'fase-desconhecida', world = 1 } = {}) {
  const errors = [];
  let parsed;

  try {
    parsed = parseTestMap(rawMap);
  } catch (error) {
    addError(errors, {
      code: 'PARSE_ERROR',
      mapName,
      message: `${mapName}: ${error?.message || 'erro ao ler o mapa'}`
    });
    return {
      valid: false,
      errors,
      summary: { maxGapFound: 0, maxStepUpFound: 0, pendriveCount: 0 }
    };
  }

  if (!parsed.checkpoint) {
    addError(errors, {
      code: 'MISSING_CHECKPOINT',
      mapName,
      message: `${mapName}: ponto de retorno ("ponto-retorno") ausente.`
    });
  }

  if (!parsed.end) {
    addError(errors, {
      code: 'MISSING_END',
      mapName,
      message: `${mapName}: ponto final ("fim") ausente.`
    });
  }

  const pendriveCount = parsed.pendrives.length;
  if (pendriveCount !== REQUIRED_PENDRIVES) {
    addError(errors, {
      code: 'INVALID_PENDRIVE_COUNT',
      mapName,
      message: `${mapName}: esperado exatamente ${REQUIRED_PENDRIVES} pendrives, encontrado ${pendriveCount}.`
    });
  } else {
    const uniqueSlots = new Set(parsed.pendrives.map((pd) => pd.slot));
    if (uniqueSlots.size !== REQUIRED_PENDRIVES) {
      addError(errors, {
        code: 'DUPLICATE_PENDRIVE_SLOT',
        mapName,
        message: `${mapName}: os 3 pendrives precisam ter slots distintos (1, 2 e 3).`
      });
    }
  }

  const maxGapAllowed = getMaxGapTilesForWorld(world);
  const { terrainTopByCol, bridgeTopByCol } = buildColumnFloorInfo(parsed);

  let maxGapFound = 0;
  let maxStepUpFound = 0;
  let currentGapStart = null;
  let currentGapLen = 0;
  let lastSolidTerrainRow = null;

  for (let col = 0; col < parsed.widthTiles; col += 1) {
    const bridgeRow = bridgeTopByCol[col];
    if (bridgeRow === null) {
      if (currentGapStart === null) {
        currentGapStart = col;
      }
      currentGapLen += 1;
    } else if (currentGapLen > 0) {
      if (currentGapLen > maxGapFound) {
        maxGapFound = currentGapLen;
      }
      if (currentGapLen > maxGapAllowed) {
        addError(errors, {
          code: 'GAP_TOO_WIDE',
          mapName,
          column: currentGapStart,
          message: `${mapName}: buraco de ${currentGapLen} casas na coluna ${currentGapStart} (x=${currentGapStart * EXPECTED_TILE_SIZE}) excede o limite de ${maxGapAllowed} casas para o Mundo ${world}.`
        });
      }
      currentGapStart = null;
      currentGapLen = 0;
    }

    const terrainRow = terrainTopByCol[col];
    if (terrainRow !== null) {
      if (lastSolidTerrainRow !== null && terrainRow < lastSolidTerrainRow) {
        const stepUp = lastSolidTerrainRow - terrainRow;
        if (stepUp > maxStepUpFound) {
          maxStepUpFound = stepUp;
        }
        if (stepUp > MAX_STEP_UP_TILES) {
          addError(errors, {
            code: 'STEP_TOO_HIGH',
            mapName,
            column: col,
            message: `${mapName}: degrau de ${stepUp} casas na coluna ${col} (x=${col * EXPECTED_TILE_SIZE}) excede o limite máximo de ${MAX_STEP_UP_TILES} casas sem café.`
          });
        }
      }
      lastSolidTerrainRow = terrainRow;
    }
  }

  if (currentGapLen > 0) {
    if (currentGapLen > maxGapFound) {
      maxGapFound = currentGapLen;
    }
    if (currentGapLen > maxGapAllowed) {
      addError(errors, {
        code: 'GAP_TOO_WIDE',
        mapName,
        column: currentGapStart,
        message: `${mapName}: buraco de ${currentGapLen} casas na coluna ${currentGapStart} (x=${currentGapStart * EXPECTED_TILE_SIZE}) excede o limite de ${maxGapAllowed} casas para o Mundo ${world}.`
      });
    }
  }

  for (const block of parsed.blocks) {
    if (block.type !== 'prompt') {
      continue;
    }
    const bx0 = block.x;
    const bx1 = block.x + (block.width || EXPECTED_TILE_SIZE);
    const bBottom = block.y + (block.height || EXPECTED_TILE_SIZE);
    let nearestSurface = parsed.heightPx;

    const c0 = Math.max(0, Math.floor(bx0 / parsed.tileSize));
    const c1 = Math.min(parsed.widthTiles - 1, Math.ceil(bx1 / parsed.tileSize) - 1);
    for (let col = c0; col <= c1; col += 1) {
      for (let row = 0; row < parsed.heightTiles; row += 1) {
        const yTop = row * parsed.tileSize;
        if (
          yTop >= bBottom &&
          parsed.terrainData[row * parsed.widthTiles + col] > 0 &&
          yTop < nearestSurface
        ) {
          nearestSurface = yTop;
        }
      }
    }

    for (const plat of parsed.platforms) {
      if (plat.x < bx1 && plat.x + plat.width > bx0 && plat.y >= bBottom && plat.y < nearestSurface) {
        nearestSurface = plat.y;
      }
    }

    const clearance = nearestSurface - bBottom;
    if (clearance > 0 && clearance < MIN_ITEM_BLOCK_CLEARANCE_PX) {
      const col = Math.floor(bx0 / parsed.tileSize);
      addError(errors, {
        code: 'LOW_ITEM_BLOCK_CLEARANCE',
        mapName,
        column: col,
        message: `${mapName}: bloco com item na coluna ${col} tem apenas ${clearance}px livres abaixo (mínimo ${MIN_ITEM_BLOCK_CLEARANCE_PX}px).`
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    summary: {
      maxGapFound,
      maxStepUpFound,
      pendriveCount
    }
  };
}
