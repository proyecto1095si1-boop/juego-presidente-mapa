import type { Feature, FeatureCollection, Polygon } from 'geojson';

export interface GeoEntityProperties {
  id: string;
  name: string;
  countryId?: string;
}

export type MapFeature = Feature<Polygon, GeoEntityProperties>;
export type MapFeatureCollection = FeatureCollection<Polygon, GeoEntityProperties>;

/** Bounding box proyectado en coordenadas SVG: [[minX, minY], [maxX, maxY]] */
export type MapBounds = [[number, number], [number, number]];

export interface ProjectedCountry {
  id: string;
  name: string;
  pathD: string;
  bounds: MapBounds;
  centroid: [number, number];
}

export interface ProjectedProvince {
  id: string;
  name: string;
  countryId: string;
  pathD: string;
  bounds: MapBounds;
  centroid: [number, number];
}

export interface CameraTarget {
  translateX: number;
  translateY: number;
  scale: number;
}
