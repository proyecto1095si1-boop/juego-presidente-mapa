import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Capa de persistencia local de alta velocidad sobre react-native-mmkv
 * con fallback automático a AsyncStorage si el entorno (ej. Web) no expone JSI nativo.
 */
interface KeyValueStore {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
}

let mmkvInstance: KeyValueStore | null = null;
const memoryMirror = new Map<string, string>();

try {
  // Inicialización segura de react-native-mmkv en development build (expo-dev-client)
  const { MMKV } = require('react-native-mmkv') as {
    MMKV: new (cfg: { id: string }) => KeyValueStore;
  };
  mmkvInstance = new MMKV({ id: 'atlas-imperio-mmkv' });
} catch {
  mmkvInstance = null;
}

export function mmkvGetString(key: string): string | null {
  if (mmkvInstance) {
    return mmkvInstance.getString(key) ?? null;
  }
  return memoryMirror.get(key) ?? null;
}

export function mmkvSetString(key: string, value: string): void {
  memoryMirror.set(key, value);
  if (mmkvInstance) {
    mmkvInstance.set(key, value);
  }
  AsyncStorage.setItem(key, value).catch(() => {});
}
