import type { CameraTarget, MapBounds } from '../types/map';

export const MIN_ZOOM = 0.85;
export const MAX_ZOOM = 6.5;
export const NATIONAL_LOD_ZOOM_THRESHOLD = 1.85;
export const CAMERA_ANIMATION_MS = 600;

/** Limita un número dentro de [min, max] (ejecutable en UI thread) */
export function clampWorklet(value: number, min: number, max: number): number {
  'worklet';
  return Math.max(min, Math.min(max, value));
}

/**
 * Restringe translateX y translateY para que el mapa nunca se pierda fuera de pantalla.
 */
export function clampTranslationWorklet(
  tx: number,
  ty: number,
  scale: number,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  'worklet';
  const scaledW = viewportWidth * scale;
  const scaledH = viewportHeight * scale;
  const marginX = viewportWidth * 0.35;
  const marginY = viewportHeight * 0.35;

  const minX = Math.min(marginX, viewportWidth - scaledW - marginX);
  const maxX = Math.max(-marginX, marginX);
  const minY = Math.min(marginY, viewportHeight - scaledH - marginY);
  const maxY = Math.max(-marginY, marginY);

  return {
    x: clampWorklet(tx, minX, maxX),
    y: clampWorklet(ty, minY, maxY),
  };
}

/**
 * Calcula translateX, translateY y scale para encuadrar un bounding box con padding.
 */
export function computeFocusTarget(
  bounds: MapBounds,
  viewportWidth: number,
  viewportHeight: number,
  padding = 72
): CameraTarget {
  const [[minX, minY], [maxX, maxY]] = bounds;
  const boxW = Math.max(1, maxX - minX);
  const boxH = Math.max(1, maxY - minY);

  const availW = Math.max(1, viewportWidth - padding * 2);
  const availH = Math.max(1, viewportHeight - padding * 2);

  const rawScale = Math.min(availW / boxW, availH / boxH);
  const scale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, rawScale));

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const translateX = viewportWidth / 2 - centerX * scale;
  const translateY = viewportHeight / 2 - centerY * scale;

  return { translateX, translateY, scale };
}
