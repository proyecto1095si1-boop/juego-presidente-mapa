import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import {
  Canvas,
  Group,
  Path as SkiaPath,
  Rect as SkiaRect,
  Text as SkiaText,
  matchFont,
} from '@shopify/react-native-skia';
import { GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue } from 'react-native-reanimated';
import {
  mapChunkRepo,
  type LoadedProvinceChunk,
  type PrecomputedCountry,
  type PrecomputedProvince,
} from '../data/chunkLoader';
import type { MapCameraController } from '../hooks/useMapCamera';
import { useMapGestures } from '../hooks/useMapGestures';
import { useGameStore } from '../store/useGameStore';
import { getProvinceColor } from '../utils/mapModes';
import { hitTestWorldMap } from './hitTest';
import { computeVisibleLabels } from './labels';

interface WorldMapProps {
  width: number;
  height: number;
  camera: MapCameraController;
  showDebug?: boolean;
}

/**
 * Componente <WorldMap /> acelerado por GPU con @shopify/react-native-skia:
 * - Capa estática: países con SkPath preconstruidos + 1 solo Path combinado para fronteras nacionales.
 * - Culling por chunks (R-Tree + LRU): carga y dibuja SOLO los chunks de provincias dentro del viewport (+ buffer).
 * - Capa dinámica: país seleccionado, provincia seleccionada y etiquetas sin colisión con histéresis.
 * - HUD de telemetría Debug (FPS, paths dibujados, chunks en LRU y memoria).
 */
