import { type Chord, type Quality, QUALITY_INTERVALS } from './chords';
import { mod12 } from './notes';

/** Standard guitar tuning, low E to high E (MIDI). docs/MUSIC_THEORY.md, section 9. */
export const GUITAR_TUNING = [40, 45, 50, 55, 59, 64] as const;

/** Frets per string, low E first. null = muted string, 0 = open. */
export type Frets = (number | null)[];

export interface Voicing {
  frets: Frets;
  /** Barre across strings [from, to] (indexes, low E = 0) at this fret. */
  barre?: { fret: number; from: number; to: number };
  /** Lowest fret shown in a diagram window. */
  baseFret: number;
}

const x = null;

/** Hand-picked open-position shapes: the ones every guitarist learns first. */
const OPEN: Record<string, Frets[]> = {
  '0:maj': [[x, 3, 2, 0, 1, 0]],
  '0:maj7': [[x, 3, 2, 0, 0, 0]],
  '0:7': [[x, 3, 2, 3, 1, 0]],
  '0:add9': [[x, 3, 2, 0, 3, 0]],
  '0:sus2': [[x, 3, 0, 0, 1, 3]],
  '0:sus4': [[x, 3, 3, 0, 1, 1]],
  '2:maj': [[x, x, 0, 2, 3, 2]],
  '2:min': [[x, x, 0, 2, 3, 1]],
  '2:7': [[x, x, 0, 2, 1, 2]],
  '2:maj7': [[x, x, 0, 2, 2, 2]],
  '2:min7': [[x, x, 0, 2, 1, 1]],
  '2:sus2': [[x, x, 0, 2, 3, 0]],
  '2:sus4': [[x, x, 0, 2, 3, 3]],
  '7:maj': [[3, 2, 0, 0, 0, 3]],
  '7:7': [[3, 2, 0, 0, 0, 1]],
  '7:maj7': [[3, 2, 0, 0, 0, 2]],
  '5:maj7': [[x, x, 3, 2, 1, 0]],
  '11:7': [[x, 2, 1, 2, 0, 2]],
};

/** Movable shapes, relative to the root fret r. Root on string 6 (E shape) or 5 (A shape). */
const E_SHAPE: Partial<Record<Quality, Frets>> = {
  maj: [0, 2, 2, 1, 0, 0],
  min: [0, 2, 2, 0, 0, 0],
  '7': [0, 2, 0, 1, 0, 0],
  maj7: [0, x, 1, 1, 0, x],
  min7: [0, 2, 0, 0, 0, 0],
  sus4: [0, 2, 2, 2, 0, 0],
  '5': [0, 2, 2, x, x, x],
};

const A_SHAPE: Partial<Record<Quality, Frets>> = {
  maj: [x, 0, 2, 2, 2, 0],
  min: [x, 0, 2, 2, 1, 0],
  '7': [x, 0, 2, 0, 2, 0],
  maj7: [x, 0, 2, 1, 2, 0],
  min7: [x, 0, 2, 0, 1, 0],
  sus2: [x, 0, 2, 2, 0, 0],
  sus4: [x, 0, 2, 2, 3, 0],
  dim: [x, 0, 1, 2, 1, x],
  m7b5: [x, 0, 1, 0, 1, x],
  aug: [x, 0, 3, 2, 2, 1],
  '5': [x, 0, 2, 2, x, x],
};

/** Qualities without their own shape fall back to the closest one we have. */
const FALLBACK: Partial<Record<Quality, Quality>> = {
  dim7: 'dim',
  minmaj7: 'min',
  '6': 'maj',
  min6: 'min',
  add9: 'maj',
  '9': '7',
  maj9: 'maj7',
  min9: 'min7',
  '7sus4': 'sus4',
  '11': '7',
  min11: 'min7',
  '13': '7',
};

function shift(shape: Frets, r: number): Frets {
  return shape.map((f) => (f === null ? null : f + r));
}

function window(frets: Frets): number {
  const pressed = frets.filter((f): f is number => f !== null && f > 0);
  if (pressed.length === 0) return 1;
  const max = Math.max(...pressed);
  return max <= 4 ? 1 : Math.min(...pressed);
}

function movable(root: number, quality: Quality): Voicing[] {
  const out: Voicing[] = [];
  const shapes: [Frets | undefined, number, number][] = [
    [E_SHAPE[quality], 0, mod12(root - 4)], // string 6 is E (pc 4)
    [A_SHAPE[quality], 1, mod12(root - 9)], // string 5 is A (pc 9)
  ];
  for (const [shape, rootString, r0] of shapes) {
    if (!shape) continue;
    for (const r of [r0, r0 + 12]) {
      if (r > 12) continue;
      const frets = shift(shape, r);
      const barre = r > 0 ? { fret: r, from: rootString, to: 5 } : undefined;
      out.push({ frets, barre, baseFret: window(frets) });
    }
  }
  return out;
}

/** Playable voicings for a chord, easiest first (open shapes, then lower barres). */
export function guitarVoicings(chord: Chord): Voicing[] {
  let quality = chord.quality;
  if (!E_SHAPE[quality] && !A_SHAPE[quality] && !OPEN[`${chord.root}:${quality}`]) {
    quality = FALLBACK[quality] ?? 'maj';
  }
  const open = (OPEN[`${chord.root}:${quality}`] ?? []).map((frets) => ({ frets, baseFret: 1 }));
  const moves = movable(chord.root, quality).sort((a, b) => cost(a) - cost(b));
  const all = [...open, ...moves];
  const seen = new Set<string>();
  return all.filter((v) => {
    const k = v.frets.join(',');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function cost(v: Voicing): number {
  const pressed = v.frets.filter((f): f is number => f !== null && f > 0);
  return (v.barre ? 10 : 0) + Math.max(0, ...pressed);
}

/** Pitch classes a voicing produces, and its lowest one. */
export function voicingPitchClasses(frets: Frets): { pcs: number[]; bass: number | null } {
  const notes = frets
    .map((f, i) => (f === null ? null : GUITAR_TUNING[i] + f))
    .filter((n): n is number => n !== null);
  return { pcs: [...new Set(notes.map(mod12))], bass: notes.length ? mod12(Math.min(...notes)) : null };
}

/** Chord tones a voicing must contain (the fifth may be left out). */
export function requiredTones(root: number, quality: Quality): number[] {
  const ivs = QUALITY_INTERVALS[quality];
  return ivs.filter((iv) => !(iv === 7 && ivs.length > 3)).map((iv) => mod12(root + iv));
}

/**
 * Finger numbers per string (1 = index … 4 = pinky, null = none) by the usual rule:
 * a barre takes the index finger, then the remaining notes get the next fingers from
 * the lowest fret up, low string first on the same fret.
 */
export function suggestFingers(v: Voicing): (number | null)[] {
  const out: (number | null)[] = v.frets.map(() => null);
  let next = 1;
  if (v.barre) {
    for (let s = v.barre.from; s <= v.barre.to; s++) if (v.frets[s] === v.barre.fret) out[s] = 1;
    next = 2;
  }
  const notes = v.frets
    .map((f, s) => ({ f, s }))
    .filter((n): n is { f: number; s: number } => n.f !== null && n.f > 0 && out[n.s] === null)
    .sort((a, b) => a.f - b.f || a.s - b.s);
  for (const n of notes) {
    if (next > 4) break;
    out[n.s] = next++;
  }
  return out;
}
