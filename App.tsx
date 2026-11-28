import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { buildRealWorldGeometry } from './src/data/worldMapAdapter';
import { useMapCamera } from './src/hooks/useMapCamera';
import { useGameStore } from './src/store/useGameStore';
import { MapCanvas } from './src/components/map/MapCanvas';
import { GameHUD } from './src/components/hud/GameHUD';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>Error en tiempo de ejecución:</Text>
          <Text style={styles.errorMsg}>{String(this.state.error.message || this.state.error)}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const SPEED_INTERVAL_MS: Record<1 | 2 | 5, number> = {
  1: 1600,
  2: 800,
  5: 300,
};

function MainGameScreen() {
  const { width, height } = useWindowDimensions();
  const safeW = width > 0 ? width : 844;
  const safeH = height > 0 ? height : 390;
  const speed = useGameStore((s) => s.speed);
  const tickDay = useGameStore((s) => s.tickDay);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const countries = useGameStore((s) => s.countries);
  const resetToGlobalStore = useGameStore((s) => s.resetToGlobal);
  const selectProvince = useGameStore((s) => s.selectProvince);

  // Calcula paths SVG y bounds de los 176 países y 4,594 provincias UNA vez
  const geometry = useMemo(
    () => buildRealWorldGeometry(safeW, safeH),
    [safeW, safeH]
  );

  const camera = useMapCamera(safeW, safeH);

  // Reloj de juego simulado gobernado por el store
  useEffect(() => {
    if (speed === 0) return;
    const interval = setInterval(() => {
      tickDay();
    }, SPEED_INTERVAL_MS[speed]);
    return () => clearInterval(interval);
  }, [speed, tickDay]);

  const handleGlobalView = useCallback(() => {
    resetToGlobalStore();
    camera.resetToGlobal(geometry.worldBounds);
  }, [resetToGlobalStore, camera, geometry.worldBounds]);

  const handleCenterCapital = useCallback(() => {
    const player = countries[playerCountryId];
    if (!player) return;
    const capitalGeom = geometry.provincesById[player.capitalProvinceId];
    if (!capitalGeom) return;
    selectProvince(capitalGeom.id);
    camera.centerOnCapital(capitalGeom.bounds);
  }, [countries, playerCountryId, geometry.provincesById, selectProvince, camera]);

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <MapCanvas
        width={safeW}
        height={safeH}
        geometry={geometry}
        camera={camera}
      />
      <GameHUD
        onGlobalView={handleGlobalView}
        onCenterCapital={handleCenterCapital}
      />
    </View>
  );
}

export default function App() {
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {
      // En navegador web puede no estar soportado; ignoramos de forma segura
    });
  }, []);

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider
          initialMetrics={
            initialWindowMetrics ?? {
              frame: { x: 0, y: 0, width: 844, height: 390 },
              insets: { top: 0, left: 0, right: 0, bottom: 0 },
            }
          }
        >
          <MainGameScreen />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#0c2844',
  },
  errorBox: {
    flex: 1,
    backgroundColor: '#1e1b2e',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorTitle: {
    color: '#f87171',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  errorMsg: {
    color: '#f8fafc',
    fontSize: 13,
    textAlign: 'center',
  },
});
