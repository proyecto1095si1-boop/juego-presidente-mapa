import type { CameraTarget, MapBounds } from '../types/map';

export const MIN_ZOOM = 1.0;
export const MAX_ZOOM = 10.0;
export const PROVINCE_CULLING_ZOOM = 1.75;
export const PROVINCE_LABEL_ZOOM = 2.1;
export const CAMERA_ANIMATION_MS = 600;

export interface ViewportRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  scale: number;
  tx: number;
  ty: number;
}

/** Limita un número dentro de [min, max] (ejecutable en UI thread) */
export function clampWorklet(value: number, min: number, max: number): number {
  'worklet';
  return Math.max(min, Math.min(max, value));
}

/**
 * Restringe translateX y translateY asumiendo transformOrigin en el centro de Animated.View.
 * Permite desplazarse libremente en las 4 direcciones sin salirse nunca de los bordes del mapa.
 */
export function clampTranslationWorklet(
  tx: number,
  ty: number,
  scale: number,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  'worklet';
  const maxOffsetX = (viewportWidth * Math.max(0, scale - 1)) / 2;
  const maxOffsetY = (viewportHeight * Math.max(0, scale - 1)) / 2;
  return {
    x: clampWorklet(tx, -maxOffsetX, maxOffsetX),
    y: clampWorklet(ty, -maxOffsetY, maxOffsetY),
  };
}

/**
 * Calcula translateX, translateY y scale para centrar un país o provincia
 * con precisión exacta sobre el origen central de Animated.View.
 */
export function computeFocusTarget(
  bounds: MapBounds,
  viewportWidth: number,
  viewportHeight: number,
  padding = 64
): CameraTarget {
  const [[minX, minY], [maxX, maxY]] = bounds;
  const boxW = Math.max(8, maxX - minX);
  const boxH = Math.max(8, maxY - minY);

  const availW = Math.max(40, viewportWidth - padding * 2);
  const availH = Math.max(40, viewportHeight - padding * 2);

  const rawScale = Math.min(availW / boxW, availH / boxH);
  const scale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, rawScale));

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const rawTx = (viewportWidth / 2 - centerX) * scale;
  const rawTy = (viewportHeight / 2 - centerY) * scale;
  const maxOffsetX = (viewportWidth * Math.max(0, scale - 1)) / 2;
  const maxOffsetY = (viewportHeight * Math.max(0, scale - 1)) / 2;

  return {
    translateX: Math.max(-maxOffsetX, Math.min(maxOffsetX, rawTx)),
    translateY: Math.max(-maxOffsetY, Math.min(maxOffsetY, rawTy)),
    scale,
  };
}

/** Calcula el rectángulo visible del mapa en coordenadas SVG para culling de provincias */
export function computeViewportRect(
  tx: number,
  ty: number,
  scale: number,
  viewportWidth: number,
  viewportHeight: number
): ViewportRect {
  const safeScale = Math.max(MIN_ZOOM, scale);
  const halfW = viewportWidth / 2;
  const halfH = viewportHeight / 2;
  const margin = 12 / safeScale;

  return {
    minX: halfW + (-halfW - tx) / safeScale - margin,
    maxX: halfW + (halfW - tx) / safeScale + margin,
    minY: halfH + (-halfH - ty) / safeScale - margin,
    maxY: halfH + (halfH - ty) / safeScale + margin,
    scale: safeScale,
    tx,
    ty,
  };
}
