import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from './TopBar';
import { SidePanel } from './SidePanel';
import { MapModeSelector } from './MapModeSelector';
import { CameraButtons } from './CameraButtons';
import { TreasuryModal } from './TreasuryModal';
import { EventModal } from './EventModal';
import { CabinetModal } from './CabinetModal';
import { CountryPickerModal } from './CountryPickerModal';

interface GameHUDProps {
  onGlobalView: () => void;
  onCenterCapital: () => void;
}

/**
 * HUD flotante en orientación horizontal.
 * Usa pointerEvents="box-none" en todos los contenedores para jamás bloquear pan/pinch del mapa.
 */
export const GameHUD: React.FC<GameHUDProps> = ({
  onGlobalView,
  onCenterCapital,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.overlay,
        {
          paddingTop: Math.max(10, insets.top),
          paddingBottom: Math.max(10, insets.bottom),
          paddingLeft: Math.max(14, insets.left),
          paddingRight: Math.max(14, insets.right),
        },
      ]}
      pointerEvents="box-none"
    >
      <TopBar />

      <View style={styles.middleRow} pointerEvents="box-none">
        <View style={styles.spacer} pointerEvents="none" />
        <SidePanel />
      </View>

      <View style={styles.bottomRow} pointerEvents="box-none">
        <MapModeSelector />
        <CameraButtons
          onGlobalView={onGlobalView}
          onCenterCapital={onCenterCapital}
        />
      </View>

      <TreasuryModal />
      <CabinetModal />
      <CountryPickerModal />
      <EventModal />
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
  },
  middleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginVertical: 8,
  },
  spacer: {
    flex: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
});
