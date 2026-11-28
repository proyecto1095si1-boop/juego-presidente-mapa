import { Skia, type SkPath } from '@shopify/react-native-skia';
import manifestJson from '../../assets/map/manifest.json';
import countriesLod0Json from '../../assets/map/countries_lod0.json';
import { LruCache } from './lruCache';
import { SpatialIndex, type SpatialItem } from './spatialIndex';

export interface PrecomputedCountry {
  id: string;
  name: string;
  bbox: [number, number, number, number];
  primaryBbox: [number, number, number, number];
  labelPoint: [number, number];
  area: number;
  pathLod0: string;
  pathLod1: string;
  rings: number[][];
  skPathLod0?: SkPath;
  skPathLod1?: SkPath;
}

export interface PrecomputedProvince {
  id: string;
  name: string;
  countryId: string;
  bbox: [number, number, number, number];
  labelPoint: [number, number];
  area: number;
  pathLod1: string;
  pathLod2: string;
  rings: number[][];
  skPathLod1?: SkPath;
  skPathLod2?: SkPath;
}

export interface LoadedProvinceChunk {
  id: string;
  bbox: [number, number, number, number];
  combinedBorderLod1Path: SkPath;
  combinedBorderLod2Path: SkPath;
  provinces: PrecomputedProvince[];
  spatialIndex: SpatialIndex<PrecomputedProvince>;
}

export interface ChunkMeta {
  id: string;
  gx: number;
  gy: number;
  bbox: [number, number, number, number];
  provinceCount: number;
}

const RAW_CHUNK_LOADERS: Record<string, () => unknown> = {
  chunk_0_0: () => require('../../assets/map/chunk_0_0.json'),
  chunk_0_1: () => require('../../assets/map/chunk_0_1.json'),
  chunk_1_0: () => require('../../assets/map/chunk_1_0.json'),
  chunk_1_1: () => require('../../assets/map/chunk_1_1.json'),
  chunk_2_0: () => require('../../assets/map/chunk_2_0.json'),
  chunk_2_1: () => require('../../assets/map/chunk_2_1.json'),
  chunk_3_0: () => require('../../assets/map/chunk_3_0.json'),
  chunk_3_1: () => require('../../assets/map/chunk_3_1.json'),
};

function makeSkPathOnce(svgD: string): SkPath {
  return Skia.Path.MakeFromSVGString(svgD) ?? Skia.Path.Make();
}

/**
 * Gestor singleton de datos del mapa:
 * - Convierte cada país a SkPath UNA sola vez al arrancar (< 120 ms).
 * - Indexa países y chunks en R-Trees (`rbush`).
 * - Carga chunks de provincias bajo demanda y los mantiene en una caché LRU (máx. 4 chunks activos).
 */
class MapChunkRepository {
  readonly mapWidth = manifestJson.mapWidth;
  readonly mapHeight = manifestJson.mapHeight;
  readonly chunksMeta: ChunkMeta[] = manifestJson.chunks as ChunkMeta[];

  private initialized = false;
  countries: PrecomputedCountry[] = [];
  countriesById: Record<string, PrecomputedCountry> = {};
  combinedCountryBorderPath: SkPath | null = null;
  readonly countrySpatialIndex = new SpatialIndex<PrecomputedCountry>();
  readonly chunkMetaSpatialIndex = new SpatialIndex<ChunkMeta>();
  readonly chunkCache = new LruCache<string, LoadedProvinceChunk>(4);

  init(): void {
    if (this.initialized) return;
    const raw = countriesLod0Json as unknown as {
      combinedBorderPath: string;
      countries: PrecomputedCountry[];
    };

    this.combinedCountryBorderPath = makeSkPathOnce(raw.combinedBorderPath);

    const countryItems: SpatialItem<PrecomputedCountry>[] = [];
    this.countries = raw.countries.map((c) => {
      const sk0 = makeSkPathOnce(c.pathLod0);
      const item: PrecomputedCountry = {
        ...c,
        skPathLod0: sk0,
        skPathLod1: sk0,
      };
      this.countriesById[item.id] = item;
      countryItems.push({
        minX: item.bbox[0],
        minY: item.bbox[1],
        maxX: item.bbox[2],
        maxY: item.bbox[3],
        id: item.id,
        payload: item,
      });
      return item;
    });

    this.countrySpatialIndex.load(countryItems);

    this.chunkMetaSpatialIndex.load(
      this.chunksMeta.map((m) => ({
        minX: m.bbox[0],
        minY: m.bbox[1],
        maxX: m.bbox[2],
        maxY: m.bbox[3],
        id: m.id,
        payload: m,
      }))
    );

    this.initialized = true;
  }

  /** Devuelve los chunks que intersectan el rectángulo visible (+ buffer), cargándolos en la LRU */
  getVisibleChunks(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number
  ): LoadedProvinceChunk[] {
    this.init();
    const hits = this.chunkMetaSpatialIndex.search(minX, minY, maxX, maxY);
    const result: LoadedProvinceChunk[] = [];

    for (const hit of hits) {
      let chunk = this.chunkCache.get(hit.id);
      if (!chunk) {
        const loader = RAW_CHUNK_LOADERS[hit.id];
        if (!loader) continue;
        const rawChunk = loader() as {
          id: string;
          bbox: [number, number, number, number];
          combinedBorderLod1: string;
          combinedBorderLod2: string;
          provinces: PrecomputedProvince[];
        };

        const provItems: SpatialItem<PrecomputedProvince>[] = [];
        const builtProvs = rawChunk.provinces.map((p) => {
          const sk1 = makeSkPathOnce(p.pathLod1);
          const built: PrecomputedProvince = {
            ...p,
            skPathLod1: sk1,
            skPathLod2: sk1,
          };
          provItems.push({
            minX: p.bbox[0],
            minY: p.bbox[1],
            maxX: p.bbox[2],
            maxY: p.bbox[3],
            id: p.id,
            payload: built,
          });
          return built;
        });

        const spIndex = new SpatialIndex<PrecomputedProvince>();
        spIndex.load(provItems);

        const border1 = makeSkPathOnce(rawChunk.combinedBorderLod1);
        chunk = {
          id: rawChunk.id,
          bbox: rawChunk.bbox,
          combinedBorderLod1Path: border1,
          combinedBorderLod2Path: border1,
          provinces: builtProvs,
          spatialIndex: spIndex,
        };
        this.chunkCache.set(hit.id, chunk);
      }
      result.push(chunk);
    }

    return result;
  }
}

export const mapChunkRepo = new MapChunkRepository();
