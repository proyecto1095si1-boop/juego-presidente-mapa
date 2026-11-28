/**
 * Generador pseudoaleatorio determinista (Mulberry32) serializable.
 * Garantiza resultados idénticos entre Node y Hermes con la misma semilla.
 */
export class GameRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Devuelve un número en [0, 1) */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entero determinista en [min, max] inclusive */
  nextInt(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Crea un sub-generador aislado para un subsistema (ej. "economy", "events") */
  fork(namespace: string): GameRandom {
    let hash = this.state ^ 0x811c9dc5;
    for (let i = 0; i < namespace.length; i++) {
      hash ^= namespace.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return new GameRandom(hash);
  }

  getState(): number {
    return this.state;
  }
}

/**
 * Hash determinista FNV-1a 32-bit de un objeto serializable para verificar integridad de partidas.
 */
export function hashState(data: unknown): string {
  const str = JSON.stringify(data);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
