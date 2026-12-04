import { type Chord, type Quality, transposeChord } from './chords';
import type { ChordEvent } from './simplify';

/**
 * How hard a chord shape is to play on guitar in open position
 * (docs/MUSIC_THEORY.md, section 7). Lower is easier.
 */
const SHAPE_DIFFICULTY: Readonly<Record<string, number>> = {
  // Open major / minor
  '0:maj': 1, // C
  '9:maj': 1, // A
  '7:maj': 1, // G
  '4:maj': 1, // E
  '2:maj': 1, // D
  '9:min': 1, // Am
  '4:min': 1, // Em
  '2:min': 1, // Dm
  // Open sevenths, sus, add9
  '7:7': 1.5, // G7
  '0:7': 1.5, // C7
  '2:7': 1.5, // D7
  '9:7': 1.5, // A7
  '4:7': 1.5, // E7
  '9:min7': 1.5, // Am7
  '4:min7': 1.5, // Em7
  '2:min7': 1.5, // Dm7
  '0:maj7': 1.5, // Cmaj7
  '5:maj7': 1.5, // Fmaj7 (xx3210)
  '9:maj7': 1.5, // Amaj7
  '2:maj7': 1.5, // Dmaj7
  '4:maj7': 1.5, // Emaj7
  '7:maj7': 1.5, // Gmaj7
  '0:add9': 1.5, // Cadd9
  '2:sus2': 1.5,
  '2:sus4': 1.5,
  '9:sus2': 1.5,
  '9:sus4': 1.5,
  '4:sus4': 1.5,
  '11:7': 2, // B7 (x21202)
  // Common barre shapes that every player meets first
  '5:maj': 3, // F
  '11:min': 3, // Bm
  '6:min': 3, // F#m
};

const DEFAULT_BY_QUALITY: Partial<Record<Quality, number>> = {
  maj: 3.5,
  min: 3.5,
  '7': 3.5,
  min7: 3.5,
  maj7: 3.5,
  sus2: 3.5,
  sus4: 3.5,
  '5': 2, // power chords are movable two-finger shapes
};

export function shapeDifficulty(chord: Chord | null): number {
  if (!chord) return 0;
  const base = SHAPE_DIFFICULTY[`${chord.root}:${chord.quality}`] ?? DEFAULT_BY_QUALITY[chord.quality] ?? 4;
  // A slash bass usually needs an extra finger.
  return chord.bass === null ? base : base + 0.5;
}

export interface CapoSuggestion {
  capo: number;
  /** Duration-weighted average shape difficulty with this capo. */
  difficulty: number;
}

/**
 * Pick the capo fret that makes the song easiest to play.
 * With a capo on fret k, the shape you play is the sounding chord minus k semitones.
 */
export function suggestCapo(events: readonly ChordEvent[], maxCapo = 7): CapoSuggestion {
  const total = events.reduce((s, e) => s + (e.chord ? e.end - e.start : 0), 0);
  let best: CapoSuggestion = { capo: 0, difficulty: Number.POSITIVE_INFINITY };
  for (let capo = 0; capo <= maxCapo; capo++) {
    let cost = 0;
    for (const e of events) {
      if (!e.chord) continue;
      cost += (e.end - e.start) * shapeDifficulty(transposeChord(e.chord, -capo));
    }
    const difficulty = total > 0 ? cost / total : 0;
    if (difficulty < best.difficulty - 1e-9) best = { capo, difficulty };
  }
  return best;
}

/** Shapes to show when a capo is used. */
export function applyCapo(events: readonly ChordEvent[], capo: number): ChordEvent[] {
  return events.map((e) => ({ ...e, chord: e.chord && transposeChord(e.chord, -capo) }));
}
