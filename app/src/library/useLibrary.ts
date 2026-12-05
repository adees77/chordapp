import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { EMPTY_LIBRARY, type Library, parseLibrary } from './library';

/** Saved songs and history live on the device (AsyncStorage), one JSON value. */
const STORAGE_KEY = 'library.v1';

let state: Library = EMPTY_LIBRARY;
let loaded = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

let loading: Promise<void> | null = null;
function load() {
  loading ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((json) => {
      state = parseLibrary(json);
    })
    .catch(() => {})
    .finally(() => {
      loaded = true;
      emit();
    });
  return loading;
}

/** Applies a change (after the stored library is read, so nothing is lost) and stores the result. */
export function updateLibrary(change: (lib: Library) => Library) {
  void load().then(() => {
    state = change(state);
    emit();
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  void load();
  return () => listeners.delete(l);
}

export function useLibrary(): { library: Library; loaded: boolean } {
  const library = useSyncExternalStore(subscribe, () => state);
  const isLoaded = useSyncExternalStore(subscribe, () => loaded);
  return { library, loaded: isLoaded };
}
