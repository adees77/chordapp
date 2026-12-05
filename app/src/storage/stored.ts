import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * A value kept on the device (AsyncStorage, one JSON string) and shared by every screen.
 * Changes wait until the stored value is read, so nothing written before loading is lost.
 */
export function storedState<T>(key: string, parse: (json: string | null) => T) {
  let state = parse(null);
  let loaded = false;
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const load = () =>
    (loading ??= AsyncStorage.getItem(key)
      .then((json) => {
        state = parse(json);
      })
      .catch(() => {})
      .finally(() => {
        loaded = true;
        emit();
      }));

  const subscribe = (l: () => void) => {
    listeners.add(l);
    void load();
    return () => {
      listeners.delete(l);
    };
  };

  return {
    update(change: (value: T) => T) {
      void load().then(() => {
        state = change(state);
        emit();
        AsyncStorage.setItem(key, JSON.stringify(state)).catch(() => {});
      });
    },
    useValue(): { value: T; loaded: boolean } {
      const value = useSyncExternalStore(subscribe, () => state);
      const isLoaded = useSyncExternalStore(subscribe, () => loaded);
      return { value, loaded: isLoaded };
    },
  };
}
