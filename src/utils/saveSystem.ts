import AsyncStorage from '@react-native-async-storage/async-storage';

const SAVE_KEY = 'atlas_imperio_save_v2';
const AUTH_KEY = 'atlas_imperio_auth_v1';

export type AuthMethod = 'google' | 'guest';

export interface AuthSession {
  method: AuthMethod;
  playerName: string;
  countryId: string | null;
}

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

export async function saveAuthSession(session: AuthSession): Promise<void> {
  try {
    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(session));
  } catch {
    // Fallback silencioso
  }
}

export async function loadAuthSession(): Promise<AuthSession | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export async function saveGameSnapshotAsync(payload: PersistedGamePayload): Promise<boolean> {
  try {
    await AsyncStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export async function loadGameSnapshotAsync(): Promise<PersistedGamePayload | null> {
  try {
    const raw = await AsyncStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as PersistedGamePayload) : null;
  } catch {
    return null;
  }
}

/** Wrappers síncronos para compatibilidad con acciones existentes del store */
export function saveGameSnapshot(payload: PersistedGamePayload): boolean {
  saveGameSnapshotAsync(payload).catch(() => {});
  return true;
}

export function loadGameSnapshot(): PersistedGamePayload | null {
  return null;
}
