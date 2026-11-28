export const MAP_WIDTH = 2048;
export const MAP_HEIGHT = 1248;

const MIN_LAT = -58.0;
const MAX_LAT = 81.0;

function rawMercatorY(latDeg: number): number {
  const clamped = Math.max(MIN_LAT, Math.min(MAX_LAT, latDeg));
  const rad = (clamped * Math.PI) / 180.0;
  return (1.0 - Math.log(Math.tan(rad) + 1.0 / Math.cos(rad)) / Math.PI) / 2.0;
}

const MERC_Y_TOP = rawMercatorY(MAX_LAT);
const MERC_Y_BOTTOM = rawMercatorY(MIN_LAT);
const MERC_Y_SPAN = MERC_Y_BOTTOM - MERC_Y_TOP;

export interface Point2D {
  x: number;
  y: number;
}

export function lngLatToMap(lng: number, lat: number): Point2D {
  const clampedLng = Math.max(-180.0, Math.min(180.0, lng));
  const nx = ((clampedLng + 180.0) / 360.0) * MAP_WIDTH;
  const rawY = rawMercatorY(lat);
  const my = Math.max(0, Math.min(1, (rawY - MERC_Y_TOP) / MERC_Y_SPAN)) * MAP_HEIGHT;
  return { x: nx, y: my };
}

export interface RawCountry {
  c: string; // ISO Code
  n: string; // Name
  x: number; // Centroid Lng
  y: number; // Centroid Lat
  r: number[][]; // Rings: [lng0, lat0, lng1, lat1, ...]
}

export interface RawProvince {
  i: string; // ID
  c: string; // Country ISO Code
  a: string; // Country Name
  n: string; // Province Name
  t: string; // Type (State, Province, Department, etc.)
  x: number; // Centroid Lng
  y: number; // Centroid Lat
  r: number[][]; // Rings: [lng0, lat0, lng1, lat1, ...]
}

export interface ProcessedEntity {
  id: string;
  code: string;
  name: string;
  countryName?: string;
  type?: string;
  centroidLng: number;
  centroidLat: number;
  mapCenterX: number;
  mapCenterY: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  rings: Float32Array[]; // Flattened [x0, y0, x1, y1, ...]
  faction?: 'player' | 'enemy' | 'ally' | 'neutral';
  colorSeed?: number;
}

export function projectRings(rawRings: number[][]): {
  rings: Float32Array[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const rings: Float32Array[] = [];

  for (let i = 0; i < rawRings.length; i++) {
    const raw = rawRings[i];
    const len = raw.length;
    const projected = new Float32Array(len);

    for (let j = 0; j < len; j += 2) {
      const pt = lngLatToMap(raw[j], raw[j + 1]);
      projected[j] = pt.x;
      projected[j + 1] = pt.y;

      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    rings.push(projected);
  }

  return { rings, minX, minY, maxX, maxY };
}

export function pointInPolygon(px: number, py: number, ring: Float32Array): boolean {
  const n = ring.length / 2;
  if (n < 3) return false;
  let inside = false;
  let j = n - 1;

  for (let i = 0; i < n; i++) {
    const xi = ring[i * 2];
    const yi = ring[i * 2 + 1];
    const xj = ring[j * 2];
    const yj = ring[j * 2 + 1];
    const dy = yj - yi;
    const safeDy = Math.abs(dy) < 1e-6 ? 1e-6 : dy;

    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / safeDy + xi)) {
      inside = !inside;
    }
    j = i;
  }
  return inside;
}

export function findEntityAt(
  mapX: number,
  mapY: number,
  entities: ProcessedEntity[]
): ProcessedEntity | null {
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    if (mapX < entity.minX || mapX > entity.maxX || mapY < entity.minY || mapY > entity.maxY) {
      continue;
    }
    for (let r = 0; r < entity.rings.length; r++) {
      if (pointInPolygon(mapX, mapY, entity.rings[r])) {
        return entity;
      }
    }
  }
  return null;
}
