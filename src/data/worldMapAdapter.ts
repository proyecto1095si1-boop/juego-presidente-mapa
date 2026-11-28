import countriesJson from '../../assets/data/world_countries.json';
import provincesJson from '../../assets/data/world_provinces.json';
import type { Country, Province, ResourceType } from '../types/game';
import type { MapBounds, ProjectedCountry, ProjectedProvince } from '../types/map';
import type { BuiltMapGeometry } from '../utils/projection';

interface RawCountry {
  c: string; // ISO
  n: string; // Nombre
  x: number; // Centroid Lng
  y: number; // Centroid Lat
  r: number[][]; // Anillos [lng0, lat0, ...]
}

interface RawProvince {
  i: string; // ID
  c: string; // Country ISO
  a: string; // Country Name
  n: string; // Province Name
  t: string; // Type
  x: number;
  y: number;
  r: number[][];
}

const RAW_COUNTRIES = countriesJson as RawCountry[];
const RAW_PROVINCES = provincesJson as RawProvince[];

const MIN_LAT = -58.0;
const MAX_LAT = 80.0;

function rawMercatorY(latDeg: number): number {
  const clamped = Math.max(MIN_LAT, Math.min(MAX_LAT, latDeg));
  const rad = (clamped * Math.PI) / 180.0;
  return (1.0 - Math.log(Math.tan(rad) + 1.0 / Math.cos(rad)) / Math.PI) / 2.0;
}

const MERC_TOP = rawMercatorY(MAX_LAT);
const MERC_BOTTOM = rawMercatorY(MIN_LAT);
const MERC_SPAN = MERC_BOTTOM - MERC_TOP;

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

const RESOURCE_POOL: ResourceType[] = ['grain', 'iron', 'oil', 'tech', 'wine', 'timber'];

function countryTerrainColor(code: string, lat: number, lng: number): string {
  if (code === 'ESP') return '#f59e0b';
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

function ringsToSvgPath(
  rings: number[][],
  width: number,
  height: number
): { pathD: string; bounds: MapBounds } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const parts: string[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    if (ring.length < 6) continue;
    let seg = '';
    for (let j = 0; j < ring.length; j += 2) {
      const lng = Math.max(-180, Math.min(180, ring[j]));
      const lat = ring[j + 1];
      const x = ((lng + 180) / 360) * width;
      const y = ((rawMercatorY(lat) - MERC_TOP) / MERC_SPAN) * height;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      seg += (j === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
    }
    parts.push(seg + 'Z');
  }

  return {
    pathD: parts.join(' '),
    bounds: [
      [Number.isFinite(minX) ? minX : 0, Number.isFinite(minY) ? minY : 0],
      [Number.isFinite(maxX) ? maxX : width, Number.isFinite(maxY) ? maxY : height],
    ],
  };
}

/**
 * Proyecta los 176 países reales y sus 4,594 provincias una sola vez para el viewport actual.
 */
export function buildRealWorldGeometry(width: number, height: number): BuiltMapGeometry {
  const countries: ProjectedCountry[] = [];
  const countriesById: Record<string, ProjectedCountry> = {};

  for (const c of RAW_COUNTRIES) {
    const { pathD, bounds } = ringsToSvgPath(c.r, width, height);
    const cx = ((Math.max(-180, Math.min(180, c.x)) + 180) / 360) * width;
    const cy = ((rawMercatorY(c.y) - MERC_TOP) / MERC_SPAN) * height;
    const item: ProjectedCountry = {
      id: c.c,
      name: c.n || c.c,
      pathD,
      bounds,
      centroid: [cx, cy],
    };
    countries.push(item);
    countriesById[item.id] = item;
  }

  const provincesByCountry: Record<string, ProjectedProvince[]> = {};
  const provincesById: Record<string, ProjectedProvince> = {};

  for (const p of RAW_PROVINCES) {
    const { pathD, bounds } = ringsToSvgPath(p.r, width, height);
    const cx = ((Math.max(-180, Math.min(180, p.x)) + 180) / 360) * width;
    const cy = ((rawMercatorY(p.y) - MERC_TOP) / MERC_SPAN) * height;
    const item: ProjectedProvince = {
      id: p.i,
      name: p.n || `Provincia ${p.i}`,
      countryId: p.c,
      pathD,
      bounds,
      centroid: [cx, cy],
    };
    if (!provincesByCountry[p.c]) provincesByCountry[p.c] = [];
    provincesByCountry[p.c].push(item);
    provincesById[item.id] = item;
  }

  return {
    countries,
    provincesByCountry,
    provincesById,
    countriesById,
    worldBounds: [
      [0, 0],
      [width, height],
    ],
  };
}

/**
 * Genera el estado inicial determinista para los 176 países y 4,594 provincias reales.
 */
export function buildInitialWorldGameData(playerCountryId = 'ESP'): {
  countries: Record<string, Country>;
  provinces: Record<string, Province>;
} {
  const countries: Record<string, Country> = {};
  const provinces: Record<string, Province> = {};
  const firstProvByCountry: Record<string, string> = {};

  for (let idx = 0; idx < RAW_PROVINCES.length; idx++) {
    const p = RAW_PROVINCES[idx];
    if (!firstProvByCountry[p.c]) firstProvByCountry[p.c] = p.i;
    const hash = (idx * 37 + p.c.charCodeAt(0) * 13) % 100;
    provinces[p.i] = {
      id: p.i,
      name: p.n || `Provincia ${p.i}`,
      countryId: p.c,
      population: 600 + (hash * 45),
      economy: 45 + (hash % 48),
      stability: 55 + ((hash * 3) % 40),
      infrastructure: 3 + (hash % 6),
      manpower: 8 + (hash % 24),
      resources: [
        RESOURCE_POOL[hash % RESOURCE_POOL.length],
        RESOURCE_POOL[(hash + 2) % RESOURCE_POOL.length],
      ],
    };
  }

  for (const c of RAW_COUNTRIES) {
    countries[c.c] = {
      id: c.c,
      name: c.n || c.c,
      color: countryTerrainColor(c.c, c.y, c.x),
      capitalProvinceId: firstProvByCountry[c.c] ?? '',
      treasury: c.c === playerCountryId ? 1500 : 900,
      politicalPower: c.c === playerCountryId ? 85 : 50,
      isPlayer: c.c === playerCountryId,
    };
  }

  return { countries, provinces };
}
