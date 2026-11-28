import { useCallback } from 'react';
import { Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import type { MapBounds } from '../types/map';
import { CAMERA_ANIMATION_MS, computeFocusTarget } from '../utils/camera';

export interface MapCameraController {
  translateX: SharedValue<number>;
  translateY: SharedValue<number>;
  scale: SharedValue<number>;
  lastPanEndMs: SharedValue<number>;
  focusOn: (bounds: MapBounds, padding?: number) => void;
  resetToGlobal: (worldBounds: MapBounds) => void;
  centerOnCapital: (capitalBounds: MapBounds) => void;
}

export function useMapCamera(viewportWidth: number, viewportHeight: number): MapCameraController {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  // Marca temporal del último pan para evitar que un arrastre dispare onPress
  const lastPanEndMs = useSharedValue(0);

  const focusOn = useCallback(
    (bounds: MapBounds, padding = 72) => {
      const target = computeFocusTarget(bounds, viewportWidth, viewportHeight, padding);
      const timingConfig = {
        duration: CAMERA_ANIMATION_MS,
        easing: Easing.out(Easing.cubic),
      };
      translateX.value = withTiming(target.translateX, timingConfig);
      translateY.value = withTiming(target.translateY, timingConfig);
      scale.value = withTiming(target.scale, timingConfig);
    },
    [viewportWidth, viewportHeight, translateX, translateY, scale]
  );

  const resetToGlobal = useCallback(
    (worldBounds: MapBounds) => {
      focusOn(worldBounds, 56);
    },
    [focusOn]
  );

  const centerOnCapital = useCallback(
    (capitalBounds: MapBounds) => {
      focusOn(capitalBounds, 96);
    },
    [focusOn]
  );

  return {
    translateX,
    translateY,
    scale,
    lastPanEndMs,
    focusOn,
    resetToGlobal,
    centerOnCapital,
  };
}
