import {
  type NoteName,
  type PitchClass,
  formatNote,
  letterAt,
  mod12,
  noteToPc,
  spellWithLetter,
  type FormatOptions,
} from './notes';

export type Mode = 'major' | 'minor';

export interface Key {
  tonic: PitchClass;
  mode: Mode;
}

export const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11] as const;
export const NATURAL_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10] as const;

/**
 * Preferred spelling of major-key tonics: fewer accidentals wins
 * (D♭ over C♯, B over C♭); F♯ is chosen over G♭ on the tie, as guitarists do.
 */
const MAJOR_TONIC_NAMES: readonly NoteName[] = [
  { letter: 'C', accidental: 0 },
  { letter: 'D', accidental: -1 },
  { letter: 'D', accidental: 0 },
  { letter: 'E', accidental: -1 },
  { letter: 'E', accidental: 0 },
  { letter: 'F', accidental: 0 },
  { letter: 'F', accidental: 1 },
  { letter: 'G', accidental: 0 },
  { letter: 'A', accidental: -1 },
  { letter: 'A', accidental: 0 },
  { letter: 'B', accidental: -1 },
  { letter: 'B', accidental: 0 },
];

/** Tonic pitch class of the major key that shares this key's notes. */
export function relativeMajorTonic(key: Key): PitchClass {
  return key.mode === 'major' ? key.tonic : mod12(key.tonic + 3);
}

/** The 7 spelled notes of the key's relative major scale, starting at its tonic. */
function relativeMajorScale(key: Key): NoteName[] {
  const tonicPc = relativeMajorTonic(key);
  const tonicName = MAJOR_TONIC_NAMES[tonicPc];
  return MAJOR_SCALE.map((iv, i) =>
    spellWithLetter(mod12(tonicPc + iv), letterAt(tonicName.letter, i)),
  );
}

/** Spelled scale of the key, starting at its own tonic (natural minor for minor keys). */
export function keyScale(key: Key): NoteName[] {
  const scale = relativeMajorScale(key);
  if (key.mode === 'major') return scale;
  return [...scale.slice(5), ...scale.slice(0, 5)];
}

export function keyTonicName(key: Key): NoteName {
  return keyScale(key)[0];
}

/** Number of sharps (positive) or flats (negative) in the key signature. */
export function keySignature(key: Key): number {
  return relativeMajorScale(key).reduce((sum, n) => sum + n.accidental, 0);
}

/**
 * Spell a pitch class inside a key (docs/MUSIC_THEORY.md, section 5).
 * Without a key, sharps are used.
 */
export function spellInKey(pc: PitchClass, key?: Key | null): NoteName {
  const p = mod12(pc);
  if (!key) return sharpName(p);
  const scale = keyScale(key);
  const diatonic = scale.find((n) => noteToPc(n) === p);
  if (diatonic) return diatonic;

  const interval = mod12(p - key.tonic);

  if (key.mode === 'major') {
    // Borrowed ♭III, ♭VI, ♭VII are spelled as lowered scale degrees.
    const lowered: Record<number, number> = { 3: 2, 8: 5, 10: 6 };
    if (interval in lowered) {
      const deg = scale[lowered[interval]];
      return spellWithLetter(p, deg.letter);
    }
  } else {
    // Minor: raised 3rd, 6th and 7th (Picardy third, melodic and harmonic minor).
    const raised: Record<number, number> = { 4: 2, 9: 5, 11: 6 };
    if (interval in raised) {
      const deg = scale[raised[interval]];
      return spellWithLetter(p, deg.letter);
    }
  }

  // Other chromatic notes follow the key signature direction.
  if (keySignature(key) < 0) {
    const above = scale.find((n) => noteToPc(n) === mod12(p + 1));
    if (above) return spellWithLetter(p, above.letter);
  } else {
    const below = scale.find((n) => noteToPc(n) === mod12(p - 1));
    if (below) return spellWithLetter(p, below.letter);
  }
  return sharpName(p);
}

const SHARP_NAMES: readonly NoteName[] = [
  { letter: 'C', accidental: 0 },
  { letter: 'C', accidental: 1 },
  { letter: 'D', accidental: 0 },
  { letter: 'D', accidental: 1 },
  { letter: 'E', accidental: 0 },
  { letter: 'F', accidental: 0 },
  { letter: 'F', accidental: 1 },
  { letter: 'G', accidental: 0 },
  { letter: 'G', accidental: 1 },
  { letter: 'A', accidental: 0 },
  { letter: 'A', accidental: 1 },
  { letter: 'B', accidental: 0 },
];

function sharpName(pc: PitchClass): NoteName {
  return SHARP_NAMES[mod12(pc)];
}

export function formatKey(key: Key, opts?: FormatOptions): string {
  const name = formatNote(keyTonicName(key), opts);
  return key.mode === 'major' ? name : `${name}m`;
}

export function transposeKey(key: Key, semitones: number): Key {
  return { tonic: mod12(key.tonic + semitones), mode: key.mode };
}

// ---------------------------------------------------------------------------
// Key estimation (Krumhansl–Schmuckler with Krumhansl–Kessler profiles)
// ---------------------------------------------------------------------------

const KK_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KK_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function pearson(a: readonly number[], b: readonly number[]): number {
  const n = a.length;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da === 0 || db === 0 ? 0 : num / Math.sqrt(da * db);
}

export interface KeyEstimate {
  key: Key;
  /** Correlation of the best key minus the second best (0…~1). */
  confidence: number;
  score: number;
}

/** Estimate the key from a 12-bin pitch-class histogram (C first). */
export function estimateKey(histogram: readonly number[]): KeyEstimate {
  const candidates: { key: Key; score: number }[] = [];
  for (let tonic = 0; tonic < 12; tonic++) {
    const rotated = histogram.map((_, i) => histogram[mod12(i + tonic)]);
    candidates.push({ key: { tonic, mode: 'major' }, score: pearson(rotated, KK_MAJOR) });
    candidates.push({ key: { tonic, mode: 'minor' }, score: pearson(rotated, KK_MINOR) });
  }
  candidates.sort((x, y) => y.score - x.score);
  const [best, second] = candidates;
  return { key: best.key, score: best.score, confidence: best.score - second.score };
}
