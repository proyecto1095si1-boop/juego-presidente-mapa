import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGameStore } from '../../store/useGameStore';
import type { MapMode } from '../../types/game';
import { MAP_MODE_LEGENDS } from '../../utils/mapModes';

const MODES: { id: MapMode; label: string }[] = [
  { id: 'political', label: 'Político' },
  { id: 'economic', label: 'Económico' },
  { id: 'stability', label: 'Estabilidad' },
];

export const MapModeSelector: React.FC = () => {
  const mapMode = useGameStore((s) => s.mapMode);
  const setMapMode = useGameStore((s) => s.setMapMode);
  const legend = MAP_MODE_LEGENDS[mapMode];

  return (
    <View style={styles.wrapper} pointerEvents="auto">
      {/* Leyenda visual compacta */}
      <View style={styles.legend}>
        <Text style={styles.legendTitle}>{legend.title}</Text>
        <View style={styles.legendStops}>
          {legend.stops.map((stop) => (
            <View key={stop.label} style={styles.stopItem}>
              <View style={[styles.swatch, { backgroundColor: stop.color }]} />
              <Text style={styles.stopLabel}>{stop.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Selector de 3 pills */}
      <View style={styles.pills}>
        {MODES.map((m) => {
          const active = mapMode === m.id;
          return (
            <Pressable
              key={m.id}
              onPress={() => setMapMode(m.id)}
              style={[styles.pill, active && styles.pillActive]}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  legend: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderColor: 'rgba(148, 163, 184, 0.25)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  legendTitle: {
    color: '#cbd5e1',
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
  },
  legendStops: {
    flexDirection: 'row',
    gap: 10,
  },
  stopItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  stopLabel: {
    color: '#f8fafc',
    fontSize: 10,
    fontWeight: '600',
  },
  pills: {
    flexDirection: 'row',
    gap: 6,
  },
  pill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.30)',
  },
  pillActive: {
    backgroundColor: '#2563eb',
    borderColor: '#60a5fa',
  },
  pillText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
  },
  pillTextActive: {
    color: '#ffffff',
  },
});
