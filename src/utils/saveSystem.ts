const SAVE_KEY = 'atlas_imperio_save_v1';

export interface PersistedGamePayload {
  schemaVersion: number;
  savedAt: string;
  stateHash: string;
  playerCountryId: string;
  day: number;
  date: { year: number; month: number; day: number };
  diamonds: number;
  approval: number;
  treasury: number;
  politicalPower: number;
  taxRate: number;
  interestRate: number;
  debt: number;
  completedTechIds: string[];
  enactedLawIds: string[];
  completedSpaceIds: string[];
}

/**
 * Persistencia ligera compatible con Web (localStorage) y fallback seguro en móvil.
 */
export function saveGameSnapshot(payload: PersistedGamePayload): boolean {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function loadGameSnapshot(): PersistedGamePayload | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const raw = globalThis.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as PersistedGamePayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearGameSnapshot(): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.removeItem(SAVE_KEY);
    }
  } catch {
    // Ignorar en entornos sin localStorage
  }
}
