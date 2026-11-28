import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import {
  Easing,
  runOnJS,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import type { MapCameraController } from './useMapCamera';
import {
  clampTranslationWorklet,
  clampWorklet,
  MAX_ZOOM,
  MIN_ZOOM,
  NATIONAL_LOD_ZOOM_THRESHOLD,
} from '../utils/camera';

interface UseMapGesturesParams {
  camera: MapCameraController;
  viewportWidth: number;
  viewportHeight: number;
  onZoomThresholdCrossed: (centerX: number, centerY: number, currentScale: number) => void;
}

/**
 * Configura Pan (con decay y clamp), Pinch (anclado al punto focal) y DoubleTap
 * ejecutándose 100% en el UI thread mediante worklets.
 */
export function useMapGestures({
  camera,
  viewportWidth,
  viewportHeight,
  onZoomThresholdCrossed,
}: UseMapGesturesParams) {
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startScale = useSharedValue(1);
  const focalOriginX = useSharedValue(0);
  const focalOriginY = useSharedValue(0);

  return useMemo(() => {
    const panGesture = Gesture.Pan()
      .minDistance(6)
      .onStart(() => {
        startX.value = camera.translateX.value;
        startY.value = camera.translateY.value;
      })
      .onUpdate((e) => {
        const clamped = clampTranslationWorklet(
          startX.value + e.translationX,
          startY.value + e.translationY,
          camera.scale.value,
          viewportWidth,
          viewportHeight
        );
        camera.translateX.value = clamped.x;
        camera.translateY.value = clamped.y;
      })
      .onEnd((e) => {
        camera.lastPanEndMs.value = Date.now();
        const scaledW = viewportWidth * camera.scale.value;
        const scaledH = viewportHeight * camera.scale.value;
        const marginX = viewportWidth * 0.35;
        const marginY = viewportHeight * 0.35;

        const minX = Math.min(marginX, viewportWidth - scaledW - marginX);
        const maxX = Math.max(-marginX, marginX);
        const minY = Math.min(marginY, viewportHeight - scaledH - marginY);
        const maxY = Math.max(-marginY, marginY);

        camera.translateX.value = withDecay({
          velocity: e.velocityX,
          deceleration: 0.994,
          clamp: [minX, maxX],
        });
        camera.translateY.value = withDecay({
          velocity: e.velocityY,
          deceleration: 0.994,
          clamp: [minY, maxY],
        });
      });

    const pinchGesture = Gesture.Pinch()
      .onStart((e) => {
        startScale.value = camera.scale.value;
        startX.value = camera.translateX.value;
        startY.value = camera.translateY.value;
        focalOriginX.value = (e.focalX - camera.translateX.value) / camera.scale.value;
        focalOriginY.value = (e.focalY - camera.translateY.value) / camera.scale.value;
      })
      .onUpdate((e) => {
        const nextScale = clampWorklet(startScale.value * e.scale, MIN_ZOOM, MAX_ZOOM);
        const rawTx = e.focalX - focalOriginX.value * nextScale;
        const rawTy = e.focalY - focalOriginY.value * nextScale;
        const clamped = clampTranslationWorklet(
          rawTx,
          rawTy,
          nextScale,
          viewportWidth,
          viewportHeight
        );
        camera.scale.value = nextScale;
        camera.translateX.value = clamped.x;
        camera.translateY.value = clamped.y;
      })
      .onEnd(() => {
        camera.lastPanEndMs.value = Date.now();
        if (camera.scale.value >= NATIONAL_LOD_ZOOM_THRESHOLD) {
          const mapCenterX = (viewportWidth / 2 - camera.translateX.value) / camera.scale.value;
          const mapCenterY = (viewportHeight / 2 - camera.translateY.value) / camera.scale.value;
          runOnJS(onZoomThresholdCrossed)(mapCenterX, mapCenterY, camera.scale.value);
        }
      });

    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .maxDuration(250)
      .onEnd((e, success) => {
        if (!success) return;
        const nextScale = clampWorklet(camera.scale.value * 1.8, MIN_ZOOM, MAX_ZOOM);
        const mapPointX = (e.x - camera.translateX.value) / camera.scale.value;
        const mapPointY = (e.y - camera.translateY.value) / camera.scale.value;
        const clamped = clampTranslationWorklet(
          e.x - mapPointX * nextScale,
          e.y - mapPointY * nextScale,
          nextScale,
          viewportWidth,
          viewportHeight
        );
        const cfg = { duration: 320, easing: Easing.out(Easing.cubic) };
        camera.scale.value = withTiming(nextScale, cfg);
        camera.translateX.value = withTiming(clamped.x, cfg);
        camera.translateY.value = withTiming(clamped.y, cfg);

        if (nextScale >= NATIONAL_LOD_ZOOM_THRESHOLD) {
          runOnJS(onZoomThresholdCrossed)(mapPointX, mapPointY, nextScale);
        }
      });

    return Gesture.Simultaneous(panGesture, pinchGesture, doubleTapGesture);
  }, [
    camera,
    viewportWidth,
    viewportHeight,
    onZoomThresholdCrossed,
    startX,
    startY,
    startScale,
    focalOriginX,
    focalOriginY,
  ]);
}
