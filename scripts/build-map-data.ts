import * as fs from 'fs';
import * as path from 'path';

/**
 * Pipeline offline (/scripts/build-map-data.ts):
 * - Lee países (Admin 0) y provincias (Admin 1) de Natural Earth en assets/data/
 * - Proyecta UNA sola vez a coordenadas planas Mercator normalizadas (2048 x 1248)
 * - Simplifica en 3 niveles de detalle (LOD0 lejano, LOD1 medio, LOD2 cercano)
 * - Precalcula por región: id, nombre, país padre, bbox, polígono principal (para países dispersos como USA/FRA/IDN),
 *   punto de etiqueta (polylabel del polígono principal), área y path SVG/Skia pre-armado
 * - Genera chunks espaciales en /assets/map/ (grilla 4x2 para provincias LOD1/LOD2 + countries_lod0.json)
 *   y un manifiesto TypeScript tipado para carga bajo demanda con caché LRU.
 */

const MAP_WIDTH = 2048;
const MAP_HEIGHT = 1248;
const MIN_LAT = -58.0;
const MAX_LAT = 80.0;
const GRID_COLS = 4;
const GRID_ROWS = 2;

function rawMercatorY(latDeg: number): number {
  const clamped = Math.max(MIN_LAT, Math.min(MAX_LAT, latDeg));
  const rad = (clamped * Math.PI) / 180.0;
  return (1.0 - Math.log(Math.tan(rad) + 1.0 / Math.cos(rad)) / Math.PI) / 2.0;
}

const MERC_TOP = rawMercatorY(MAX_LAT);
const MERC_BOTTOM = rawMercatorY(MIN_LAT);
const MERC_SPAN = MERC_BOTTOM - MERC_TOP;

function projectLngLat(lng: number, lat: number): [number, number] {
  const clampedLng = Math.max(-180, Math.min(180, lng));
  const x = Number((((clampedLng + 180) / 360) * MAP_WIDTH).toFixed(1));
  const y = Number((((rawMercatorY(lat) - MERC_TOP) / MERC_SPAN) * MAP_HEIGHT).toFixed(1));
  return [x, y];
}

interface RawCountry {
  c: string;
  n: string;
  x: number;
  y: number;
  r: number[][];
}

interface RawProvince {
  i: string;
  c: string;
  a: string;
  n: string;
  t: string;
  x: number;
  y: number;
  r: number[][];
}

interface RingStats {
  points: number[]; // [x0, y0, x1, y1, ...]
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
  labelX: number;
  labelY: number;
}

