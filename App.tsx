import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  NativeModules,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { buildRealWorldGeometry } from './src/data/worldMapAdapter';
import countriesLod0Json from './assets/map/countries_lod0.json';
import { TimestampGameClock, type ClockSpeed } from './src/game/clock';
import { useMapCamera } from './src/hooks/useMapCamera';
import { useGameStore } from './src/store/useGameStore';
import { MapCanvas } from './src/components/map/MapCanvas';
import type { MapLibreWorldMapRef } from './src/map/MapLibreWorldMap';
import { GameHUD } from './src/components/hud/GameHUD';

// Carga segura: usa MapLibre Native en APK/Development Build y cae a MapCanvas en Expo Go o Web sin crashear
type MapLibreComponentType = React.ForwardRefExoticComponent<
  { initialCountryId: string } & React.RefAttributes<MapLibreWorldMapRef>
>;

let MapLibreWorldMapComponent: MapLibreComponentType | null = null;
if (
  Platform.OS !== 'web' &&
  Boolean(NativeModules?.MLRNModule || NativeModules?.MapLibreModule)
) {
  try {
    const mod = require('./src/map/MapLibreWorldMap') as {
      MapLibreWorldMap: MapLibreComponentType;
    };
    MapLibreWorldMapComponent = mod.MapLibreWorldMap;
  } catch {
    MapLibreWorldMapComponent = null;
  }
}
import { SplashScreen } from './src/components/screens/SplashScreen';
import { LoginScreen } from './src/components/screens/LoginScreen';
import { CountrySelectScreen } from './src/components/screens/CountrySelectScreen';
import {
  loadAuthSession,
  loadGameSnapshotAsync,
  saveAuthSession,
  saveGameSnapshotAsync,
  type AuthMethod,
} from './src/utils/saveSystem';

type AppStep = 'splash' | 'login' | 'country_select' | 'game';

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
          <Text style={styles.errorMsg}>
            {String(this.state.error.message || this.state.error)}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

/**
 * Regla de tiempo de juego:
 * 1x = 30 segundos reales por 1 día de juego (30,000 ms).
 * 2x = 15 segundos reales por día.
 * 5x = 6 segundos reales por día (acelerado con diamantes).
 */
const SPEED_INTERVAL_MS: Record<1 | 2 | 5, number> = {
  1: 30000,
  2: 15000,
  5: 6000,
};

interface MainGameScreenProps {
  initialCountryId: string;
}

function MainGameScreen({ initialCountryId }: MainGameScreenProps) {
  const { width, height } = useWindowDimensions();
  const safeW = width > 0 ? width : 844;
  const safeH = height > 0 ? height : 390;

  const speed = useGameStore((s) => s.speed);
  const day = useGameStore((s) => s.day);
  const tickDay = useGameStore((s) => s.tickDay);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const countries = useGameStore((s) => s.countries);
  const resetToGlobalStore = useGameStore((s) => s.resetToGlobal);
  const selectProvince = useGameStore((s) => s.selectProvince);

  const geometry = useMemo(
    () => buildRealWorldGeometry(safeW, safeH),
    [safeW, safeH]
  );

  const camera = useMapCamera(safeW, safeH);
  const hasCenteredInitialRef = useRef(false);
  const clockRef = useRef<TimestampGameClock | null>(null);

  // centerOnRegion(initialCountryId): usa el polígono principal (primaryBbox) para países dispersos (USA, FRA, IDN)
  useEffect(() => {
    if (hasCenteredInitialRef.current) return;
    const raw = countriesLod0Json as unknown as {
      mapWidth: number;
      mapHeight: number;
      countries: Array<{ id: string; primaryBbox: [number, number, number, number] }>;
    };
    const precomputed = raw.countries.find((c) => c.id === initialCountryId);
    if (precomputed) {
      hasCenteredInitialRef.current = true;
      const sx = safeW / raw.mapWidth;
      const sy = safeH / raw.mapHeight;
      const [minX, minY, maxX, maxY] = precomputed.primaryBbox;
      camera.focusOn(
        [
          [minX * sx, minY * sy],
          [maxX * sx, maxY * sy],
        ],
        64
      );
      return;
    }
    const countryGeom = geometry.countriesById[initialCountryId];
    if (countryGeom) {
      hasCenteredInitialRef.current = true;
      camera.focusOn(countryGeom.bounds, 64);
    }
  }, [geometry.countriesById, initialCountryId, camera, safeW, safeH]);

  // Reloj de juego independiente del renderizado basado en timestamps reales (30s = 1 día) + AppState
  useEffect(() => {
    const clock = new TimestampGameClock((days) => {
      for (let i = 0; i < days; i++) {
        tickDay();
      }
    });
    const mappedSpeed: ClockSpeed = speed === 5 ? 4 : speed;
    clock.start(mappedSpeed);
    clockRef.current = clock;
    return () => {
      clock.stop();
      clockRef.current = null;
    };
  }, [tickDay]);

  useEffect(() => {
    if (!clockRef.current) return;
    const mappedSpeed: ClockSpeed = speed === 5 ? 4 : speed;
    clockRef.current.setSpeed(mappedSpeed);
  }, [speed]);

  // Autoguardado local en AsyncStorage cada vez que avanza el día
  useEffect(() => {
    if (day <= 1) return;
    const s = useGameStore.getState();
    const player = s.countries[s.playerCountryId];
    if (!player) return;
    saveGameSnapshotAsync({
      schemaVersion: s.schemaVersion,
      savedAt: new Date().toISOString(),
      stateHash: s.stateHash,
      playerCountryId: s.playerCountryId,
      day: s.day,
      date: s.date,
      diamonds: s.diamonds,
      approval: s.approval,
      treasury: player.treasury,
      politicalPower: player.politicalPower,
      taxRate: s.economy.taxRate,
      interestRate: s.economy.interestRate,
      debt: s.economy.debt,
      completedTechIds: s.research.completedIds,
      enactedLawIds: s.laws.enactedIds,
      completedSpaceIds: s.space.completedMissionIds,
    }).catch(() => {});
  }, [day]);

  const mapLibreRef = useRef<MapLibreWorldMapRef>(null);
  const useNativeMapLibre = Boolean(MapLibreWorldMapComponent);

  const handleGlobalView = useCallback(() => {
    resetToGlobalStore();
    if (useNativeMapLibre) {
      mapLibreRef.current?.resetToGlobal();
    } else {
      camera.resetToGlobal();
    }
  }, [resetToGlobalStore, useNativeMapLibre, camera]);

  const handleCenterCapital = useCallback(() => {
    const player = countries[playerCountryId];
    if (!player) return;
    if (useNativeMapLibre) {
      if (player.capitalProvinceId) {
        selectProvince(player.capitalProvinceId);
        mapLibreRef.current?.centerOnProvince(player.capitalProvinceId);
      } else {
        mapLibreRef.current?.centerOnCountry(playerCountryId);
      }
      return;
    }
    const capitalGeom = geometry.provincesById[player.capitalProvinceId];
    if (capitalGeom) {
      selectProvince(capitalGeom.id);
      camera.centerOnCapital(capitalGeom.bounds);
      return;
    }
    const countryGeom = geometry.countriesById[playerCountryId];
    if (countryGeom) {
      camera.focusOn(countryGeom.bounds, 64);
    }
  }, [
    countries,
    playerCountryId,
    useNativeMapLibre,
    geometry.provincesById,
    geometry.countriesById,
    selectProvince,
    camera,
  ]);

  const ActiveMapLibre = MapLibreWorldMapComponent;

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {ActiveMapLibre ? (
        <ActiveMapLibre ref={mapLibreRef} initialCountryId={initialCountryId} />
      ) : (
        <MapCanvas
          width={safeW}
          height={safeH}
          geometry={geometry}
          camera={camera}
        />
      )}
      <GameHUD
        onGlobalView={handleGlobalView}
        onCenterCapital={handleCenterCapital}
      />
    </View>
  );
}

