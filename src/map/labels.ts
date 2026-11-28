import type {
  LoadedProvinceChunk,
  PrecomputedCountry,
} from '../data/chunkLoader';

export interface PlacedLabel {
  id: string;
  text: string;
  worldX: number;
  worldY: number;
  screenFontSize: number;
  kind: 'country' | 'province';
}

const previouslyVisibleIds = new Set<string>();

/**
 * Calcula etiquetas visibles por nivel de zoom (LOD0/LOD1/LOD2) con detección de colisiones
 * en pantalla e histéresis para evitar parpadeos al moverse.
 */
export function computeVisibleLabels(
  countries: PrecomputedCountry[],
  visibleChunks: LoadedProvinceChunk[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  scale: number
): PlacedLabel[] {
  const placedBoxes: [number, number, number, number][] = [];
  const nextVisibleIds = new Set<string>();
  const result: PlacedLabel[] = [];

  const overlaps = (box: [number, number, number, number]): boolean => {
    for (let i = 0; i < placedBoxes.length; i++) {
      const b = placedBoxes[i];
      if (box[2] >= b[0] && box[0] <= b[2] && box[3] >= b[1] && box[1] <= b[3]) {
        return true;
      }
    }
    return false;
  };

  // 1. Candidatos de países ordenados de mayor a menor área
  const minCountryArea = scale < 1.35 ? 380 : scale < 2.2 ? 90 : 20;
  const visibleCountries = countries
    .filter((c) => {
      if (c.area < minCountryArea) return false;
      const [lx, ly] = c.labelPoint;
      return lx >= minX && lx <= maxX && ly >= minY && ly <= maxY;
    })
    .sort((a, b) => b.area - a.area);

  for (const c of visibleCountries) {
    const wasVisible = previouslyVisibleIds.has(c.id);
    const screenFont = Math.max(9, Math.min(15, Math.sqrt(c.area) * 0.14 * Math.sqrt(scale)));
    const halfW = ((c.name.length * screenFont * 0.34) / scale) * (wasVisible ? 0.88 : 1.0);
    const halfH = ((screenFont * 0.65) / scale) * (wasVisible ? 0.88 : 1.0);
    const [lx, ly] = c.labelPoint;
    const box: [number, number, number, number] = [
      lx - halfW,
      ly - halfH,
      lx + halfW,
      ly + halfH,
    ];

    if (!overlaps(box)) {
      placedBoxes.push(box);
      nextVisibleIds.add(c.id);
      result.push({
        id: c.id,
        text: c.name.toUpperCase(),
        worldX: lx,
        worldY: ly,
        screenFontSize: screenFont,
        kind: 'country',
      });
    }
  }

  // 2. En zoom cercano (LOD2: scale >= 2.2), agregar nombres de provincias del cuadrante visible
  if (scale >= 2.2) {
    const provCandidates = [];
    for (const ch of visibleChunks) {
      for (const p of ch.provinces) {
        const [lx, ly] = p.labelPoint;
        if (lx >= minX && lx <= maxX && ly >= minY && ly <= maxY) {
          provCandidates.push(p);
        }
      }
    }
    provCandidates.sort((a, b) => b.area - a.area);

    const maxProvLabels = 45;
    let count = 0;
    for (const p of provCandidates) {
      if (count >= maxProvLabels) break;
      const wasVisible = previouslyVisibleIds.has(`p_${p.id}`);
      const screenFont = 9.5;
      const halfW = ((p.name.length * screenFont * 0.3) / scale) * (wasVisible ? 0.88 : 1.0);
      const halfH = ((screenFont * 0.6) / scale) * (wasVisible ? 0.88 : 1.0);
      const [lx, ly] = p.labelPoint;
      const box: [number, number, number, number] = [
        lx - halfW,
        ly - halfH,
        lx + halfW,
        ly + halfH,
      ];

      if (!overlaps(box)) {
        placedBoxes.push(box);
        nextVisibleIds.add(`p_${p.id}`);
        result.push({
          id: `p_${p.id}`,
          text: p.name,
          worldX: lx,
          worldY: ly,
          screenFontSize: screenFont,
          kind: 'province',
        });
        count++;
      }
    }
  }

  previouslyVisibleIds.clear();
  for (const id of nextVisibleIds) previouslyVisibleIds.add(id);

  return result;
}
