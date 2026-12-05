import { storedState } from './stored';

/** App-wide preferences kept on the device. */
export interface Prefs {
  /** Mirror chord diagrams (low E string on the right). */
  leftHanded: boolean;
}

const DEFAULTS: Prefs = { leftHanded: false };

export function parsePrefs(json: string | null): Prefs {
  try {
    const raw = json ? (JSON.parse(json) as Partial<Prefs>) : {};
    return { leftHanded: raw.leftHanded === true };
  } catch {
    return DEFAULTS;
  }
}

const store = storedState('prefs.v1', parsePrefs);

export const usePrefs = () => store.useValue().value;
export const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]) => store.update((p) => ({ ...p, [key]: value }));
