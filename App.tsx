import React, { useEffect, useState, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { WorldMap2D } from './src/components/WorldMap2D';
import { GameHud } from './src/components/GameHud';
import { ProcessedEntity, RawCountry, RawProvince } from './src/geo/projection';

// Offline Geo Data
import countriesJson from './assets/data/world_countries.json';
import provincesJson from './assets/data/world_provinces.json';

export default function App() {
  const { width, height } = useWindowDimensions();
  const isPortrait = height > width;

  const [isLoading, setIsLoading] = useState(true);
  const [countries, setCountries] = useState<RawCountry[]>([]);
  const [provinces, setProvinces] = useState<RawProvince[]>([]);

  // Selection
  const [selectedProvince, setSelectedProvince] = useState<ProcessedEntity | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<ProcessedEntity | null>(null);

  // Map Toggles
  const [showProvinces, setShowProvinces] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1.15);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  // Factions & Territory Control
  const [activeFaction, setActiveFaction] = useState<'player' | 'enemy' | 'ally' | 'neutral'>(
    'player'
  );
  const [provinceFactions, setProvinceFactions] = useState<
    Record<string, 'player' | 'enemy' | 'ally' | 'neutral'>
  >({});

  // 1. Lock Screen Orientation to Landscape on Mobile
  useEffect(() => {
    async function lockLandscape() {
      try {
        if (ScreenOrientation && ScreenOrientation.lockAsync) {
          await ScreenOrientation.lockAsync(
            ScreenOrientation.OrientationLock.LANDSCAPE
          );
        }
      } catch (err) {
        console.warn('ScreenOrientation error or not supported on web:', err);
      }
    }
    lockLandscape();
  }, []);

  // 2. Load Offline Geo Data
  useEffect(() => {
    try {
      const rawCountries = countriesJson as RawCountry[];
      const rawProvinces = provincesJson as RawProvince[];

      setCountries(rawCountries);
      setProvinces(rawProvinces);

      // Pre-seed starter faction provinces for immersion (e.g. initial player domain)
      const initialFactions: Record<string, 'player' | 'enemy' | 'ally' | 'neutral'> = {};
      rawProvinces.slice(0, 150).forEach((p, idx) => {
        if (idx % 8 === 0) initialFactions[p.i] = 'player';
        else if (idx % 11 === 0) initialFactions[p.i] = 'enemy';
        else if (idx % 19 === 0) initialFactions[p.i] = 'ally';
      });
      setProvinceFactions(initialFactions);

      setIsLoading(false);
    } catch (e) {
      console.error('Error loading geo assets:', e);
      setIsLoading(false);
    }
  }, []);

  // 3. Game Statistics (territory dominance)
  const stats = useMemo(() => {
    let playerProvs = 0;
    const countryControlledProvs: Record<string, number> = {};

    Object.entries(provinceFactions).forEach(([provId, faction]) => {
      if (faction === 'player') {
        playerProvs++;
      }
    });

    return {
      playerProvinces: playerProvs,
      playerCountries: Math.floor(playerProvs / 18),
      totalProvinces: provinces.length,
    };
  }, [provinceFactions, provinces.length]);

  const handleSelectProvince = (prov: ProcessedEntity | null, country: ProcessedEntity | null) => {
    setSelectedProvince(prov);
    setSelectedCountry(country);
  };

  const handleConquer = (provId: string, faction: 'player' | 'enemy' | 'ally' | 'neutral') => {
    setProvinceFactions((prev) => ({
      ...prev,
      [provId]: faction,
    }));
  };

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(18.0, Number((prev * 1.35).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(0.9, Number((prev * 0.75).toFixed(2))));
  };

  const handleResetCamera = () => {
    setCameraTrigger((prev) => prev + 1);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar hidden />
        <ActivityIndicator size="large" color="#38bdf8" />
        <Text style={styles.loadingText}>Cargando Atlas Mundial 2D...</Text>
        <Text style={styles.loadingSub}>
          Procesando más de 4,500 provincias y naciones
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.appContainer}>
      <StatusBar hidden />

      {/* Main 2D Interactive Canvas Map */}
      <WorldMap2D
        countriesData={countries}
        provincesData={provinces}
        selectedProvince={selectedProvince}
        selectedCountry={selectedCountry}
        onSelectProvince={handleSelectProvince}
        showProvinces={showProvinces}
        showLabels={showLabels}
        provinceFactions={provinceFactions}
        zoomLevel={zoomLevel}
        onZoomChange={setZoomLevel}
        cameraTrigger={cameraTrigger}
      />

      {/* Game HUD Overlay */}
      <GameHud
        selectedProvince={selectedProvince}
        selectedCountry={selectedCountry}
        onCloseInspector={() => {
          setSelectedProvince(null);
          setSelectedCountry(null);
        }}
        showProvinces={showProvinces}
        onToggleProvinces={() => setShowProvinces(!showProvinces)}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels(!showLabels)}
        onResetCamera={handleResetCamera}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        zoomLevel={zoomLevel}
        activeFaction={activeFaction}
        onSelectFaction={setActiveFaction}
        onConquer={handleConquer}
        stats={stats}
      />

      {/* Mobile Portrait Orientation Prompt */}
      {isPortrait && Platform.OS !== 'web' && (
        <View style={styles.rotatePrompt}>
          <Text style={{ fontSize: 32, marginBottom: 8 }}>📱↻</Text>
          <Text style={styles.rotateTitle}>GIRA TU DISPOSITIVO</Text>
          <Text style={styles.rotateDesc}>
            Para la mejor experiencia de juego, juega en orientación horizontal.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: '#071422',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#071422',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    color: '#38bdf8',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 14,
  },
  loadingSub: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  rotatePrompt: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(7, 20, 34, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 9999,
  },
  rotateTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  rotateDesc: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 240,
  },
});
