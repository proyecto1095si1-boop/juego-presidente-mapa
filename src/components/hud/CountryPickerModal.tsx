import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGameStore } from '../../store/useGameStore';

/**
 * Selector de cualquier país del mundo (176 países reales, §23 del ROADMAP_v7).
 */
export const CountryPickerModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isCountryPickerOpen);
  const setOpen = useGameStore((s) => s.setCountryPickerOpen);
  const countries = useGameStore((s) => s.countries);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const selectPlayerCountry = useGameStore((s) => s.selectPlayerCountry);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Object.values(countries).sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return list.slice(0, 60);
    return list.filter((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
  }, [countries, query]);

  if (!isOpen) return null;

  return (
    <View style={styles.backdrop} pointerEvents="auto">
      <View style={styles.card}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>ELIGE TU NACIÓN (176 PAÍSES)</Text>
            <Text style={styles.sub}>Gobierna cualquier país del mundo con el mismo motor completo</Text>
          </View>
          <Pressable onPress={() => setOpen(false)} style={styles.closeBtn}>
            <Ionicons name="close" size={18} color="#fef3c7" />
          </Pressable>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar país (ej. Argentina, España, México, Brasil...)"
          placeholderTextColor="#64748b"
          style={styles.search}
        />

        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          <View style={styles.grid}>
            {filtered.map((c) => {
              const active = c.id === playerCountryId;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    selectPlayerCountry(c.id);
                    setOpen(false);
                  }}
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
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(6, 12, 24, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '86%',
    maxWidth: 640,
    maxHeight: '86%',
    backgroundColor: '#131926',
    borderColor: 'rgba(217, 179, 98, 0.65)',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#fef3c7', fontSize: 15, fontWeight: '800' },
  sub: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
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
  list: { flexGrow: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  item: {
    width: '31.5%',
    minHeight: 38,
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
    backgroundColor: 'rgba(180, 83, 9, 0.45)',
  },
  dot: { width: 9, height: 9, borderRadius: 5 },
  itemText: { color: '#f8fafc', fontSize: 11, fontWeight: '700', flex: 1 },
});
