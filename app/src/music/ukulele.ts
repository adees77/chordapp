import { type Chord, type Quality, QUALITY_INTERVALS } from './chords';
import { mod12 } from './notes';
import { type Frets, type Voicing, guitarVoicings, requiredTones } from './voicings';

/** Standard re-entrant ukulele tuning G4 C4 E4 A4, string 4 (nearest the face) first. */
export const UKULELE_TUNING = [67, 60, 64, 69] as const;

const MAX_FRET = 15;
/** Fingers stay within five frets (max - min of pressed frets ≤ 4); a 4-fret stretch costs extra. */
const SPAN = 4;
const MAX_SHAPES = 5;

/** Qualities with more tones than four strings can hold fall back to a simpler chord. */
const UKE_FALLBACK: Partial<Record<Quality, Quality>> = { '11': '9', min11: 'min9', '13': '9' };

/**
 * The index finger lies across the strings when every string is held and the lowest fret
 * appears on two or more of them (B♭ = 3 2 1 1). Otherwise each note gets its own finger.
 */
function barreOf(frets: number[]): Voicing['barre'] {
  if (frets.some((f) => f === 0)) return undefined;
  const low = Math.min(...frets);
  const at = frets.map((f, s) => (f === low ? s : -1)).filter((s) => s >= 0);
  if (at.length < 2) return undefined;
  return { fret: low, from: at[0], to: at[at.length - 1] };
}

function windowOf(frets: number[]): number {
  const pressed = frets.filter((f) => f > 0);
  if (!pressed.length || Math.max(...pressed) <= 4) return 1;
  return Math.min(...pressed);
}

/** Lower is easier: low on the neck, few fingers, open strings, the root ringing. */
function cost(frets: number[], rootPc: number): number {
  const pressed = frets.filter((f) => f > 0);
  const top = pressed.length ? Math.max(...pressed) : 0;
  const fingers = barreOf(frets) ? 1 + frets.filter((f) => f !== Math.min(...frets)).length : pressed.length;
  const pcs = frets.map((f, s) => mod12(UKULELE_TUNING[s] + f));
  const sum = pressed.reduce((a, b) => a + b, 0);
  const span = pressed.length ? top - Math.min(...pressed) : 0;
  return sum + top + fingers + (pcs.includes(rootPc) ? 0 : 6) + (span === 4 ? 6 : 0);
}

/** Where convention beats the cost function: the shape chord charts teach first. */
const PREFERRED: Record<string, number[]> = {
  '4:min': [0, 4, 3, 2], // Em (0 4 0 2 is cheaper but rarely taught)
};

const cache = new Map<string, Voicing[]>();

/** Playable ukulele voicings for a chord, easiest first, at most one per neck position. */
export function ukuleleVoicings(chord: Chord): Voicing[] {
  let quality = chord.quality;
  if (requiredTones(chord.root, quality).length > 4) quality = UKE_FALLBACK[quality] ?? 'maj';
  const key = `${chord.root}:${quality}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const allowed = new Set(QUALITY_INTERVALS[quality].map((iv) => mod12(chord.root + iv)));
  const required = requiredTones(chord.root, quality);
  const found: { frets: number[]; cost: number }[] = [];
  const frets = [0, 0, 0, 0];
  const walk = (s: number) => {
    if (s === 4) {
      const pressed = frets.filter((f) => f > 0);
      if (pressed.length && Math.max(...pressed) - Math.min(...pressed) > SPAN) return;
      // Open strings only with a first-position shape (no 0 0 0 7).
      if (pressed.length < 4 && Math.max(0, ...pressed) > 4) return;
      const pcs = frets.map((f, i) => mod12(UKULELE_TUNING[i] + f));
      if (!required.every((pc) => pcs.includes(pc))) return;
      found.push({ frets: [...frets], cost: cost(frets, chord.root) });
      return;
    }
    for (let f = 0; f <= MAX_FRET; f++) {
      if (!allowed.has(mod12(UKULELE_TUNING[s] + f))) continue;
      frets[s] = f;
      walk(s + 1);
    }
  };
  walk(0);

  // Best shape per position (lowest pressed fret), then the easiest positions.
  found.sort((a, b) => a.cost - b.cost);
  const preferred = PREFERRED[key];
  if (preferred) {
    const i = found.findIndex((v) => v.frets.join() === preferred.join());
    if (i > 0) found.unshift(...found.splice(i, 1));
  }
  const positions = new Set<number>();
  const out: Voicing[] = [];
  for (const v of found) {
    // Shapes with open strings count as first position; others by their lowest fret.
    const pos = v.frets.includes(0) ? 0 : Math.min(...v.frets);
    if (positions.has(pos)) continue;
    positions.add(pos);
    out.push({ frets: v.frets as Frets, barre: barreOf(v.frets), baseFret: windowOf(v.frets) });
    if (out.length === MAX_SHAPES) break;
  }
  // Easiest first, then up the neck.
  const [best, ...rest] = out;
  const sorted = best ? [best, ...rest.sort((x, y) => x.baseFret - y.baseFret)] : [];
  cache.set(key, sorted);
  return sorted;
}

export type Instrument = 'guitar' | 'ukulele';

/** Voicings of a chord on the chosen instrument, easiest first. */
export function voicingsFor(chord: Chord, instrument: Instrument): Voicing[] {
  return instrument === 'ukulele' ? ukuleleVoicings(chord) : guitarVoicings(chord);
}