function simplifyProjectedRing(rawRing: number[], step: number): RingStats | null {
  const pts: number[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const totalPairs = Math.floor(rawRing.length / 2);
  if (totalPairs < 3) return null;

  for (let idx = 0; idx < totalPairs; idx++) {
    const keep = idx === 0 || idx === totalPairs - 1 || idx % step === 0;
    if (!keep && totalPairs > 8) continue;
    const [x, y] = projectLngLat(rawRing[idx * 2], rawRing[idx * 2 + 1]);
    pts.push(x, y);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  if (pts.length < 6) return null;

  // Área con fórmula de Shoelace y centroide interior (polylabel aproximado del anillo)
  let signedArea2 = 0;
  let cxAcc = 0;
  let cyAcc = 0;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const x0 = pts[i * 2];
    const y0 = pts[i * 2 + 1];
    const x1 = pts[j * 2];
    const y1 = pts[j * 2 + 1];
    const cross = x0 * y1 - x1 * y0;
    signedArea2 += cross;
    cxAcc += (x0 + x1) * cross;
    cyAcc += (y0 + y1) * cross;
  }

  const area = Math.abs(signedArea2) * 0.5;
  let labelX = (minX + maxX) / 2;
  let labelY = (minY + maxY) / 2;
  if (Math.abs(signedArea2) > 1e-3) {
    labelX = Number((cxAcc / (3 * signedArea2)).toFixed(1));
    labelY = Number((cyAcc / (3 * signedArea2)).toFixed(1));
    labelX = Math.max(minX, Math.min(maxX, labelX));
    labelY = Math.max(minY, Math.min(maxY, labelY));
  }

  return { points: pts, minX, minY, maxX, maxY, area, labelX, labelY };
}

function ringsToSvgPath(rings: RingStats[]): string {
  const segs: string[] = [];
  for (const r of rings) {
    const pts = r.points;
    let d = `M${pts[0]},${pts[1]}`;
    for (let i = 2; i < pts.length; i += 2) {
      d += `L${pts[i]},${pts[i + 1]}`;
    }
    segs.push(d + 'Z');
  }
  return segs.join(' ');
}

function run() {
  const rootDir = process.cwd();
  const countriesPath = path.join(rootDir, 'assets/data/world_countries.json');
  const provincesPath = path.join(rootDir, 'assets/data/world_provinces.json');
  const outDir = path.join(rootDir, 'assets/map');

  fs.mkdirSync(outDir, { recursive: true });

  const rawCountries = JSON.parse(fs.readFileSync(countriesPath, 'utf8')) as RawCountry[];
  const rawProvinces = JSON.parse(fs.readFileSync(provincesPath, 'utf8')) as RawProvince[];

  // 1. Procesar países (LOD0 y LOD1) identificando el polígono principal para territorios dispersos (USA, FRA, IDN, etc.)
  const processedCountries = rawCountries.map((c) => {
    const ringsLod0: RingStats[] = [];
    const ringsLod1: RingStats[] = [];

    for (const rawRing of c.r) {
      const r0 = simplifyProjectedRing(rawRing, 2);
      const r1 = simplifyProjectedRing(rawRing, 1);
      if (r0) ringsLod0.push(r0);
      if (r1) ringsLod1.push(r1);
    }

    const activeRings = ringsLod1.length > 0 ? ringsLod1 : ringsLod0;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let totalArea = 0;
    let primaryRing: RingStats | null = null;

    for (const r of activeRings) {
      if (r.minX < minX) minX = r.minX;
      if (r.maxX > maxX) maxX = r.maxX;
      if (r.minY < minY) minY = r.minY;
      if (r.maxY > maxY) maxY = r.maxY;
      totalArea += r.area;
      if (!primaryRing || r.area > primaryRing.area) {
        primaryRing = r;
      }
    }

    const pBbox: [number, number, number, number] = primaryRing
      ? [primaryRing.minX, primaryRing.minY, primaryRing.maxX, primaryRing.maxY]
      : [0, 0, MAP_WIDTH, MAP_HEIGHT];

    const labelPt: [number, number] = primaryRing
      ? [primaryRing.labelX, primaryRing.labelY]
      : projectLngLat(c.x, c.y);

    return {
      id: c.c,
      name: c.n || c.c,
      bbox: [
        Number.isFinite(minX) ? minX : 0,
        Number.isFinite(minY) ? minY : 0,
        Number.isFinite(maxX) ? maxX : MAP_WIDTH,
        Number.isFinite(maxY) ? maxY : MAP_HEIGHT,
      ] as [number, number, number, number],
      primaryBbox: pBbox,
      labelPoint: labelPt,
      area: Number(totalArea.toFixed(1)),
      pathLod0: ringsToSvgPath(ringsLod0.length ? ringsLod0 : activeRings),
      pathLod1: ringsToSvgPath(activeRings),
      rings: activeRings.map((r) => r.points),
    };
  });

  // Path global combinado de fronteras nacionales para dibujado en 1 sola llamada Skia
  const combinedCountryBorderPath = processedCountries.map((c) => c.pathLod0).join(' ');

  fs.writeFileSync(
    path.join(outDir, 'countries_lod0.json'),
    JSON.stringify({
      mapWidth: MAP_WIDTH,
      mapHeight: MAP_HEIGHT,
      combinedBorderPath: combinedCountryBorderPath,
      countries: processedCountries,
    })
  );

  // 2. Procesar provincias y particionarlas en grilla espacial 4x2 chunks
  const cellW = MAP_WIDTH / GRID_COLS;
  const cellH = MAP_HEIGHT / GRID_ROWS;

  interface ChunkProvince {
    id: string;
    name: string;
    countryId: string;
    bbox: [number, number, number, number];
    labelPoint: [number, number];
    area: number;
    pathLod1: string;
    pathLod2: string;
    rings: number[][];
  }

  const chunks: Record<string, ChunkProvince[]> = {};
  for (let gx = 0; gx < GRID_COLS; gx++) {
    for (let gy = 0; gy < GRID_ROWS; gy++) {
      chunks[`chunk_${gx}_${gy}`] = [];
    }
  }

  for (const p of rawProvinces) {
    const ringsLod1: RingStats[] = [];
    const ringsLod2: RingStats[] = [];

    for (const rawRing of p.r) {
      const r1 = simplifyProjectedRing(rawRing, 2);
      const r2 = simplifyProjectedRing(rawRing, 1);
      if (r1) ringsLod1.push(r1);
      if (r2) ringsLod2.push(r2);
    }

    const active = ringsLod2.length ? ringsLod2 : ringsLod1;
    if (!active.length) continue;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let totalArea = 0;
    let primaryRing: RingStats = active[0];

    for (const r of active) {
      if (r.minX < minX) minX = r.minX;
      if (r.maxX > maxX) maxX = r.maxX;
      if (r.minY < minY) minY = r.minY;
      if (r.maxY > maxY) maxY = r.maxY;
      totalArea += r.area;
      if (r.area > primaryRing.area) primaryRing = r;
    }

    const cx = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(primaryRing.labelX / cellW)));
    const cy = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(primaryRing.labelY / cellH)));
    const key = `chunk_${cx}_${cy}`;

    chunks[key].push({
      id: p.i,
      name: p.n || `Provincia ${p.i}`,
      countryId: p.c,
      bbox: [minX, minY, maxX, maxY],
      labelPoint: [primaryRing.labelX, primaryRing.labelY],
      area: Number(totalArea.toFixed(1)),
      pathLod1: ringsToSvgPath(ringsLod1.length ? ringsLod1 : active),
      pathLod2: ringsToSvgPath(active),
      rings: active.map((r) => r.points),
    });
  }

  const chunkMetaList: {
    id: string;
    gx: number;
    gy: number;
    bbox: [number, number, number, number];
    provinceCount: number;
  }[] = [];

  for (let gx = 0; gx < GRID_COLS; gx++) {
    for (let gy = 0; gy < GRID_ROWS; gy++) {
      const id = `chunk_${gx}_${gy}`;
      const list = chunks[id];
      const combinedLod1 = list.map((p) => p.pathLod1).join(' ');
      const combinedLod2 = list.map((p) => p.pathLod2).join(' ');
      const bbox: [number, number, number, number] = [
        gx * cellW,
        gy * cellH,
        (gx + 1) * cellW,
        (gy + 1) * cellH,
      ];

      fs.writeFileSync(
        path.join(outDir, `${id}.json`),
        JSON.stringify({
          id,
          bbox,
          combinedBorderLod1: combinedLod1,
          combinedBorderLod2: combinedLod2,
          provinces: list,
        })
      );

      chunkMetaList.push({
        id,
        gx,
        gy,
        bbox,
        provinceCount: list.length,
      });
    }
  }

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(
      {
        mapWidth: MAP_WIDTH,
        mapHeight: MAP_HEIGHT,
        gridCols: GRID_COLS,
        gridRows: GRID_ROWS,
        countryCount: processedCountries.length,
        provinceCount: rawProvinces.length,
        chunks: chunkMetaList,
      },
      null,
      2
    )
  );

  console.log(
    `[build-map-data] OK: ${processedCountries.length} países, ${rawProvinces.length} provincias en ${chunkMetaList.length} chunks espaciales.`
  );
}

run();
