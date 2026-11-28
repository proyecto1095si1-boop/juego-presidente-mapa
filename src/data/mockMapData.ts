import type { Country, Province } from '../types/game';
import type { MapFeatureCollection } from '../types/map';

/**
 * Contornos nacionales (Nivel 1 - Global).
 * Frontera compartida España–Francia (Pirineos): [-1.8, 43.3] -> [0.5, 42.7] -> [3.2, 42.4]
 * Todos los anillos están cerrados y orientados en sentido horario (convención d3-geo).
 */
export const COUNTRIES_GEOJSON: MapFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { id: 'ESP', name: 'España' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-9.0, 43.5],
            [-1.8, 43.3],
            [0.5, 42.7],
            [3.2, 42.4],
            [0.8, 39.5],
            [-0.5, 37.5],
            [-5.6, 36.0],
            [-7.4, 37.2],
            [-7.0, 40.5],
            [-9.0, 43.5],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { id: 'FRA', name: 'Francia' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-4.6, 48.5],
            [2.4, 51.0],
            [7.8, 49.0],
            [7.5, 43.8],
            [3.2, 42.4],
            [0.5, 42.7],
            [-1.8, 43.3],
            [-1.5, 46.2],
            [-4.6, 48.5],
          ],
        ],
      },
    },
  ],
};

/**
 * Provincias (Nivel 2 - Nacional).
 * 4 provincias por país con vértices compartidos exactos (sin huecos ni solapamientos).
 */
export const PROVINCES_GEOJSON: MapFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // --- ESPAÑA ---
    {
      type: 'Feature',
      properties: { id: 'ESP_NW', name: 'Galicia y León', countryId: 'ESP' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-9.0, 43.5],
            [-1.8, 43.3],
            [-2.5, 40.5],
            [-7.0, 40.5],
            [-9.0, 43.5],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { id: 'ESP_NE', name: 'Aragón y Cataluña', countryId: 'ESP' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1.8, 43.3],
            [0.5, 42.7],
            [3.2, 42.4],
            [0.8, 39.5],
            [-2.5, 40.5],
            [-1.8, 43.3],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { id: 'ESP_CE', name: 'Castilla y Madrid', countryId: 'ESP' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-7.0, 40.5],
            [-2.5, 40.5],
            [0.8, 39.5],
            [-0.5, 37.5],
            [-5.0, 38.2],
            [-7.0, 40.5],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { id: 'ESP_SU', name: 'Andalucía', countryId: 'ESP' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-7.0, 40.5],
            [-5.0, 38.2],
            [-0.5, 37.5],
            [-5.6, 36.0],
            [-7.4, 37.2],
            [-7.0, 40.5],
          ],
        ],
      },
    },

    // --- FRANCIA ---
    {
      type: 'Feature',
      properties: { id: 'FRA_NW', name: 'Bretaña y Normandía', countryId: 'FRA' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-4.6, 48.5],
            [2.4, 51.0],
            [2.5, 46.8],
            [-1.5, 46.2],
            [-4.6, 48.5],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { id: 'FRA_NE', name: 'Île-de-France y Este', countryId: 'FRA' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [2.4, 51.0],
            [7.8, 49.0],
            [7.6, 46.4],
            [2.5, 46.8],
            [2.4, 51.0],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { id: 'FRA_SW', name: 'Aquitania y Occitania', countryId: 'FRA' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1.5, 46.2],
            [2.5, 46.8],
            [3.2, 42.4],
            [0.5, 42.7],
            [-1.8, 43.3],
            [-1.5, 46.2],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { id: 'FRA_SE', name: 'Provenza y Alpes', countryId: 'FRA' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [2.5, 46.8],
            [7.6, 46.4],
            [7.5, 43.8],
            [3.2, 42.4],
            [2.5, 46.8],
          ],
        ],
      },
    },
  ],
};

export const INITIAL_COUNTRIES: Record<string, Country> = {
  ESP: {
    id: 'ESP',
    name: 'España',
    color: '#d97706',
    capitalProvinceId: 'ESP_CE',
    treasury: 1250,
    politicalPower: 85,
    isPlayer: true,
  },
  FRA: {
    id: 'FRA',
    name: 'Francia',
    color: '#2563eb',
    capitalProvinceId: 'FRA_NE',
    treasury: 1680,
    politicalPower: 110,
    isPlayer: false,
  },
};

export const INITIAL_PROVINCES: Record<string, Province> = {
  ESP_NW: {
    id: 'ESP_NW',
    name: 'Galicia y León',
    countryId: 'ESP',
    population: 5200,
    economy: 58,
    stability: 78,
    infrastructure: 4,
    manpower: 18,
    resources: ['timber', 'iron'],
  },
  ESP_NE: {
    id: 'ESP_NE',
    name: 'Aragón y Cataluña',
    countryId: 'ESP',
    population: 9100,
    economy: 86,
    stability: 64,
    infrastructure: 7,
    manpower: 24,
    resources: ['tech', 'wine'],
  },
  ESP_CE: {
    id: 'ESP_CE',
    name: 'Castilla y Madrid',
    countryId: 'ESP',
    population: 10800,
    economy: 92,
    stability: 84,
    infrastructure: 8,
    manpower: 35,
    resources: ['tech', 'grain'],
  },
  ESP_SU: {
    id: 'ESP_SU',
    name: 'Andalucía',
    countryId: 'ESP',
    population: 8500,
    economy: 62,
    stability: 71,
    infrastructure: 5,
    manpower: 28,
    resources: ['grain', 'wine'],
  },
  FRA_NW: {
    id: 'FRA_NW',
    name: 'Bretaña y Normandía',
    countryId: 'FRA',
    population: 7400,
    economy: 70,
    stability: 82,
    infrastructure: 6,
    manpower: 22,
    resources: ['grain', 'timber'],
  },
  FRA_NE: {
    id: 'FRA_NE',
    name: 'Île-de-France y Este',
    countryId: 'FRA',
    population: 19200,
    economy: 96,
    stability: 75,
    infrastructure: 9,
    manpower: 46,
    resources: ['tech', 'iron'],
  },
  FRA_SW: {
    id: 'FRA_SW',
    name: 'Aquitania y Occitania',
    countryId: 'FRA',
    population: 11800,
    economy: 74,
    stability: 69,
    infrastructure: 6,
    manpower: 29,
    resources: ['wine', 'grain'],
  },
  FRA_SE: {
    id: 'FRA_SE',
    name: 'Provenza y Alpes',
    countryId: 'FRA',
    population: 12600,
    economy: 83,
    stability: 79,
    infrastructure: 7,
    manpower: 31,
    resources: ['tech', 'oil'],
  },
};
