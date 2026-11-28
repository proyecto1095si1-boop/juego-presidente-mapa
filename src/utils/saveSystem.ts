import AsyncStorage from '@react-native-async-storage/async-storage';
import { mmkvGetString, mmkvSetString } from '../game/persistence';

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
    const raw = JSON.stringify(session);
    mmkvSetString(AUTH_KEY, raw);
    await AsyncStorage.setItem(AUTH_KEY, raw);
  } catch {
    // Fallback silencioso
  }
}

export async function loadAuthSession(): Promise<AuthSession | null> {
  try {
    const fast = mmkvGetString(AUTH_KEY);
    if (fast) return JSON.parse(fast) as AuthSession;
    const raw = await AsyncStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export async function saveGameSnapshotAsync(payload: PersistedGamePayload): Promise<boolean> {
  try {
    const raw = JSON.stringify(payload);
    mmkvSetString(SAVE_KEY, raw);
    await AsyncStorage.setItem(SAVE_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export async function loadGameSnapshotAsync(): Promise<PersistedGamePayload | null> {
  try {
    const fast = mmkvGetString(SAVE_KEY);
    if (fast) return JSON.parse(fast) as PersistedGamePayload;
    const raw = await AsyncStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as PersistedGamePayload) : null;
  } catch {
    return null;
  }
}

/** Wrappers síncronos para MMKV directo desde acciones del store */
export function saveGameSnapshot(payload: PersistedGamePayload): boolean {
  try {
    mmkvSetString(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameSnapshot(): PersistedGamePayload | null {
  try {
    const raw = mmkvGetString(SAVE_KEY);
    return raw ? (JSON.parse(raw) as PersistedGamePayload) : null;
  } catch {
    return null;
  }
}
