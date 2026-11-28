import type { Country, MapMode, Province } from '../types/game';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Interpolación lineal entre dos colores hexadecimales (t en [0, 1]) */
function lerpHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex({
    r: a.r + (b.r - a.r) * clamped,
    g: a.g + (b.g - a.g) * clamped,
    b: a.b + (b.b - a.b) * clamped,
  });
}

/**
 * Función pura que devuelve el color de relleno de una provincia según el modo de mapa activo.
 * Se usa dentro de useMemo para recalcular solo colores sin recrear los paths SVG.
 */
export function getProvinceColor(
  province: Province,
  mode: MapMode,
  countries: Record<string, Country>
): string {
  switch (mode) {
    case 'political': {
      return countries[province.countryId]?.color ?? '#64748b';
    }
    case 'economic': {
      const t = Math.max(0, Math.min(1, province.economy / 100));
      return lerpHex('#334155', '#f59e0b', t);
    }
    case 'stability': {
      const norm = Math.max(0, Math.min(100, province.stability)) / 100;
      if (norm < 0.5) {
        return lerpHex('#dc2626', '#eab308', norm * 2);
      }
      return lerpHex('#eab308', '#16a34a', (norm - 0.5) * 2);
    }
  }
}

export interface MapModeLegend {
  title: string;
  stops: { color: string; label: string }[];
}

export const MAP_MODE_LEGENDS: Record<MapMode, MapModeLegend> = {
  political: {
    title: 'Control Político',
    stops: [
      { color: '#d97706', label: 'España' },
      { color: '#2563eb', label: 'Francia' },
    ],
  },
  economic: {
    title: 'Índice Económico',
    stops: [
      { color: '#334155', label: '0%' },
      { color: '#946f1e', label: '50%' },
      { color: '#f59e0b', label: '100%' },
    ],
  },
  stability: {
    title: 'Estabilidad',
    stops: [
      { color: '#dc2626', label: 'Crisis' },
      { color: '#eab308', label: 'Tensa' },
      { color: '#16a34a', label: 'Estable' },
    ],
  },
};
