import { storedState } from '@/storage/stored';

import { type Library, parseLibrary } from './library';

/** Saved songs and history live on the device. */
const store = storedState('library.v1', parseLibrary);

export const updateLibrary = (change: (lib: Library) => Library) => store.update(change);

export function useLibrary(): { library: Library; loaded: boolean } {
  const { value, loaded } = store.useValue();
  return { library: value, loaded };
}
