import { type Key, spellInKey, MAJOR_SCALE, NATURAL_MINOR_SCALE } from './keys';
import { type FormatOptions, type NoteName, type PitchClass, formatNote, letterAt, mod12, noteToPc, parseNote, spellWithLetter } from './notes';

export type Quality =
  | 'maj'
  | 'min'
  | 'dim'
  | 'aug'
  | 'sus2'
  | 'sus4'
  | '5'
  | '7'
  | 'maj7'
  | 'min7'
  | 'm7b5'
  | 'dim7'
  | 'minmaj7'
  | '6'
  | 'min6'
  | 'add9'
  | '9'
  | 'maj9'
  | 'min9'
  | '7sus4'
  | '11'
  | 'min11'
  | '13';

export interface Chord {
  root: PitchClass;
  quality: Quality;
  /** Bass note for slash chords (C/E), null when the root is in the bass. */
  bass: PitchClass | null;
}

/** Intervals from the root, in semitones (docs/MUSIC_THEORY.md, section 3). */
export const QUALITY_INTERVALS: Readonly<Record<Quality, readonly number[]>> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  '5': [0, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  minmaj7: [0, 3, 7, 11],
  '6': [0, 4, 7, 9],
  min6: [0, 3, 7, 9],
  add9: [0, 4, 7, 14],
  '9': [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  min9: [0, 3, 7, 10, 14],
  '7sus4': [0, 5, 7, 10],
  '11': [0, 4, 7, 10, 14, 17],
  min11: [0, 3, 7, 10, 14, 17],
  '13': [0, 4, 7, 10, 14, 21],
};

/** Suffix shown to the user, after the root name. */
const QUALITY_SUFFIX: Readonly<Record<Quality, string>> = {
  maj: '',
  min: 'm',
  dim: 'dim',
  aug: 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
  '5': '5',
  '7': '7',
  maj7: 'maj7',
  min7: 'm7',
  m7b5: 'm7♭5',
  dim7: 'dim7',
  minmaj7: 'm(maj7)',
  '6': '6',
  min6: 'm6',
  add9: 'add9',
  '9': '9',
  maj9: 'maj9',
  min9: 'm9',
  '7sus4': '7sus4',
  '11': '11',
  min11: 'm11',
  '13': '13',
};

/** Accepted suffix spellings (after ♭→b, ♯→# normalisation), common names and Harte labels. */
const SUFFIX_ALIASES: Readonly<Record<string, Quality>> = {
  '': 'maj',
  M: 'maj',
  maj: 'maj',
  major: 'maj',
  m: 'min',
  min: 'min',
  minor: 'min',
  '-': 'min',
  dim: 'dim',
  '°': 'dim',
  o: 'dim',
  aug: 'aug',
  '+': 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
  sus: 'sus4',
  '5': '5',
  '1(1,5)': '5',
  '7': '7',
  dom7: '7',
  maj7: 'maj7',
  M7: 'maj7',
  'Δ': 'maj7',
  'Δ7': 'maj7',
  m7: 'min7',
  min7: 'min7',
  '-7': 'min7',
  m7b5: 'm7b5',
  'm7(b5)': 'm7b5',
  'ø': 'm7b5',
  'ø7': 'm7b5',
  hdim7: 'm7b5',
  hdim: 'm7b5',
  dim7: 'dim7',
  '°7': 'dim7',
  o7: 'dim7',
  mmaj7: 'minmaj7',
  mM7: 'minmaj7',
  'm(maj7)': 'minmaj7',
  minmaj7: 'minmaj7',
  '6': '6',
  maj6: '6',
  m6: 'min6',
  min6: 'min6',
  add9: 'add9',
  'maj(9)': 'add9',
  '9': '9',
  maj9: 'maj9',
  m9: 'min9',
  min9: 'min9',
  '7sus4': '7sus4',
  '7sus': '7sus4',
  '11': '11',
  m11: 'min11',
  min11: 'min11',
  '13': '13',
};

/** Harte bass degrees ("C:maj/3") in semitones from the root. */
const DEGREE_SEMITONES: Readonly<Record<string, number>> = {
  '1': 0,
  b2: 1,
  '2': 2,
  b3: 3,
  '3': 4,
  '4': 5,
  '#4': 6,
  b5: 6,
  '5': 7,
  '#5': 8,
  b6: 8,
  '6': 9,
  bb7: 9,
  b7: 10,
  '7': 11,
  '9': 2,
};

const normalise = (s: string) => s.replace(/♭/g, 'b').replace(/♯/g, '#').trim();

/**
 * Parse a chord label: "Am7", "C#m7b5", "Bbmaj7", "F#m/C#", "G/B",
 * or Harte syntax from analysis tools: "A:min7", "C:maj/3".
 * Returns null for "N" / "X" (no chord) and for anything unrecognised.
 */
export function parseChord(label: string): Chord | null {
  const text = normalise(label);
  if (!text || text === 'N' || text === 'X') return null;

  const m = /^([A-G][#b]*)(:?)([^/]*)(?:\/(.+))?$/.exec(text);
  if (!m) return null;
  const rootName = parseNote(m[1]);
  if (!rootName) return null;
  const root = noteToPc(rootName);
  const isHarte = m[2] === ':';

  const quality = SUFFIX_ALIASES[m[3].trim()];
  if (!quality) return null;

  let bass: PitchClass | null = null;
  if (m[4]) {
    const bassText = m[4].trim();
    const asNote = parseNote(bassText);
    if (asNote) bass = noteToPc(asNote);
    else if (isHarte && bassText in DEGREE_SEMITONES) bass = mod12(root + DEGREE_SEMITONES[bassText]);
    else return null;
    if (bass === root) bass = null;
  }
  return { root, quality, bass };
}

export function chordPitchClasses(chord: Chord): PitchClass[] {
  const pcs = QUALITY_INTERVALS[chord.quality].map((iv) => mod12(chord.root + iv));
  if (chord.bass !== null && !pcs.includes(chord.bass)) pcs.push(chord.bass);
  return pcs;
}

export interface ChordFormatOptions extends FormatOptions {
  /** Key used to spell the root and bass (C♯ vs D♭). */
  key?: Key | null;
}

export function formatChord(chord: Chord | null, opts: ChordFormatOptions = {}): string {
  if (!chord) return 'N.C.';
  const root = formatNote(spellInKey(chord.root, opts.key), opts);
  let suffix = QUALITY_SUFFIX[chord.quality];
  if (opts.unicode === false) suffix = suffix.replace(/♭/g, 'b');
  const bass = chord.bass === null ? '' : `/${formatNote(spellInKey(chord.bass, opts.key), opts)}`;
  return root + suffix + bass;
}

export function transposeChord(chord: Chord, semitones: number): Chord {
  return {
    root: mod12(chord.root + semitones),
    quality: chord.quality,
    bass: chord.bass === null ? null : mod12(chord.bass + semitones),
  };
}

export function sameChord(a: Chord | null, b: Chord | null): boolean {
  if (a === null || b === null) return a === b;
  return a.root === b.root && a.quality === b.quality && a.bass === b.bass;
}

const MINOR_FAMILY: ReadonlySet<Quality> = new Set(['min', 'min7', 'min6', 'min9', 'min11', 'minmaj7']);

export function isMinorQuality(q: Quality): boolean {
  return MINOR_FAMILY.has(q);
}

/**
 * Roman numeral of a chord in a key (docs/MUSIC_THEORY.md, section 4):
 * uppercase for major, lowercase for minor, ° diminished, ø half-diminished, + augmented.
 */
export function romanNumeral(chord: Chord, key: Key): string {
  const interval = mod12(chord.root - key.tonic);
  const scale = key.mode === 'major' ? MAJOR_SCALE : NATURAL_MINOR_SCALE;
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

  let base: string;
  const degree = (scale as readonly number[]).indexOf(interval);
  if (degree >= 0) {
    base = numerals[degree];
  } else {
    // Chromatic root: name it as a lowered degree above, or raised degree below in minor.
    const below = (scale as readonly number[]).indexOf(mod12(interval - 1));
    const above = (scale as readonly number[]).indexOf(mod12(interval + 1));
    if (key.mode === 'major' && interval === 6) base = '♯IV';
    else if (key.mode === 'minor' && below >= 0 && [2, 5, 6].includes(below)) base = `♯${numerals[below]}`;
    else if (above >= 0) base = `♭${numerals[above]}`;
    else base = `♯${numerals[below]}`;
  }

  const q = chord.quality;
  if (q === 'dim' || q === 'dim7') return `${base.toLowerCase()}°`;
  if (q === 'm7b5') return `${base.toLowerCase()}ø`;
  if (q === 'aug') return `${base}+`;
  if (isMinorQuality(q)) return base.toLowerCase();
  return base;
}

/** Letter steps above the root and degree label for each interval (docs/MUSIC_THEORY.md, section 3). */
const INTERVAL_DEGREE: Readonly<Record<number, [number, string]>> = {
  0: [0, '1'],
  2: [1, '2'],
  3: [2, '♭3'],
  4: [2, '3'],
  5: [3, '4'],
  6: [4, '♭5'],
  7: [4, '5'],
  8: [4, '♯5'],
  9: [5, '6'],
  10: [6, '♭7'],
  11: [6, '7'],
  14: [1, '9'],
  17: [3, '11'],
  21: [5, '13'],
};

/**
 * The notes of a chord spelled from its root by degree (C dim7 = C E♭ G♭ B𝄫, F♯m7♭5 = F♯ A C E),
 * each with its degree label.
 */
export function chordTones(root: NoteName, quality: Quality): { note: NoteName; degree: string }[] {
  const rootPc = noteToPc(root);
  return QUALITY_INTERVALS[quality].map((iv) => {
    let [steps, degree] = INTERVAL_DEGREE[iv];
    if (quality === 'dim7' && iv === 9) [steps, degree] = [6, '𝄫7'];
    return { note: spellWithLetter(rootPc + iv, letterAt(root.letter, steps)), degree };
  });
}
