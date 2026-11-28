import countriesJson from '../../assets/data/world_countries.json';
import provincesJson from '../../assets/data/world_provinces.json';
import type { Feature, FeatureCollection, MultiPolygon, Point, Position } from 'geojson';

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

const STRATEGY_PALETTE = [
  '#d9ca7a',
  '#84c76e',
  '#ecc874',
  '#76b968',
  '#e3bc6e',
  '#9bd17b',
  '#d6c972',
  '#6bb872',
];

function vibrantCountryColor(code: string, lat: number, lng: number): string {
  const seed = (code.charCodeAt(0) * 31 + (code.charCodeAt(1) || 65) * 17) % STRATEGY_PALETTE.length;
  if (lat > 62) return seed % 2 === 0 ? '#e6f3f2' : '#d8ecea';
  if (lat >= 13 && lat <= 33 && lng >= -18 && lng <= 60) {
    return ['#f5d47c', '#f0c869', '#f7dc8d', '#e8bd5d'][seed % 4];
  }
  if (lat >= -12 && lat <= 12) {
    return ['#5bb35d', '#6cc267', '#4ea854', '#78cc6e'][seed % 4];
  }
  return STRATEGY_PALETTE[seed];
}

function flatRingToCoords(flat: number[]): Position[] {
  const coords: Position[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    coords.push([flat[i], flat[i + 1]]);
  }
  if (coords.length > 0) {
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      coords.push([first[0], first[1]]);
    }
  }
  return coords;
}

function ringBoundsAndArea(coords: Position[]): {
  bounds: [number, number, number, number];
  area: number;
  center: [number, number];
} {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  let area2 = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [x0, y0] = coords[i];
    const [x1, y1] = coords[i + 1];
    if (x0 < west) west = x0;
    if (x0 > east) east = x0;
    if (y0 < south) south = y0;
    if (y0 > north) north = y0;
    area2 += x0 * y1 - x1 * y0;
  }
  return {
    bounds: [west, south, east, north],
    area: Math.abs(area2) * 0.5,
    center: [(west + east) / 2, (south + north) / 2],
  };
}

export interface OfflineMapLibreData {
  countriesPolygons: FeatureCollection<MultiPolygon>;
  countriesLabels: FeatureCollection<Point>;
  provincesPolygons: FeatureCollection<MultiPolygon>;
  provincesLabels: FeatureCollection<Point>;
  countryBoundsById: Record<string, [number, number, number, number]>;
  provinceBoundsById: Record<string, [number, number, number, number]>;
}

let cachedData: OfflineMapLibreData | null = null;

/**
 * Construye UNA sola vez los GeoJSON offline para MapLibre Native (176 países + 4,594 provincias),
 * calculando el bounding box del polígono principal para que fitBounds centre exactamente
 * países dispersos (EE. UU., Francia, Indonesia, etc.).
 */
export function getOfflineMapLibreData(): OfflineMapLibreData {
  if (cachedData) return cachedData;

  const rawCountries = countriesJson as RawCountry[];
  const rawProvinces = provincesJson as RawProvince[];

  const countryFeatures: Feature<MultiPolygon>[] = [];
  const countryLabelFeatures: Feature<Point>[] = [];
  const countryBoundsById: Record<string, [number, number, number, number]> = {};

  for (const c of rawCountries) {
    const polygons: Position[][][] = [];
    let bestBounds: [number, number, number, number] = [c.x - 4, c.y - 3, c.x + 4, c.y + 3];
    let bestArea = -1;
    let bestCenter: [number, number] = [c.x, c.y];

    for (const flat of c.r) {
      if (flat.length < 6) continue;
      const ring = flatRingToCoords(flat);
      polygons.push([ring]);
      const stats = ringBoundsAndArea(ring);
      if (stats.area > bestArea) {
        bestArea = stats.area;
        bestBounds = stats.bounds;
        bestCenter = stats.center;
      }
    }

    if (!polygons.length) continue;
    countryBoundsById[c.c] = bestBounds;

    const color = vibrantCountryColor(c.c, c.y, c.x);
    countryFeatures.push({
      type: 'Feature',
      id: c.c,
      properties: {
        id: c.c,
        name: (c.n || c.c).toUpperCase(),
        color,
        area: bestArea,
      },
      geometry: {
        type: 'MultiPolygon',
        coordinates: polygons,
      },
    });

    countryLabelFeatures.push({
      type: 'Feature',
      properties: {
        id: c.c,
        name: (c.n || c.c).toUpperCase(),
        area: bestArea,
      },
      geometry: {
        type: 'Point',
        coordinates: bestCenter,
      },
    });
  }

  const provFeatures: Feature<MultiPolygon>[] = [];
  const provLabelFeatures: Feature<Point>[] = [];
  const provinceBoundsById: Record<string, [number, number, number, number]> = {};

  for (const p of rawProvinces) {
    const polygons: Position[][][] = [];
    let bestBounds: [number, number, number, number] = [p.x - 1, p.y - 1, p.x + 1, p.y + 1];
    let bestArea = -1;

    for (const flat of p.r) {
      if (flat.length < 6) continue;
      const ring = flatRingToCoords(flat);
      polygons.push([ring]);
      const stats = ringBoundsAndArea(ring);
      if (stats.area > bestArea) {
        bestArea = stats.area;
        bestBounds = stats.bounds;
      }
    }

    if (!polygons.length) continue;
    provinceBoundsById[p.i] = bestBounds;

    provFeatures.push({
      type: 'Feature',
      id: p.i,
      properties: {
        id: p.i,
        name: p.n || `Provincia ${p.i}`,
        countryId: p.c,
      },
      geometry: {
        type: 'MultiPolygon',
        coordinates: polygons,
      },
    });

    provLabelFeatures.push({
      type: 'Feature',
      properties: {
        id: p.i,
        name: p.n || `Provincia ${p.i}`,
        countryId: p.c,
      },
      geometry: {
        type: 'Point',
        coordinates: [p.x, p.y],
      },
    });
  }

  cachedData = {
    countriesPolygons: { type: 'FeatureCollection', features: countryFeatures },
    countriesLabels: { type: 'FeatureCollection', features: countryLabelFeatures },
    provincesPolygons: { type: 'FeatureCollection', features: provFeatures },
    provincesLabels: { type: 'FeatureCollection', features: provLabelFeatures },
    countryBoundsById,
    provinceBoundsById,
  };

  return cachedData;
}
