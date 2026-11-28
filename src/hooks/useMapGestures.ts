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
import { clampTranslationWorklet, clampWorklet, MAX_ZOOM, MIN_ZOOM } from '../utils/camera';

interface UseMapGesturesParams {
  camera: MapCameraController;
  viewportWidth: number;
  viewportHeight: number;
  onSingleTap?: (screenX: number, screenY: number) => void;
}

/**
 * Pan libre en 4 direcciones con inercia y límites, Pinch focal centrado, Doble Tap y Tap simple.
 * Actualiza el viewport de culling SOLO al finalizar un gesto (runOnJS en onEnd), nunca por frame.
 */
export function useMapGestures({
  camera,
  viewportWidth,
  viewportHeight,
  onSingleTap,
}: UseMapGesturesParams) {
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startScale = useSharedValue(1);
  const focalMapX = useSharedValue(0);
  const focalMapY = useSharedValue(0);

  return useMemo(() => {
    const syncViewport = camera.updateViewportRect;

    const panGesture = Gesture.Pan()
      .minDistance(5)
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
        const maxOffsetX = (viewportWidth * Math.max(0, camera.scale.value - 1)) / 2;
        const maxOffsetY = (viewportHeight * Math.max(0, camera.scale.value - 1)) / 2;

        camera.translateX.value = withDecay(
          {
            velocity: e.velocityX,
            deceleration: 0.992,
            clamp: [-maxOffsetX, maxOffsetX],
          },
          () => {
            runOnJS(syncViewport)(
              camera.translateX.value,
              camera.translateY.value,
              camera.scale.value
            );
          }
        );
        camera.translateY.value = withDecay({
          velocity: e.velocityY,
          deceleration: 0.992,
          clamp: [-maxOffsetY, maxOffsetY],
        });
        runOnJS(syncViewport)(
          camera.translateX.value,
          camera.translateY.value,
          camera.scale.value
        );
      });

    const pinchGesture = Gesture.Pinch()
      .onStart((e) => {
        startScale.value = camera.scale.value;
        startX.value = camera.translateX.value;
        startY.value = camera.translateY.value;
        const dx = e.focalX - viewportWidth / 2;
        const dy = e.focalY - viewportHeight / 2;
        focalMapX.value = (dx - camera.translateX.value) / camera.scale.value;
        focalMapY.value = (dy - camera.translateY.value) / camera.scale.value;
      })
      .onUpdate((e) => {
        const nextScale = clampWorklet(startScale.value * e.scale, MIN_ZOOM, MAX_ZOOM);
        const dx = e.focalX - viewportWidth / 2;
        const dy = e.focalY - viewportHeight / 2;
        const rawTx = dx - focalMapX.value * nextScale;
        const rawTy = dy - focalMapY.value * nextScale;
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
        runOnJS(syncViewport)(
          camera.translateX.value,
          camera.translateY.value,
          camera.scale.value
        );
      });

    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .maxDuration(250)
      .onEnd((e, success) => {
        if (!success) return;
        const nextScale = clampWorklet(camera.scale.value * 2.0, MIN_ZOOM, MAX_ZOOM);
        const dx = e.x - viewportWidth / 2;
        const dy = e.y - viewportHeight / 2;
        const mapOffsetX = (dx - camera.translateX.value) / camera.scale.value;
        const mapOffsetY = (dy - camera.translateY.value) / camera.scale.value;
        const clamped = clampTranslationWorklet(
          dx - mapOffsetX * nextScale,
          dy - mapOffsetY * nextScale,
          nextScale,
          viewportWidth,
          viewportHeight
        );
        const cfg = { duration: 320, easing: Easing.out(Easing.cubic) };
        camera.scale.value = withTiming(nextScale, cfg);
        camera.translateX.value = withTiming(clamped.x, cfg);
        camera.translateY.value = withTiming(clamped.y, cfg);
        runOnJS(syncViewport)(clamped.x, clamped.y, nextScale);
      });

    const singleTapGesture = Gesture.Tap()
      .numberOfTaps(1)
      .maxDuration(260)
      .onEnd((e, success) => {
        if (!success || !onSingleTap) return;
        runOnJS(onSingleTap)(e.x, e.y);
      });

    const tapGestures = Gesture.Exclusive(doubleTapGesture, singleTapGesture);
    return Gesture.Simultaneous(panGesture, pinchGesture, tapGestures);
  }, [
    camera,
    viewportWidth,
    viewportHeight,
    onSingleTap,
    startX,
    startY,
    startScale,
    focalMapX,
    focalMapY,
  ]);
}
