import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useGameStore } from '../../store/useGameStore';

const PANEL_WIDTH = 264;

export const SidePanel: React.FC = () => {
  const selectedProvinceId = useGameStore((s) => s.selectedProvinceId);
  const focusedCountryId = useGameStore((s) => s.focusedCountryId);
  const provinces = useGameStore((s) => s.provinces);
  const countries = useGameStore((s) => s.countries);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const lastFeedback = useGameStore((s) => s.lastFeedback);
  const selectProvince = useGameStore((s) => s.selectProvince);
  const buildFactory = useGameStore((s) => s.buildFactory);
  const instantBuildFactory = useGameStore((s) => s.instantBuildFactory);
  const investInOrder = useGameStore((s) => s.investInOrder);
  const recruitTroops = useGameStore((s) => s.recruitTroops);
  const attackProvince = useGameStore((s) => s.attackProvince);
  const clearFeedback = useGameStore((s) => s.clearFeedback);

  const province = selectedProvinceId ? provinces[selectedProvinceId] : null;
  const country = province
    ? countries[province.countryId]
    : focusedCountryId
    ? countries[focusedCountryId]
    : null;

  const isVisible = Boolean(province || country);
  const translateX = useSharedValue(PANEL_WIDTH + 32);

  useEffect(() => {
    translateX.value = withTiming(isVisible ? 0 : PANEL_WIDTH + 32, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
  }, [isVisible, translateX]);

  useEffect(() => {
    if (!lastFeedback) return;
    const timer = setTimeout(() => clearFeedback(), 2800);
    return () => clearTimeout(timer);
  }, [lastFeedback, clearFeedback]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const isPlayerOwned = province?.countryId === playerCountryId;

  return (
    <Animated.View
      style={[styles.panel, animatedStyle]}
      pointerEvents={isVisible ? 'auto' : 'none'}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>
            {province ? province.name : country?.name ?? ''}
          </Text>
          <Text style={styles.subtitle}>
            {province ? `País: ${country?.name ?? '—'}` : 'Toca una provincia para gestionar'}
          </Text>
        </View>
        {province && (
          <Pressable
            onPress={() => selectProvince(null)}
            style={styles.closeBtn}
            accessibilityLabel="Cerrar panel"
          >
            <Ionicons name="close" size={18} color="#e2e8f0" />
          </Pressable>
        )}
      </View>

      {province && (
        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.grid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Población</Text>
              <Text style={styles.statValue}>{(province.population / 1000).toFixed(1)}M</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Economía</Text>
              <Text style={styles.statValue}>{province.economy}%</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Estabilidad</Text>
              <Text style={styles.statValue}>{province.stability}%</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Infraestruc.</Text>
              <Text style={styles.statValue}>Nv. {province.infrastructure}</Text>
            </View>
          </View>

          <View style={styles.resourceRow}>
            <Text style={styles.statLabel}>Recursos:</Text>
            <Text style={styles.resourceText}>{province.resources.join(', ').toUpperCase()}</Text>
          </View>

          <View style={styles.resourceRow}>
            <Text style={styles.statLabel}>Tropas:</Text>
            <Text style={styles.resourceText}>{province.manpower}k</Text>
          </View>

          <View style={styles.actions}>
            {isPlayerOwned ? (
              <>
                <Pressable
                  onPress={() => buildFactory(province.id)}
                  style={styles.actionBtn}
                >
                  <Ionicons name="construct-outline" size={16} color="#fbbf24" />
                  <Text style={styles.actionText}>Construir Fábrica ($200)</Text>
                </Pressable>

                <Pressable
                  onPress={() => instantBuildFactory(province.id)}
                  style={styles.diamondActionBtn}
                >
                  <Ionicons name="diamond-outline" size={16} color="#7dd3fc" />
                  <Text style={styles.actionText}>Fábrica al instante (10 💎)</Text>
                </Pressable>

                <Pressable
                  onPress={() => investInOrder(province.id)}
                  style={styles.actionBtn}
                >
                  <Ionicons name="shield-outline" size={16} color="#4ade80" />
                  <Text style={styles.actionText}>Invertir en Orden ($120)</Text>
                </Pressable>

                <Pressable
                  onPress={() => recruitTroops(province.id)}
                  style={styles.actionBtn}
                >
                  <Ionicons name="people-circle-outline" size={16} color="#f87171" />
                  <Text style={styles.actionText}>Reclutar ($150)</Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={() => attackProvince(province.id)}
                style={styles.warActionBtn}
              >
                <Ionicons name="flame-outline" size={16} color="#fecaca" />
                <Text style={styles.actionText}>⚔️ Invadir Provincia</Text>
              </Pressable>
            )}
          </View>

          {lastFeedback && (
            <View
              style={[
                styles.feedback,
                lastFeedback.type === 'error' ? styles.feedbackError : styles.feedbackOk,
              ]}
            >
              <Text style={styles.feedbackText}>{lastFeedback.message}</Text>
            </View>
          )}
        </ScrollView>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  panel: {
    width: PANEL_WIDTH,
    maxHeight: '76%',
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderColor: 'rgba(148, 163, 184, 0.30)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  headerText: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    flexGrow: 0,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  statBox: {
    width: '48%',
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderRadius: 8,
    padding: 8,
  },
  statLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  statValue: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  resourceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  resourceText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '700',
  },
  actions: {
    marginTop: 8,
    gap: 6,
  },
  actionBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  diamondActionBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(2, 132, 199, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.55)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  warActionBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(185, 28, 28, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.55)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  actionDisabled: {
    opacity: 0.45,
  },
  actionText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
  },
  feedback: {
    marginTop: 8,
    borderRadius: 8,
    padding: 8,
  },
  feedbackOk: {
    backgroundColor: 'rgba(22, 163, 74, 0.25)',
  },
  feedbackError: {
    backgroundColor: 'rgba(220, 38, 38, 0.28)',
  },
  feedbackText: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '600',
  },
});
