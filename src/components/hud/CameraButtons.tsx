import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGameStore } from '../../store/useGameStore';

const ICON_ECONOMY = require('../../../assets/icons/icon_economy.jpg');
const ICON_RESEARCH = require('../../../assets/icons/icon_research.jpg');
const ICON_MILITARY = require('../../../assets/icons/icon_military.jpg');
const ICON_DIPLOMACY = require('../../../assets/icons/icon_diplomacy.jpg');

interface CameraButtonsProps {
  onGlobalView: () => void;
  onCenterCapital: () => void;
}

export const CameraButtons: React.FC<CameraButtonsProps> = ({
  onGlobalView,
  onCenterCapital,
}) => {
  const setTreasuryOpen = useGameStore((s) => s.setTreasuryOpen);
  const setCabinetTab = useGameStore((s) => s.setCabinetTab);

  return (
    <View style={styles.container} pointerEvents="auto">
      {/* Menú principal con iconos ilustrados estilo Modern Age 2 */}
      <Pressable onPress={() => setTreasuryOpen(true)} style={styles.iconBtn}>
        <Image source={ICON_ECONOMY} style={styles.iconImg} />
        <Text style={styles.iconLabel}>Economía</Text>
      </Pressable>

      <Pressable onPress={() => setCabinetTab('research')} style={styles.iconBtn}>
        <Image source={ICON_RESEARCH} style={styles.iconImg} />
        <Text style={styles.iconLabel}>Ciencia</Text>
      </Pressable>

      <Pressable onPress={() => setCabinetTab('military')} style={styles.iconBtn}>
        <Image source={ICON_MILITARY} style={styles.iconImg} />
        <Text style={styles.iconLabel}>Ejército</Text>
      </Pressable>

      <Pressable onPress={() => setCabinetTab('diplomacy')} style={styles.iconBtn}>
        <Image source={ICON_DIPLOMACY} style={styles.iconImg} />
        <Text style={styles.iconLabel}>Diplom.</Text>
      </Pressable>

      {/* Controles rápidos de cámara */}
      <Pressable onPress={onGlobalView} style={styles.camBtn}>
        <Ionicons name="earth-outline" size={18} color="#38bdf8" />
        <Text style={styles.camLabel}>Global</Text>
      </Pressable>

      <Pressable onPress={onCenterCapital} style={styles.camBtn}>
        <Ionicons name="flag-outline" size={18} color="#fbbf24" />
        <Text style={styles.camLabel}>Capital</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 21, 34, 0.90)',
    borderColor: 'rgba(217, 179, 98, 0.55)',
    borderWidth: 1,
    borderRadius: 11,
    padding: 4,
    minWidth: 50,
    minHeight: 54,
  },
  iconImg: {
    width: 34,
    height: 34,
    borderRadius: 7,
  },
  iconLabel: {
    color: '#fef3c7',
    fontSize: 9,
    fontWeight: '800',
    marginTop: 2,
  },
  camBtn: {
    minHeight: 54,
    minWidth: 46,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 21, 34, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
  },
  camLabel: {
    color: '#e2e8f0',
    fontSize: 9,
    fontWeight: '700',
  },
});
