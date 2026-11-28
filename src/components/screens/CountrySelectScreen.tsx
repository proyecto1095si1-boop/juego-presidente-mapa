import React, { useMemo, useState } from 'react';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useGameStore } from '../../store/useGameStore';

const SPLASH_BG = require('../../../assets/splash.jpg');
const FEATURED_CODES = ['ARG', 'ESP', 'MEX', 'BRA', 'USA', 'FRA', 'DEU', 'JPN'];

interface CountrySelectScreenProps {
  onConfirmCountry: (countryId: string) => void;
}

export const CountrySelectScreen: React.FC<CountrySelectScreenProps> = ({
  onConfirmCountry,
}) => {
  const countries = useGameStore((s) => s.countries);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('ARG');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = Object.values(countries).sort((a, b) => a.name.localeCompare(b.name));
    if (!q) {
      const featured = FEATURED_CODES.map((c) => countries[c]).filter(Boolean);
      const rest = all.filter((c) => !FEATURED_CODES.includes(c.id)).slice(0, 48);
      return [...featured, ...rest];
    }
    return all.filter(
      (c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
    );
  }, [countries, query]);

  const selectedCountry = countries[selectedId] ?? Object.values(countries)[0];

  return (
    <ImageBackground source={SPLASH_BG} style={styles.bg} resizeMode="cover">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>SELECCIONA TU PAÍS</Text>
              <Text style={styles.sub}>
                Elige cualquiera de las 176 naciones para comenzar tu mandato
              </Text>
            </View>
            <Pressable
              onPress={() => selectedCountry && onConfirmCountry(selectedCountry.id)}
              style={styles.startBtn}
            >
              <Text style={styles.startText}>
                Gobernar {selectedCountry?.name ?? ''} →
              </Text>
            </Pressable>
          </View>

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar país (Argentina, España, México, Brasil, Francia...)"
            placeholderTextColor="#64748b"
            style={styles.search}
          />

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.grid}>
              {filtered.map((c) => {
                const active = c.id === selectedId;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedId(c.id)}
                    style={[styles.item, active && styles.itemActive]}
                  >
                    <View style={[styles.dot, { backgroundColor: c.color }]} />
                    <Text style={styles.itemText} numberOfLines={1}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  bg: { flex: 1, width: '100%', height: '100%' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 17, 32, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '92%',
    maxWidth: 740,
    maxHeight: '90%',
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderColor: 'rgba(217, 179, 98, 0.65)',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  title: { color: '#fef3c7', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  sub: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  startBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 11,
    backgroundColor: '#16a34a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  startText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  search: {
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.3)',
    paddingHorizontal: 12,
    color: '#f8fafc',
    fontSize: 13,
  },
  scroll: { flexGrow: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  item: {
    width: '23.8%',
    minHeight: 40,
    borderRadius: 9,
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 6,
  },
  itemActive: {
    borderColor: '#fbbf24',
    backgroundColor: 'rgba(180, 83, 9, 0.5)',
  },
  dot: { width: 9, height: 9, borderRadius: 5 },
  itemText: { color: '#f8fafc', fontSize: 11, fontWeight: '700', flex: 1 },
});
