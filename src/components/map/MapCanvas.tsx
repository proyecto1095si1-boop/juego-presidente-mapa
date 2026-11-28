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
import { PROVINCE_CULLING_ZOOM, PROVINCE_LABEL_ZOOM } from '../../utils/camera';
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
      camera.focusOn(countryGeom.bounds, 64);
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
    resetToGlobal();
    camera.resetToGlobal();
  }, [isTapAllowed, resetToGlobal, camera]);

  const composedGesture = useMapGestures({
    camera,
    viewportWidth: width,
    viewportHeight: height,
  });

  const cameraAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: camera.translateX.value },
      { translateY: camera.translateY.value },
      { scale: camera.scale.value },
    ],
  }));

  const combinedWorldPath = useMemo(
    () => geometry.countries.map((c) => c.pathD).join(' '),
    [geometry.countries]
  );

  const allProvincesList = useMemo(
    () => Object.values(geometry.provincesById),
    [geometry.provincesById]
  );

  const vp = camera.viewportRect;
  const showProvincesNow = vp.scale >= PROVINCE_CULLING_ZOOM;
  const showProvinceLabelsNow = vp.scale >= PROVINCE_LABEL_ZOOM;

  /**
   * Culling dinámico por cuadrante visible (viewport):
   * Muestra provincias de TODOS los países que intersectan la pantalla actual,
   * descartando las que están fuera de vista para mantener 60fps estables.
   */
  const visibleProvinces = useMemo(() => {
    if (!showProvincesNow) return [];
    const list = allProvincesList.filter((p) => {
      const [[minX, minY], [maxX, maxY]] = p.bounds;
      return maxX >= vp.minX && minX <= vp.maxX && maxY >= vp.minY && minY <= vp.maxY;
    });
    // Límite de seguridad por cuadrante + provincia seleccionada siempre al final
    const capped = list.slice(0, 220);
    if (!selectedProvinceId) return capped;
    return [
      ...capped.filter((p) => p.id !== selectedProvinceId),
      ...capped.filter((p) => p.id === selectedProvinceId),
    ];
  }, [showProvincesNow, allProvincesList, vp, selectedProvinceId]);

  const provinceColors = useMemo(() => {
    const map: Record<string, string> = {};
    for (const provGeom of visibleProvinces) {
      const provData = provinces[provGeom.id];
      if (provData) {
        map[provGeom.id] = getProvinceColor(provData, mapMode, countries);
      }
    }
    return map;
  }, [visibleProvinces, provinces, mapMode, countries]);

  const playerCountryGeom = geometry.countriesById[playerCountryId];

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <View style={styles.container}>
          <Animated.View style={[styles.container, cameraAnimatedStyle]}>
            <Svg width={width} height={height}>
              <Defs>
                <RadialGradient id="ma2Ocean" cx="50%" cy="45%" r="72%">
                  <Stop offset="0%" stopColor="#3689c9" />
                  <Stop offset="52%" stopColor="#2269a6" />
                  <Stop offset="100%" stopColor="#124273" />
                </RadialGradient>
              </Defs>

              <Rect
                x={0}
                y={0}
                width={width}
                height={height}
                fill="url(#ma2Ocean)"
                onPress={handlePressOcean}
              />

              <G pointerEvents="none">
                {OCEAN_LABELS.map((o) => (
                  <SvgText
                    key={o.name}
                    x={width * o.nx}
                    y={height * o.ny}
                    fill="rgba(224, 242, 254, 0.42)"
                    fontSize={9 / Math.sqrt(vp.scale)}
                    fontStyle="italic"
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    {o.name}
                  </SvgText>
                ))}
              </G>

              <G>
                {/* Halo turquesa costero luminoso */}
                <Path
                  d={combinedWorldPath}
                  fill="none"
                  stroke="rgba(103, 232, 249, 0.48)"
                  strokeWidth={7.5}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />

                {/* Sombra 3D de continentes */}
                <Path
                  d={combinedWorldPath}
                  fill="rgba(6, 18, 34, 0.48)"
                  transform="translate(2.5, 3)"
                  pointerEvents="none"
                />

                {/* Borde costero blanco nítido */}
                <Path
                  d={combinedWorldPath}
                  fill="none"
                  stroke="#f8fafc"
                  strokeWidth={2.6}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />

                {/* Países */}
                {geometry.countries.map((country) => {
                  const countryData = countries[country.id];
                  const isFocused = focusedCountryId === country.id;
                  return (
                    <CountryPolygon
                      key={country.id}
                      id={country.id}
                      pathD={country.pathD}
                      fill={countryData?.color ?? '#c9b98b'}
                      isDimmed={false}
                      isFocused={isFocused}
                      cameraScale={camera.scale}
                      onPressCountry={handlePressCountry}
                    />
                  );
                })}

                {/* Provincias visibles de TODOS los países (culling por viewport) */}
                {visibleProvinces.map((prov) => (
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

                {/* Borde azul del país del jugador */}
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

                {/* Marcador dorado de capital */}
                {playerCountryGeom && (
                  <G pointerEvents="none">
                    <Circle
                      cx={playerCountryGeom.centroid[0]}
                      cy={playerCountryGeom.centroid[1]}
                      r={3.2 / Math.sqrt(vp.scale)}
                      fill="#fbbf24"
                      stroke="#14100a"
                      strokeWidth={0.9 / Math.sqrt(vp.scale)}
                    />
                  </G>
                )}

                {/* Etiquetas de países: SIEMPRE visibles, adaptadas al zoom */}
                {geometry.countries.map((country) => {
                  const [[minX, minY], [maxX, maxY]] = country.bounds;
                  if (maxX < vp.minX || minX > vp.maxX || maxY < vp.minY || minY > vp.maxY) {
                    return null;
                  }
                  const screenBoxW = (maxX - minX) * vp.scale;
                  if (screenBoxW < 24) return null;
                  const fontSize = Math.max(5.5, Math.min(12, screenBoxW * 0.11)) / vp.scale;
                  const label = country.name.toUpperCase();
                  const opacity = showProvinceLabelsNow ? 0.52 : 1;
                  return (
                    <G key={`label-${country.id}`} opacity={opacity} pointerEvents="none">
                      <SvgText
                        x={country.centroid[0]}
                        y={country.centroid[1]}
                        fill="none"
                        stroke="#120e08"
                        strokeWidth={2.2 / vp.scale}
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

                {/* Etiquetas de provincias visibles al acercar */}
                {showProvinceLabelsNow &&
                  visibleProvinces.map((prov) => {
                    const screenBoxW = (prov.bounds[1][0] - prov.bounds[0][0]) * vp.scale;
                    const isSel = selectedProvinceId === prov.id;
                    if (screenBoxW < 22 && !isSel) return null;
                    const fontSize = Math.max(7.5, Math.min(11, screenBoxW * 0.12)) / vp.scale;
                    return (
                      <G key={`plabel-${prov.id}`} pointerEvents="none">
                        <SvgText
                          x={prov.centroid[0]}
                          y={prov.centroid[1]}
                          fill="none"
                          stroke="#120e08"
                          strokeWidth={1.6 / vp.scale}
                          strokeLinejoin="round"
                          fontSize={fontSize}
                          fontWeight="800"
                          textAnchor="middle"
                        >
                          {prov.name}
                        </SvgText>
                        <SvgText
                          x={prov.centroid[0]}
                          y={prov.centroid[1]}
                          fill={isSel ? '#fef08a' : '#ffffff'}
                          fontSize={fontSize}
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
