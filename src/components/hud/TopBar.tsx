import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGameStore } from '../../store/useGameStore';
import { formatCalendarDate } from '../../engine/clock';
import { formatDollars } from '../../utils/formatCurrency';
import type { GameSpeed } from '../../types/game';

const SPEEDS: { value: GameSpeed; label: string }[] = [
  { value: 0, label: '⏸' },
  { value: 1, label: '1x' },
  { value: 2, label: '2x' },
  { value: 5, label: '5x' },
];

export const TopBar: React.FC = () => {
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const countries = useGameStore((s) => s.countries);
  const provinces = useGameStore((s) => s.provinces);
  const date = useGameStore((s) => s.date);
  const speed = useGameStore((s) => s.speed);
  const diamonds = useGameStore((s) => s.diamonds);
  const approval = useGameStore((s) => s.approval);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const setCountryPickerOpen = useGameStore((s) => s.setCountryPickerOpen);

  const player = countries[playerCountryId];

  const totalPop = useMemo(() => {
    return Object.values(provinces)
      .filter((p) => p.countryId === playerCountryId)
      .reduce((acc, p) => acc + p.population, 0);
  }, [provinces, playerCountryId]);

  if (!player) return null;

  return (
    <View style={styles.row} pointerEvents="box-none">
      {/* Barra presidencial estilo Modern Age 2 (Dólares + Diamantes) */}
      <View style={styles.bar} pointerEvents="auto">
        <Pressable onPress={() => setCountryPickerOpen(true)} style={styles.countryBadge}>
          <View style={[styles.colorDot, { backgroundColor: player.color }]} />
          <Text style={styles.countryName}>{player.name.toUpperCase()} ▾</Text>
        </Pressable>

        <View style={styles.metric}>
          <Ionicons name="cash-outline" size={16} color="#4ade80" />
          <Text style={styles.metricValue}>{formatDollars(player.treasury)}</Text>
        </View>

        <View style={styles.metric}>
          <Ionicons name="diamond-outline" size={15} color="#38bdf8" />
          <Text style={styles.diamondValue}>{Math.floor(diamonds)}</Text>
        </View>

        <View style={styles.metric}>
          <Ionicons name="thumbs-up-outline" size={15} color="#fbbf24" />
          <Text style={styles.metricValue}>{Math.round(approval)}%</Text>
        </View>

        <View style={styles.metric}>
          <Ionicons name="people-outline" size={16} color="#94a3b8" />
          <Text style={styles.metricValue}>{(totalPop / 1000).toFixed(1)}M</Text>
        </View>

        <View style={styles.metric}>
          <Ionicons name="star-outline" size={16} color="#c084fc" />
          <Text style={styles.metricValue}>{player.politicalPower}</Text>
        </View>
      </View>

      {/* Reloj de juego real (Fase 6: 0/1x/2x/5x) */}
      <View style={styles.bar} pointerEvents="auto">
        <Ionicons name="calendar-outline" size={15} color="#fbbf24" />
        <Text style={styles.dayText}>{formatCalendarDate(date)}</Text>
        <View style={styles.speedGroup}>
          {SPEEDS.map((item) => {
            const active = speed === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => setSpeed(item.value)}
                style={[styles.speedBtn, active && styles.speedBtnActive]}
              >
                <Text style={[styles.speedText, active && styles.speedTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 22, 34, 0.92)',
    borderColor: 'rgba(217, 179, 98, 0.45)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 11,
  },
  countryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 8,
    borderRightWidth: 1,
    borderRightColor: 'rgba(217, 179, 98, 0.3)',
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  countryName: {
    color: '#fef3c7',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricValue: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
  },
  diamondValue: {
    color: '#7dd3fc',
    fontSize: 13,
    fontWeight: '800',
  },
  dayText: {
    color: '#fef3c7',
    fontSize: 12,
    fontWeight: '800',
    minWidth: 74,
  },
  speedGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  speedBtn: {
    minWidth: 36,
    minHeight: 32,
    paddingHorizontal: 8,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
  },
  speedBtnActive: {
    backgroundColor: '#d97706',
  },
  speedText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
  },
  speedTextActive: {
    color: '#ffffff',
  },
});
