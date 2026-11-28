import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { MapCameraController } from '../../hooks/useMapCamera';
import { useMapGestures } from '../../hooks/useMapGestures';
import { useGameStore } from '../../store/useGameStore';
import type { BuiltMapGeometry } from '../../utils/projection';
import { getProvinceColor } from '../../utils/mapModes';
import { CountryPolygon } from './CountryPolygon';
import { ProvincePolygon } from './ProvincePolygon';

interface MapCanvasProps {
  width: number;
  height: number;
  geometry: BuiltMapGeometry;
  camera: MapCameraController;
}

const OCEAN_LABELS: { name: string; nx: number; ny: number }[] = [
  { name: 'OCÉANO PACÍFICO', nx: 0.11, ny: 0.56 },
  { name: 'OCÉANO ATLÁNTICO', nx: 0.39, ny: 0.44 },
  { name: 'ATLÁNTICO SUR', nx: 0.44, ny: 0.74 },
  { name: 'OCÉANO ÍNDICO', nx: 0.71, ny: 0.68 },
  { name: 'MAR MEDITERRÁNEO', nx: 0.54, ny: 0.37 },
  { name: 'MAR CARIBE', nx: 0.29, ny: 0.52 },
];

export const MapCanvas: React.FC<MapCanvasProps> = ({
  width,
  height,
  geometry,
  camera,
}) => {
  const viewLevel = useGameStore((s) => s.viewLevel);
  const focusedCountryId = useGameStore((s) => s.focusedCountryId);
  const selectedProvinceId = useGameStore((s) => s.selectedProvinceId);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const mapMode = useGameStore((s) => s.mapMode);
  const countries = useGameStore((s) => s.countries);
  const provinces = useGameStore((s) => s.provinces);
  const focusCountry = useGameStore((s) => s.focusCountry);
  const selectProvince = useGameStore((s) => s.selectProvince);
  const resetToGlobal = useGameStore((s) => s.resetToGlobal);

  const isTapAllowed = useCallback(() => {
    return Date.now() - camera.lastPanEndMs.value > 180;
  }, [camera.lastPanEndMs]);

  const handlePressCountry = useCallback(
    (countryId: string) => {
      if (!isTapAllowed()) return;
      const countryGeom = geometry.countriesById[countryId];
      if (!countryGeom) return;
      focusCountry(countryId);
      camera.focusOn(countryGeom.bounds, 68);
    },
    [isTapAllowed, geometry.countriesById, focusCountry, camera]
  );

  const handleSelectProvince = useCallback(
    (provinceId: string) => {
      if (!isTapAllowed()) return;
      selectProvince(provinceId);
    },
    [isTapAllowed, selectProvince]
  );

  const handlePressOcean = useCallback(() => {
    if (!isTapAllowed()) return;
    if (viewLevel === 'national') {
      resetToGlobal();
      camera.resetToGlobal(geometry.worldBounds);
    }
  }, [isTapAllowed, viewLevel, resetToGlobal, camera, geometry.worldBounds]);

  const handleZoomThresholdCrossed = useCallback(
    (mapCenterX: number, mapCenterY: number) => {
      if (viewLevel === 'national') return;
      for (const country of geometry.countries) {
        const [[minX, minY], [maxX, maxY]] = country.bounds;
        if (
          mapCenterX >= minX &&
          mapCenterX <= maxX &&
          mapCenterY >= minY &&
          mapCenterY <= maxY
        ) {
          focusCountry(country.id);
          return;
        }
      }
    },
    [viewLevel, geometry.countries, focusCountry]
  );

  const composedGesture = useMapGestures({
    camera,
    viewportWidth: width,
    viewportHeight: height,
    onZoomThresholdCrossed: handleZoomThresholdCrossed,
  });

  const cameraAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: camera.translateX.value },
      { translateY: camera.translateY.value },
      { scale: camera.scale.value },
    ],
  }));

  // Combina todos los contornos en un solo path para sombra 3D + halo costero blanco (estilo MA 2)
  const combinedWorldPath = useMemo(
    () => geometry.countries.map((c) => c.pathD).join(' '),
    [geometry.countries]
  );

  const activeProvinces = useMemo(() => {
    if (viewLevel !== 'national' || !focusedCountryId) return [];
    const list = geometry.provincesByCountry[focusedCountryId] ?? [];
    if (!selectedProvinceId) return list;
    return [
      ...list.filter((p) => p.id !== selectedProvinceId),
      ...list.filter((p) => p.id === selectedProvinceId),
    ];
  }, [viewLevel, focusedCountryId, geometry.provincesByCountry, selectedProvinceId]);

  const provinceColors = useMemo(() => {
    const map: Record<string, string> = {};
    for (const provGeom of activeProvinces) {
      const provData = provinces[provGeom.id];
      if (provData) {
        map[provGeom.id] = getProvinceColor(provData, mapMode, countries);
      }
    }
    return map;
  }, [activeProvinces, provinces, mapMode, countries]);

  const playerCountryGeom = geometry.countriesById[playerCountryId];

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <View style={styles.container}>
          <Animated.View style={[styles.container, cameraAnimatedStyle]}>
            <Svg width={width} height={height}>
              <Defs>
                <RadialGradient id="ma2Ocean" cx="50%" cy="45%" r="72%">
                  <Stop offset="0%" stopColor="#2e6da4" />
                  <Stop offset="55%" stopColor="#1d4f7c" />
                  <Stop offset="100%" stopColor="#0f2c4a" />
                </RadialGradient>
              </Defs>

              {/* Océano batimétrico estilo Modern Age 2 */}
              <Rect
                x={0}
                y={0}
                width={width}
                height={height}
                fill="url(#ma2Ocean)"
                onPress={handlePressOcean}
              />

              {/* Nombres de océanos y mares */}
              <G pointerEvents="none">
                {OCEAN_LABELS.map((o) => (
                  <SvgText
                    key={o.name}
                    x={width * o.nx}
                    y={height * o.ny}
                    fill="rgba(205, 234, 255, 0.34)"
                    fontSize={9}
                    fontStyle="italic"
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    {o.name}
                  </SvgText>
                ))}
              </G>

              <G>
                {/* Capa 1: Halo celeste de aguas poco profundas */}
                <Path
                  d={combinedWorldPath}
                  fill="none"
                  stroke="rgba(125, 211, 252, 0.32)"
                  strokeWidth={6}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />

                {/* Capa 2: Sombra 3D proyectada de continentes */}
                <Path
                  d={combinedWorldPath}
                  fill="rgba(6, 18, 34, 0.48)"
                  transform="translate(2.5, 3)"
                  pointerEvents="none"
                />

                {/* Capa 3: Borde costero blanco nítido (sello visual de Modern Age 2/3) */}
                <Path
                  d={combinedWorldPath}
                  fill="none"
                  stroke="#f8fafc"
                  strokeWidth={2.6}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />

                {/* Nivel 1: Países */}
                {geometry.countries.map((country) => {
                  const countryData = countries[country.id];
                  const isFocused = viewLevel === 'national' && focusedCountryId === country.id;
                  const isDimmed = viewLevel === 'national' && focusedCountryId !== country.id;
                  return (
                    <CountryPolygon
                      key={country.id}
                      id={country.id}
                      pathD={country.pathD}
                      fill={countryData?.color ?? '#c9b98b'}
                      isDimmed={isDimmed}
                      isFocused={isFocused}
                      cameraScale={camera.scale}
                      onPressCountry={handlePressCountry}
                    />
                  );
                })}

                {/* Borde azul real para el país del jugador (estilo Modern Age 2/3) */}
                {playerCountryGeom && (
                  <Path
                    d={playerCountryGeom.pathD}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth={2.4}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    pointerEvents="none"
                  />
                )}

                {/* Nivel 2: Provincias del país enfocado */}
                {activeProvinces.map((prov) => (
                  <ProvincePolygon
                    key={prov.id}
                    id={prov.id}
                    pathD={prov.pathD}
                    fill={provinceColors[prov.id] ?? '#c9b98b'}
                    isSelected={selectedProvinceId === prov.id}
                    cameraScale={camera.scale}
                    onSelect={handleSelectProvince}
                  />
                ))}

                {/* Marcador dorado de capital del jugador */}
                {playerCountryGeom && (
                  <G pointerEvents="none">
                    <Circle
                      cx={playerCountryGeom.centroid[0]}
                      cy={playerCountryGeom.centroid[1]}
                      r={3.2}
                      fill="#fbbf24"
                      stroke="#14100a"
                      strokeWidth={0.9}
                    />
                  </G>
                )}

                {/* Etiquetas de países principales en Nivel 1 (doble pasada: halo oscuro + relleno blanco nítido) */}
                {viewLevel === 'global' &&
                  geometry.countries.map((country) => {
                    const boxW = country.bounds[1][0] - country.bounds[0][0];
                    if (boxW < 24) return null;
                    const fontSize = Math.max(6.2, Math.min(11.5, boxW * 0.12));
                    const label = country.name.toUpperCase();
                    return (
                      <G key={`label-${country.id}`} pointerEvents="none">
                        <SvgText
                          x={country.centroid[0]}
                          y={country.centroid[1]}
                          fill="none"
                          stroke="#120e08"
                          strokeWidth={2.2}
                          strokeLinejoin="round"
                          fontSize={fontSize}
                          fontWeight="900"
                          textAnchor="middle"
                        >
                          {label}
                        </SvgText>
                        <SvgText
                          x={country.centroid[0]}
                          y={country.centroid[1]}
                          fill="#ffffff"
                          fontSize={fontSize}
                          fontWeight="900"
                          textAnchor="middle"
                        >
                          {label}
                        </SvgText>
                      </G>
                    );
                  })}

                {/* Etiquetas de provincias en Nivel 2 (halo oscuro + texto nítido) */}
                {viewLevel === 'national' &&
                  activeProvinces.map((prov) => {
                    const boxW = prov.bounds[1][0] - prov.bounds[0][0];
                    if (boxW < 3.5 && selectedProvinceId !== prov.id) return null;
                    const isSel = selectedProvinceId === prov.id;
                    return (
                      <G key={`plabel-${prov.id}`} pointerEvents="none">
                        <SvgText
                          x={prov.centroid[0]}
                          y={prov.centroid[1]}
                          fill="none"
                          stroke="#120e08"
                          strokeWidth={1.1}
                          strokeLinejoin="round"
                          fontSize={3.6}
                          fontWeight="800"
                          textAnchor="middle"
                        >
                          {prov.name}
                        </SvgText>
                        <SvgText
                          x={prov.centroid[0]}
                          y={prov.centroid[1]}
                          fill={isSel ? '#fef08a' : '#ffffff'}
                          fontSize={3.6}
                          fontWeight="800"
                          textAnchor="middle"
                        >
                          {prov.name}
                        </SvgText>
                      </G>
                    );
                  })}
              </G>
            </Svg>
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f2c4a',
  },
});
