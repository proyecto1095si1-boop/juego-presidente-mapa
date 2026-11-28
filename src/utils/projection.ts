import { geoNaturalEarth1, geoPath } from 'd3-geo';
import type {
  MapBounds,
  MapFeatureCollection,
  ProjectedCountry,
  ProjectedProvince,
} from '../types/map';

export interface BuiltMapGeometry {
  countries: ProjectedCountry[];
  provincesByCountry: Record<string, ProjectedProvince[]>;
  provincesById: Record<string, ProjectedProvince>;
  countriesById: Record<string, ProjectedCountry>;
  worldBounds: MapBounds;
}

/**
 * Proyecta países y provincias UNA sola vez usando geoNaturalEarth1 ajustada al viewport.
 * Nunca debe invocarse dentro de callbacks de gestos ni en cada render.
 */
export function buildMapGeometry(
  countriesGeo: MapFeatureCollection,
  provincesGeo: MapFeatureCollection,
  width: number,
  height: number
): BuiltMapGeometry {
  const paddingX = Math.max(48, width * 0.1);
  const paddingY = Math.max(40, height * 0.12);

  const projection = geoNaturalEarth1().fitExtent(
    [
      [paddingX, paddingY],
      [width - paddingX, height - paddingY],
    ],
    countriesGeo
  );

  const pathGenerator = geoPath(projection);
  const worldBounds = pathGenerator.bounds(countriesGeo) as MapBounds;

  const countries: ProjectedCountry[] = [];
  const countriesById: Record<string, ProjectedCountry> = {};

  for (const feature of countriesGeo.features) {
    const pathD = pathGenerator(feature) ?? '';
    const bounds = pathGenerator.bounds(feature) as MapBounds;
    const centroid = pathGenerator.centroid(feature) as [number, number];
    const item: ProjectedCountry = {
      id: feature.properties.id,
      name: feature.properties.name,
      pathD,
      bounds,
      centroid,
    };
    countries.push(item);
    countriesById[item.id] = item;
  }

  const provincesByCountry: Record<string, ProjectedProvince[]> = {};
  const provincesById: Record<string, ProjectedProvince> = {};

  for (const feature of provincesGeo.features) {
    const countryId = feature.properties.countryId ?? '';
    const pathD = pathGenerator(feature) ?? '';
    const bounds = pathGenerator.bounds(feature) as MapBounds;
    const centroid = pathGenerator.centroid(feature) as [number, number];
    const item: ProjectedProvince = {
      id: feature.properties.id,
      name: feature.properties.name,
      countryId,
      pathD,
      bounds,
      centroid,
    };
    if (!provincesByCountry[countryId]) {
      provincesByCountry[countryId] = [];
    }
    provincesByCountry[countryId].push(item);
    provincesById[item.id] = item;
  }

  return {
    countries,
    provincesByCountry,
    provincesById,
    countriesById,
    worldBounds,
  };
}