export const WorldMap: React.FC<WorldMapProps> = ({
  width,
  height,
  camera,
  showDebug = true,
}) => {
  mapChunkRepo.init();

  const focusedCountryId = useGameStore((s) => s.focusedCountryId);
  const selectedProvinceId = useGameStore((s) => s.selectedProvinceId);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const mapMode = useGameStore((s) => s.mapMode);
  const countriesStore = useGameStore((s) => s.countries);
  const provincesStore = useGameStore((s) => s.provinces);
  const focusCountry = useGameStore((s) => s.focusCountry);
  const selectProvince = useGameStore((s) => s.selectProvince);

  // Fuente del sistema reutilizada (no se recrea por frame)
  const labelFont = useMemo(() => {
    try {
      return matchFont({
        fontFamily: Platform.select({ ios: 'Helvetica', android: 'sans-serif', default: 'sans-serif' }),
        fontSize: 11,
        fontWeight: 'bold',
      });
    } catch {
      return null;
    }
  }, []);

  // Medidor de FPS real en modo debug
  const [fps, setFps] = useState(60);
  useEffect(() => {
    if (!showDebug) return;
    let frames = 0;
    let last = Date.now();
    let rafId = 0;
    const loop = () => {
      frames++;
      const now = Date.now();
      if (now - last >= 1000) {
        setFps(Math.min(60, Math.round((frames * 1000) / (now - last))));
        frames = 0;
        last = now;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [showDebug]);

  const vp = camera.viewportRect;
  const scaleX = width / mapChunkRepo.mapWidth;
  const scaleY = height / mapChunkRepo.mapHeight;

  // Convertir rectángulo visible de pantalla a coordenadas del mundo (2048x1248) + buffer de 60px
  const worldViewport = useMemo(() => {
    const bufferX = 60 / Math.max(1, vp.scale);
    const bufferY = 60 / Math.max(1, vp.scale);
    return {
      minX: Math.max(0, vp.minX / scaleX - bufferX),
      maxX: Math.min(mapChunkRepo.mapWidth, vp.maxX / scaleX + bufferX),
      minY: Math.max(0, vp.minY / scaleY - bufferY),
      maxY: Math.min(mapChunkRepo.mapHeight, vp.maxY / scaleY + bufferY),
      scale: vp.scale,
    };
  }, [vp, scaleX, scaleY]);

  // Países cuyo bounding box intersecta el viewport actual (consulta R-Tree)
  const visibleCountries = useMemo<PrecomputedCountry[]>(() => {
    return mapChunkRepo.countrySpatialIndex
      .search(
        worldViewport.minX,
        worldViewport.minY,
        worldViewport.maxX,
        worldViewport.maxY
      )
      .map((item) => item.payload);
  }, [worldViewport]);

  // Chunks de provincias visibles (solo en LOD1/LOD2: zoom >= 1.65)
  const visibleChunks = useMemo<LoadedProvinceChunk[]>(() => {
    if (worldViewport.scale < 1.65) return [];
    return mapChunkRepo.getVisibleChunks(
      worldViewport.minX,
      worldViewport.minY,
      worldViewport.maxX,
      worldViewport.maxY
    );
  }, [worldViewport]);

  // Provincias individuales detalladas solo en LOD2 (zoom >= 2.2) o cuando el modo no es político
  const visibleProvincesLod2 = useMemo<PrecomputedProvince[]>(() => {
    if (worldViewport.scale < 2.1 && mapMode === 'political') return [];
    const list: PrecomputedProvince[] = [];
    for (const chunk of visibleChunks) {
      const hits = chunk.spatialIndex.search(
        worldViewport.minX,
        worldViewport.minY,
        worldViewport.maxX,
        worldViewport.maxY
      );
      for (const h of hits) list.push(h.payload);
    }
    return list.slice(0, 240);
  }, [worldViewport, visibleChunks, mapMode]);

  // Etiquetas visibles con detección de colisiones e histéresis
  const visibleLabels = useMemo(() => {
    return computeVisibleLabels(
      visibleCountries,
      visibleChunks,
      worldViewport.minX,
      worldViewport.minY,
      worldViewport.maxX,
      worldViewport.maxY,
      worldViewport.scale
    );
  }, [visibleCountries, visibleChunks, worldViewport]);

  /**
   * Función centerOnRegion(regionId):
   * Usa el primaryBbox (polígono continental principal) para evitar que países con islas dispersas
   * (Estados Unidos, Francia, Indonesia) encuadren medio océano.
   */
  const centerOnRegion = useCallback(
    (countryId: string) => {
      const c = mapChunkRepo.countriesById[countryId];
      if (!c) return;
      const [minX, minY, maxX, maxY] = c.primaryBbox;
      camera.focusOn(
        [
          [minX * scaleX, minY * scaleY],
          [maxX * scaleX, maxY * scaleY],
        ],
        64
      );
    },
    [camera, scaleX, scaleY]
  );

  // Tap sobre el mapa usando R-Tree + pointInRings
  const handleSingleTap = useCallback(
    (screenX: number, screenY: number) => {
      const sc = camera.scale.value;
      const tx = camera.translateX.value;
      const ty = camera.translateY.value;
      const halfW = width / 2;
      const halfH = height / 2;

      const mapScreenX = halfW + (screenX - halfW - tx) / sc;
      const mapScreenY = halfH + (screenY - halfH - ty) / sc;
      const worldX = mapScreenX / scaleX;
      const worldY = mapScreenY / scaleY;

      const hit = hitTestWorldMap(worldX, worldY, sc);
      if (hit.province && sc >= 1.85) {
        selectProvince(hit.province.id);
      } else if (hit.country) {
        focusCountry(hit.country.id);
        centerOnRegion(hit.country.id);
      }
    },
    [camera, width, height, scaleX, scaleY, selectProvince, focusCountry, centerOnRegion]
  );

  const composedGesture = useMapGestures({
    camera,
    viewportWidth: width,
    viewportHeight: height,
    onSingleTap: handleSingleTap,
  });

  // Transformación única en el UI thread leída por el Group de Skia
  const skiaTransform = useDerivedValue(() => {
    const sc = camera.scale.value;
    const tx = camera.translateX.value;
    const ty = camera.translateY.value;
    const cx = width / 2;
    const cy = height / 2;
    return [
      { translateX: cx + tx },
      { translateY: cy + ty },
      { scale: sc },
      { translateX: -cx },
      { translateY: -cy },
      { scaleX },
      { scaleY },
    ];
  }, [width, height, scaleX, scaleY]);

  const countryStrokeWidth = 1.1 / Math.max(1, worldViewport.scale * scaleX);
  const provStrokeWidth = 0.65 / Math.max(1, worldViewport.scale * scaleX);
  const highlightStrokeWidth = 2.4 / Math.max(1, worldViewport.scale * scaleX);

  const focusedCountry = focusedCountryId ? mapChunkRepo.countriesById[focusedCountryId] : null;
  const playerCountry = mapChunkRepo.countriesById[playerCountryId] ?? null;

  const selectedProvinceObj = useMemo(() => {
    if (!selectedProvinceId) return null;
    for (const ch of visibleChunks) {
      const found = ch.provinces.find((p) => p.id === selectedProvinceId);
      if (found) return found;
    }
    return null;
  }, [selectedProvinceId, visibleChunks]);

  const totalPathsDrawn =
    visibleCountries.length +
    visibleProvincesLod2.length +
    visibleChunks.length +
    1 +
    (focusedCountry ? 1 : 0) +
    (selectedProvinceObj ? 1 : 0);

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <View style={styles.container}>
          <Canvas style={styles.canvas}>
            <SkiaRect x={0} y={0} width={width} height={height} color="#2269a6" />

            <Group transform={skiaTransform}>
              {/* Sombra 3D y borde costero turquesa luminoso (1 solo Path combinado) */}
              {mapChunkRepo.combinedCountryBorderPath && (
                <SkiaPath
                  path={mapChunkRepo.combinedCountryBorderPath}
                  color="rgba(103, 232, 249, 0.48)"
                  style="stroke"
                  strokeWidth={countryStrokeWidth * 3.8}
                  strokeJoin="round"
                />
              )}

              {/* CAPA ESTÁTICA: Relleno de países visibles en el viewport */}
              {visibleCountries.map((c) => {
                if (!c.skPathLod0) return null;
                const fill = countriesStore[c.id]?.color ?? '#c9b98b';
                return <SkiaPath key={c.id} path={c.skPathLod0} color={fill} style="fill" />;
              })}

              {/* LOD2: Relleno de provincias del cuadrante visible */}
              {visibleProvincesLod2.map((p) => {
                if (!p.skPathLod1) return null;
                const pData = provincesStore[p.id];
                const fill = pData
                  ? getProvinceColor(pData, mapMode, countriesStore)
                  : countriesStore[p.countryId]?.color ?? '#c9b98b';
                return <SkiaPath key={p.id} path={p.skPathLod1} color={fill} style="fill" />;
              })}

              {/* LOD1/LOD2: 1 solo Path combinado de fronteras provinciales por chunk visible */}
              {visibleChunks.map((chunk) => (
                <SkiaPath
                  key={`cb_${chunk.id}`}
                  path={chunk.combinedBorderLod1Path}
                  color="rgba(45, 35, 22, 0.42)"
                  style="stroke"
                  strokeWidth={provStrokeWidth}
                />
              ))}

              {/* 1 solo Path combinado para todas las fronteras nacionales */}
              {mapChunkRepo.combinedCountryBorderPath && (
                <SkiaPath
                  path={mapChunkRepo.combinedCountryBorderPath}
                  color="#f8fafc"
                  style="stroke"
                  strokeWidth={countryStrokeWidth}
                  strokeJoin="round"
                />
              )}

              {/* CAPA DINÁMICA: País del jugador, País seleccionado y Provincia seleccionada */}
              {playerCountry?.skPathLod0 && (
                <SkiaPath
                  path={playerCountry.skPathLod0}
                  color="#3b82f6"
                  style="stroke"
                  strokeWidth={highlightStrokeWidth}
                />
              )}

              {focusedCountry?.skPathLod0 && (
                <SkiaPath
                  path={focusedCountry.skPathLod0}
                  color="#fef08a"
                  style="stroke"
                  strokeWidth={highlightStrokeWidth}
                />
              )}

              {selectedProvinceObj?.skPathLod1 && (
                <>
                  <SkiaPath
                    path={selectedProvinceObj.skPathLod1}
                    color="rgba(253, 224, 71, 0.65)"
                    style="fill"
                  />
                  <SkiaPath
                    path={selectedProvinceObj.skPathLod1}
                    color="#ffffff"
                    style="stroke"
                    strokeWidth={highlightStrokeWidth}
                  />
                </>
              )}

              {/* ETIQUETAS (NOMBRES) con punto polylabel y sin colisiones */}
              {labelFont &&
                visibleLabels.map((lbl) => (
                  <SkiaText
                    key={lbl.id}
                    x={lbl.worldX - (lbl.text.length * 3.1)}
                    y={lbl.worldY}
                    text={lbl.text}
                    font={labelFont}
                    color={lbl.kind === 'country' ? '#ffffff' : '#fef08a'}
                  />
                ))}
            </Group>
          </Canvas>

          {/* HUD Debug de Rendimiento (FPS, Paths, Chunks LRU, LOD) */}
          {showDebug && (
            <View style={styles.debugBadge} pointerEvents="none">
              <Text style={styles.debugText}>
                {fps} FPS · Paths: {totalPathsDrawn} · Chunks LRU: {mapChunkRepo.chunkCache.size}/4 ·
                LOD: {worldViewport.scale < 1.65 ? '0 (Global)' : worldViewport.scale < 2.2 ? '1 (Medio)' : '2 (Provincias)'}
              </Text>
            </View>
          )}
        </View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#12385e' },
  canvas: { flex: 1, width: '100%', height: '100%' },
  debugBadge: {
    position: 'absolute',
    top: 52,
    left: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderColor: 'rgba(56, 189, 248, 0.45)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  debugText: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '800',
  },
});
