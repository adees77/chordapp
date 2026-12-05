import { type Chord, type Quality, QUALITY_INTERVALS, sameChord, transposeChord } from './chords';
import { type Key, MAJOR_SCALE, NATURAL_MINOR_SCALE } from './keys';
import { mod12 } from './notes';

export type Difficulty = 'easy' | 'medium' | 'hard';

/** A chord on the song timeline (seconds). chord = null means "no chord". */
export interface ChordEvent {
  start: number;
  end: number;
  chord: Chord | null;
}

const EASY_MAP: Readonly<Record<Quality, 'maj' | 'min' | 'power'>> = {
  maj: 'maj',
  aug: 'maj',
  sus2: 'maj',
  sus4: 'maj',
  '7': 'maj',
  maj7: 'maj',
  '6': 'maj',
  add9: 'maj',
  '9': 'maj',
  maj9: 'maj',
  '7sus4': 'maj',
  '11': 'maj',
  '13': 'maj',
  min: 'min',
  min7: 'min',
  min6: 'min',
  min9: 'min',
  min11: 'min',
  minmaj7: 'min',
  m7b5: 'min',
  dim: 'min',
  dim7: 'min',
  '5': 'power',
};

const MEDIUM_MAP: Readonly<Record<Quality, Quality>> = {
  maj: 'maj',
  min: 'min',
  '7': '7',
  maj7: 'maj7',
  min7: 'min7',
  sus2: 'sus2',
  sus4: 'sus4',
  dim: 'dim',
  m7b5: 'm7b5',
  dim7: 'dim',
  aug: 'maj',
  '6': 'maj',
  add9: 'maj',
  min6: 'min',
  minmaj7: 'min',
  '9': '7',
  '11': '7',
  '13': '7',
  maj9: 'maj7',
  min9: 'min7',
  min11: 'min7',
  '7sus4': 'sus4',
  '5': '5',
};

/** Power chords (C5) have no third: pick major or minor from the key, major by default. */
function resolvePower(root: number, key?: Key | null): 'maj' | 'min' {
  if (!key) return 'maj';
  const scale = (key.mode === 'major' ? MAJOR_SCALE : NATURAL_MINOR_SCALE) as readonly number[];
  const iv = mod12(root - key.tonic);
  if (!scale.includes(iv)) return 'maj';
  const minorThird = scale.includes(mod12(iv + 3));
  const majorThird = scale.includes(mod12(iv + 4));
  return minorThird && !majorThird ? 'min' : 'maj';
}

/** Simplify one chord to the vocabulary of a difficulty level (docs/MUSIC_THEORY.md, section 8). */
export function simplifyChord(chord: Chord | null, level: Difficulty, key?: Key | null): Chord | null {
  if (!chord || level === 'hard') return chord;

  if (level === 'easy') {
    const target = EASY_MAP[chord.quality];
    const quality = target === 'power' ? resolvePower(chord.root, key) : target;
    return { root: chord.root, quality, bass: null };
  }

  let quality = MEDIUM_MAP[chord.quality];
  if (quality === '5') quality = resolvePower(chord.root, key);
  let bass = chord.bass;
  if (bass !== null) {
    const iv = mod12(bass - chord.root);
    const tones = QUALITY_INTERVALS[quality].slice(1, 3).map(mod12); // 3rd and 5th
    if (!tones.includes(iv)) bass = null;
  }
  return { root: chord.root, quality, bass };
}

/** Merge neighbours with the same chord. */
export function mergeEqual(events: readonly ChordEvent[]): ChordEvent[] {
  const out: ChordEvent[] = [];
  for (const e of events) {
    const last = out[out.length - 1];
    if (last && sameChord(last.chord, e.chord) && Math.abs(last.end - e.start) < 1e-6) {
      last.end = e.end;
    } else {
      out.push({ ...e });
    }
  }
  return out;
}

/** Fold events shorter than minDuration into the previous event (or the next one at the start). */
export function mergeShort(events: readonly ChordEvent[], minDuration: number): ChordEvent[] {
  const out: ChordEvent[] = [];
  let carryStart: number | null = null; // short events at the very start
  for (const e of events) {
    if (e.end - e.start < minDuration - 1e-9) {
      if (out.length > 0) out[out.length - 1].end = e.end;
      else carryStart ??= e.start;
      continue;
    }
    out.push({ ...e, start: carryStart ?? e.start });
    carryStart = null;
  }
  if (out.length === 0) return mergeEqual(events);
  return mergeEqual(out);
}

export interface SimplifyOptions {
  key?: Key | null;
  /** Length of one beat in seconds; chords shorter than half of it are merged. */
  beatDuration?: number;
}

/** Produce the chart for a difficulty level from the full ("hard") analysis. */
export function simplifyTimeline(
  events: readonly ChordEvent[],
  level: Difficulty,
  opts: SimplifyOptions = {},
): ChordEvent[] {
  const mapped = events.map((e) => ({ ...e, chord: simplifyChord(e.chord, level, opts.key) }));
  const merged = mergeEqual(mapped);
  if (level === 'hard' || !opts.beatDuration) return merged;
  // Half a beat, not a whole one: the engine already snaps chords to beats, and a one-beat chord
  // (the G in a Bm-Bm-Bm-G loop) is often a little shorter than the average beat 60/bpm.
  return mergeShort(merged, opts.beatDuration / 2);
}

export function transposeTimeline(events: readonly ChordEvent[], semitones: number): ChordEvent[] {
  return events.map((e) => ({ ...e, chord: e.chord && transposeChord(e.chord, semitones) }));
}
