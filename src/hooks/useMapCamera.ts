import { useCallback, useState } from 'react';
import { Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import type { MapBounds } from '../types/map';
import {
  CAMERA_ANIMATION_MS,
  computeFocusTarget,
  computeViewportRect,
  type ViewportRect,
} from '../utils/camera';

export interface MapCameraController {
  translateX: SharedValue<number>;
  translateY: SharedValue<number>;
  scale: SharedValue<number>;
  lastPanEndMs: SharedValue<number>;
  viewportRect: ViewportRect;
  updateViewportRect: (tx: number, ty: number, sc: number) => void;
  focusOn: (bounds: MapBounds, padding?: number) => void;
  resetToGlobal: () => void;
  centerOnCapital: (capitalBounds: MapBounds) => void;
}

export function useMapCamera(viewportWidth: number, viewportHeight: number): MapCameraController {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const lastPanEndMs = useSharedValue(0);

  const [viewportRect, setViewportRect] = useState<ViewportRect>(() =>
    computeViewportRect(0, 0, 1, viewportWidth, viewportHeight)
  );

  const updateViewportRect = useCallback(
    (tx: number, ty: number, sc: number) => {
      setViewportRect(computeViewportRect(tx, ty, sc, viewportWidth, viewportHeight));
    },
    [viewportWidth, viewportHeight]
  );

  const focusOn = useCallback(
    (bounds: MapBounds, padding = 68) => {
      const target = computeFocusTarget(bounds, viewportWidth, viewportHeight, padding);
      const timingConfig = {
        duration: CAMERA_ANIMATION_MS,
        easing: Easing.out(Easing.cubic),
      };
      translateX.value = withTiming(target.translateX, timingConfig);
      translateY.value = withTiming(target.translateY, timingConfig);
      scale.value = withTiming(target.scale, timingConfig);
      setViewportRect(
        computeViewportRect(
          target.translateX,
          target.translateY,
          target.scale,
          viewportWidth,
          viewportHeight
        )
      );
    },
    [viewportWidth, viewportHeight, translateX, translateY, scale]
  );

  const resetToGlobal = useCallback(() => {
    const timingConfig = {
      duration: CAMERA_ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
    };
    translateX.value = withTiming(0, timingConfig);
    translateY.value = withTiming(0, timingConfig);
    scale.value = withTiming(1, timingConfig);
    setViewportRect(computeViewportRect(0, 0, 1, viewportWidth, viewportHeight));
  }, [viewportWidth, viewportHeight, translateX, translateY, scale]);

  const centerOnCapital = useCallback(
    (capitalBounds: MapBounds) => {
      focusOn(capitalBounds, 88);
    },
    [focusOn]
  );

  return {
    translateX,
    translateY,
    scale,
    lastPanEndMs,
    viewportRect,
    updateViewportRect,
    focusOn,
    resetToGlobal,
    centerOnCapital,
  };
}
