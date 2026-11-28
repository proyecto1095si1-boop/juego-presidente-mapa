import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
              </G>
            </Svg>
          </Animated.View>

          {/* CAPA SCREEN-SPACE 1:1 (FUERA DEL SCALE): letras 100% nítidas en cualquier nivel de zoom */}
          <View style={styles.labelsOverlay} pointerEvents="none">
            {geometry.countries.map((country) => {
              const [[minX, minY], [maxX, maxY]] = country.bounds;
              if (maxX < vp.minX || minX > vp.maxX || maxY < vp.minY || minY > vp.maxY) {
                return null;
              }
              const screenBoxW = (maxX - minX) * vp.scale;
              if (screenBoxW < 34) return null;
              const sx = width / 2 + (country.centroid[0] - width / 2) * vp.scale + vp.tx;
              const sy = height / 2 + (country.centroid[1] - height / 2) * vp.scale + vp.ty;
              if (sx < 10 || sx > width - 10 || sy < 10 || sy > height - 10) return null;
              const fontSize = Math.round(Math.max(10, Math.min(15, screenBoxW * 0.11)));
              return (
                <Text
                  key={`clbl-${country.id}`}
                  style={[
                    styles.countryLabel,
                    {
                      left: sx - 70,
                      top: sy - 9,
                      fontSize,
                      opacity: showProvinceLabelsNow ? 0.45 : 1,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {country.name.toUpperCase()}
                </Text>
              );
            })}

            {showProvinceLabelsNow &&
              visibleProvinces.map((prov) => {
                const screenBoxW = (prov.bounds[1][0] - prov.bounds[0][0]) * vp.scale;
                const isSel = selectedProvinceId === prov.id;
                if (screenBoxW < 28 && !isSel) return null;
                const sx = width / 2 + (prov.centroid[0] - width / 2) * vp.scale + vp.tx;
                const sy = height / 2 + (prov.centroid[1] - height / 2) * vp.scale + vp.ty;
                if (sx < 10 || sx > width - 10 || sy < 10 || sy > height - 10) return null;
                return (
                  <Text
                    key={`plbl-${prov.id}`}
                    style={[
                      styles.provLabel,
                      {
                        left: sx - 60,
                        top: sy - 8,
                        color: isSel ? '#fef08a' : '#ffffff',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {prov.name}
                  </Text>
                );
              })}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#124273',
  },
  labelsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  countryLabel: {
    position: 'absolute',
    width: 140,
    textAlign: 'center',
    color: '#ffffff',
    fontWeight: '900',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(10, 8, 4, 0.95)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  provLabel: {
    position: 'absolute',
    width: 120,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '800',
    textShadowColor: 'rgba(10, 8, 4, 0.95)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2.5,
  },
});
