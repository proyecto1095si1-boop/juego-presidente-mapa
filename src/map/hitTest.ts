import {
  mapChunkRepo,
  type PrecomputedCountry,
  type PrecomputedProvince,
} from '../data/chunkLoader';
import { pointInRings } from '../data/spatialIndex';

export interface HitTestResult {
  country: PrecomputedCountry | null;
  province: PrecomputedProvince | null;
}

/**
 * Hit-testing en 2 fases (R-Tree + Point-in-Polygon con tolerancia para bordes finos/islas):
 * 1) Convierte toque de pantalla a coordenadas del mundo (0..2048, 0..1248).
 * 2) Si el zoom >= 1.75, consulta los chunks visibles y prueba point-in-polygon sobre provincias candidatas.
 * 3) Consulta el R-Tree de países (con margen de tolerancia de 8px/scale para islas/países pequeños).
 */
export function hitTestWorldMap(
  worldX: number,
  worldY: number,
  currentScale: number
): HitTestResult {
  mapChunkRepo.init();
  const tolerance = 8 / Math.max(1, currentScale);

  let foundProvince: PrecomputedProvince | null = null;
  if (currentScale >= 1.75) {
    const chunks = mapChunkRepo.getVisibleChunks(
      worldX - tolerance,
      worldY - tolerance,
      worldX + tolerance,
      worldY + tolerance
    );
    for (const chunk of chunks) {
      const candidates = chunk.spatialIndex.search(
        worldX - tolerance,
        worldY - tolerance,
        worldX + tolerance,
        worldY + tolerance
      );
      for (const cand of candidates) {
        if (pointInRings(worldX, worldY, cand.payload.rings)) {
          foundProvince = cand.payload;
          break;
        }
      }
      if (foundProvince) break;
    }
  }

  let foundCountry: PrecomputedCountry | null = null;
  if (foundProvince) {
    foundCountry = mapChunkRepo.countriesById[foundProvince.countryId] ?? null;
  }

  if (!foundCountry) {
    const countryCandidates = mapChunkRepo.countrySpatialIndex.search(
      worldX - tolerance,
      worldY - tolerance,
      worldX + tolerance,
      worldY + tolerance
    );

    for (const cand of countryCandidates) {
      if (pointInRings(worldX, worldY, cand.payload.rings)) {
        foundCountry = cand.payload;
        break;
      }
    }

    // Fallback de tolerancia para islas o países muy pequeños cuyos bordes rozan el toque
    if (!foundCountry && countryCandidates.length > 0) {
      const smallest = [...countryCandidates].sort(
        (a, b) => a.payload.area - b.payload.area
      )[0];
      if (smallest && smallest.payload.area < 900) {
        foundCountry = smallest.payload;
      }
    }
  }

  return { country: foundCountry, province: foundProvince };
}
