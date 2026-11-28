import RBush from 'rbush';

export interface SpatialItem<T> {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  id: string;
  payload: T;
}

/**
 * Índice espacial 2D basado en R-Tree (rbush) para:
 * 1) Consultas de viewport culling en O(log N)
 * 2) Hit-testing instantáneo al tocar el mapa
 */
export class SpatialIndex<T> {
  private readonly tree = new RBush<SpatialItem<T>>();

  load(items: SpatialItem<T>[]): void {
    this.tree.clear();
    this.tree.load(items);
  }

  search(minX: number, minY: number, maxX: number, maxY: number): SpatialItem<T>[] {
    return this.tree.search({ minX, minY, maxX, maxY });
  }
}

/**
 * Point-in-polygon (ray-casting) sobre anillos planos [x0, y0, x1, y1, ...]
 * Solo se ejecuta sobre los pocos candidatos devueltos por el R-Tree.
 */
export function pointInRings(x: number, y: number, rings: number[][]): boolean {
  for (let r = 0; r < rings.length; r++) {
    const pts = rings[r];
    const n = pts.length / 2;
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = pts[i * 2];
      const yi = pts[i * 2 + 1];
      const xj = pts[j * 2];
      const yj = pts[j * 2 + 1];
      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}