function AppFlow() {
  const [step, setStep] = useState<AppStep>('splash');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('guest');
  const [chosenCountryId, setChosenCountryId] = useState<string>('ARG');
  const selectPlayerCountry = useGameStore((s) => s.selectPlayerCountry);

  // Flujo de arranque: Splash -> carga sesión y progreso guardado -> Login o País o Juego
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const [session, saved] = await Promise.all([
        loadAuthSession(),
        loadGameSnapshotAsync(),
        new Promise((r) => setTimeout(r, 1100)),
      ]);
      if (!active) return;

      if (saved) {
        selectPlayerCountry(saved.playerCountryId);
        useGameStore.setState((s) => {
          const target = s.countries[saved.playerCountryId];
          return {
            day: saved.day,
            date: saved.date,
            diamonds: saved.diamonds,
            approval: saved.approval,
            stateHash: saved.stateHash,
            countries: target
              ? {
                  ...s.countries,
                  [saved.playerCountryId]: {
                    ...target,
                    isPlayer: true,
                    treasury: saved.treasury,
                    politicalPower: saved.politicalPower,
                  },
                }
              : s.countries,
            economy: {
              ...s.economy,
              taxRate: saved.taxRate,
              interestRate: saved.interestRate,
              debt: saved.debt,
            },
            research: { ...s.research, completedIds: saved.completedTechIds },
            laws: { enactedIds: saved.enactedLawIds },
            space: {
              completedMissionIds: saved.completedSpaceIds,
              victoryAchieved: saved.completedSpaceIds.includes('space_mars_colony'),
            },
          };
        });
      }

      if (!session) {
        setStep('login');
      } else if (!session.countryId) {
        setAuthMethod(session.method);
        setStep('country_select');
      } else {
        setAuthMethod(session.method);
        setChosenCountryId(session.countryId);
        selectPlayerCountry(session.countryId);
        setStep('game');
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [selectPlayerCountry]);

  const handleSelectAuth = useCallback(async (method: AuthMethod) => {
    setAuthMethod(method);
    await saveAuthSession({
      method,
      playerName: method === 'google' ? 'Presidente (Google Play)' : 'Invitado',
      countryId: null,
    });
    setStep('country_select');
  }, []);

  const handleConfirmCountry = useCallback(
    async (countryId: string) => {
      setChosenCountryId(countryId);
      selectPlayerCountry(countryId);
      await saveAuthSession({
        method: authMethod,
        playerName: authMethod === 'google' ? 'Presidente (Google Play)' : 'Invitado',
        countryId,
      });
      setStep('game');
    },
    [authMethod, selectPlayerCountry]
  );

  if (step === 'splash') return <SplashScreen />;
  if (step === 'login') return <LoginScreen onSelectAuth={handleSelectAuth} />;
  if (step === 'country_select') {
    return <CountrySelectScreen onConfirmCountry={handleConfirmCountry} />;
  }
  return <MainGameScreen initialCountryId={chosenCountryId} />;
}

export default function App() {
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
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
          <AppFlow />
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
    backgroundColor: '#071422',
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
