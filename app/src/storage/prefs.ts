import type { Instrument } from '@/music';

import { storedState } from './stored';

/** App-wide preferences kept on the device. */
export interface Prefs {
  /** Mirror chord diagrams (low E string on the right). */
  leftHanded: boolean;
  /** Chord shapes shown everywhere: guitar or ukulele. */
  instrument: Instrument;
}

const DEFAULTS: Prefs = { leftHanded: false, instrument: 'guitar' };

export function parsePrefs(json: string | null): Prefs {
  try {
    const raw = json ? (JSON.parse(json) as Partial<Prefs>) : {};
    return { leftHanded: raw.leftHanded === true, instrument: raw.instrument === 'ukulele' ? 'ukulele' : 'guitar' };
  } catch {
    return DEFAULTS;
  }
}

const store = storedState('prefs.v1', parsePrefs);

export const usePrefs = () => store.useValue().value;
export const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]) => store.update((p) => ({ ...p, [key]: value }));
