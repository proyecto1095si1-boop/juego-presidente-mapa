import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map as MapLibreMap,
} from '@maplibre/maplibre-react-native';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { useGameStore } from '../store/useGameStore';
import { getOfflineMapLibreData } from './mapLibreGeoJson';

export interface MapLibreWorldMapRef {
  centerOnCountry: (countryId: string) => void;
  centerOnProvince: (provinceId: string) => void;
  resetToGlobal: () => void;
}

interface MapLibreWorldMapProps {
  initialCountryId: string;
}

/**
 * Estilo 100% offline para MapLibre Native (OpenGL/Vulkan 60 FPS):
 * Sin calles ni ruido de Google Maps — solo océano vibrante estilo Modern Age 2
 * + fuentes SDF nativas en GPU para nombres 100% nítidos en cualquier nivel de zoom.
 */
const GAME_OFFLINE_STYLE: StyleSpecification = {
  version: 8,
  name: 'Atlas Imperio Strategy Style',
  sources: {},
  layers: [
    {
      id: 'ocean-bg',
      type: 'background',
      paint: {
        'background-color': '#1f66a6',
      },
    },
  ],
};

export const MapLibreWorldMap = forwardRef<MapLibreWorldMapRef, MapLibreWorldMapProps>(
  ({ initialCountryId }, ref) => {
    const cameraRef = useRef<CameraRef>(null);
    const data = useMemo(() => getOfflineMapLibreData(), []);

    const playerCountryId = useGameStore((s) => s.playerCountryId);
    const focusedCountryId = useGameStore((s) => s.focusedCountryId);
    const selectedProvinceId = useGameStore((s) => s.selectedProvinceId);
    const focusCountry = useGameStore((s) => s.focusCountry);
    const selectProvince = useGameStore((s) => s.selectProvince);

    const centerOnCountry = useCallback(
      (countryId: string) => {
        const bounds = data.countryBoundsById[countryId];
        if (!bounds) return;
        cameraRef.current?.fitBounds(bounds, {
          padding: { top: 64, bottom: 64, left: 64, right: 64 },
          duration: 650,
          easing: 'ease',
        });
      },
      [data.countryBoundsById]
    );

    const centerOnProvince = useCallback(
      (provinceId: string) => {
        const bounds = data.provinceBoundsById[provinceId];
        if (!bounds) return;
        cameraRef.current?.fitBounds(bounds, {
          padding: { top: 80, bottom: 80, left: 80, right: 80 },
          duration: 600,
          easing: 'ease',
        });
      },
      [data.provinceBoundsById]
    );

    const resetToGlobal = useCallback(() => {
      cameraRef.current?.easeTo({
        center: [0, 18],
        zoom: 1.2,
        duration: 650,
      });
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        centerOnCountry,
        centerOnProvince,
        resetToGlobal,
      }),
      [centerOnCountry, centerOnProvince, resetToGlobal]
    );

    const initialBounds = data.countryBoundsById[initialCountryId];

    const handleCountryPress = useCallback(
      (e: { nativeEvent: { features: Array<{ properties?: Record<string, unknown> | null }> } }) => {
        const feat = e.nativeEvent.features?.[0];
        const cid = feat?.properties?.id;
        if (typeof cid === 'string') {
          focusCountry(cid);
          centerOnCountry(cid);
        }
      },
      [focusCountry, centerOnCountry]
    );

    const handleProvincePress = useCallback(
      (e: { nativeEvent: { features: Array<{ properties?: Record<string, unknown> | null }> } }) => {
        const feat = e.nativeEvent.features?.[0];
        const pid = feat?.properties?.id;
        if (typeof pid === 'string') {
          selectProvince(pid);
        }
      },
      [selectProvince]
    );

    return (
      <View style={styles.container}>
        <MapLibreMap
          style={styles.map}
          mapStyle={GAME_OFFLINE_STYLE}
          logo={false}
          attribution={false}
          compass={false}
        >
          <Camera
            ref={cameraRef}
            minZoom={0.8}
            maxZoom={11}
            initialViewState={
              initialBounds
                ? {
                    bounds: initialBounds,
                    padding: { top: 64, bottom: 64, left: 64, right: 64 },
                  }
                : { center: [0, 18], zoom: 1.2 }
            }
          />

          {/* 1. Capa de Países (176 naciones) con halo turquesa, costa blanca y relleno vibrante */}
          <GeoJSONSource
            id="countries-src"
            data={data.countriesPolygons}
            onPress={handleCountryPress}
          >
            <Layer
              id="countries-coastal-halo"
              type="line"
              layout={{ 'line-join': 'round' }}
              paint={{
                'line-color': 'rgba(103, 232, 249, 0.55)',
                'line-width': 6,
              }}
            />
            <Layer
              id="countries-white-rim"
              type="line"
              layout={{ 'line-join': 'round' }}
              paint={{
                'line-color': '#f8fafc',
                'line-width': 2.6,
              }}
            />
            <Layer
              id="countries-fill"
              type="fill"
              paint={{
                'fill-color': ['get', 'color'],
                'fill-opacity': 0.94,
              }}
            />
            <Layer
              id="countries-borders"
              type="line"
              layout={{ 'line-join': 'round' }}
              paint={{
                'line-color': '#4a3b26',
                'line-width': 0.9,
              }}
            />
            <Layer
              id="player-country-border"
              type="line"
              filter={['==', ['get', 'id'], playerCountryId]}
              layout={{ 'line-join': 'round' }}
              paint={{
                'line-color': '#3b82f6',
                'line-width': 3.0,
              }}
            />
            {focusedCountryId && (
              <Layer
                id="focused-country-border"
                type="line"
                filter={['==', ['get', 'id'], focusedCountryId]}
                layout={{ 'line-join': 'round' }}
                paint={{
                  'line-color': '#fef08a',
                  'line-width': 2.8,
                }}
              />
            )}
          </GeoJSONSource>

          {/* 2. Capa de Provincias (4,594 provincias, tiling automático en GPU desde zoom 3.2) */}
          <GeoJSONSource
            id="provinces-src"
            data={data.provincesPolygons}
            onPress={handleProvincePress}
          >
            <Layer
              id="provinces-borders"
              type="line"
              minzoom={3.2}
              paint={{
                'line-color': 'rgba(42, 32, 18, 0.45)',
                'line-width': 0.85,
              }}
            />
            {selectedProvinceId && (
              <>
                <Layer
                  id="selected-province-fill"
                  type="fill"
                  filter={['==', ['get', 'id'], selectedProvinceId]}
                  paint={{
                    'fill-color': '#fde047',
                    'fill-opacity': 0.55,
                  }}
                />
                <Layer
                  id="selected-province-border"
                  type="line"
                  filter={['==', ['get', 'id'], selectedProvinceId]}
                  paint={{
                    'line-color': '#ffffff',
                    'line-width': 2.4,
                  }}
                />
              </>
            )}
          </GeoJSONSource>

          {/* 3. Nombres de Países (GPU SDF: siempre nítidos, cero pixelado, anticolisión nativa) */}
          <GeoJSONSource id="countries-labels-src" data={data.countriesLabels}>
            <Layer
              id="countries-labels"
              type="symbol"
              layout={{
                'text-field': ['get', 'name'],
                'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 4, 15, 7, 18],
                'text-allow-overlap': false,
                'text-padding': 6,
              }}
              paint={{
                'text-color': '#ffffff',
                'text-halo-color': '#120e08',
                'text-halo-width': 2.0,
                'text-opacity': ['interpolate', ['linear'], ['zoom'], 4.2, 1, 5.5, 0.4],
              }}
            />
          </GeoJSONSource>

          {/* 4. Nombres de Provincias al hacer zoom (GPU SDF, 100% nítidos) */}
          <GeoJSONSource id="provinces-labels-src" data={data.provincesLabels}>
            <Layer
              id="provinces-labels"
              type="symbol"
              minzoom={4.0}
              layout={{
                'text-field': ['get', 'name'],
                'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 7, 13],
                'text-allow-overlap': false,
                'text-padding': 4,
              }}
              paint={{
                'text-color': '#fef9c3',
                'text-halo-color': '#120e08',
                'text-halo-width': 1.8,
              }}
            />
          </GeoJSONSource>
        </MapLibreMap>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1f66a6',
  },
  map: {
    flex: 1,
  },
});
