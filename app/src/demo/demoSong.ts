import { type ChordEvent, type Key, parseChord } from '@/music';

/**
 * Hand-made analysis used to try the theory engine before the server exists.
 * Not a real song: a typical pop progression in E♭ with extended chords.
 */
const BEAT = 0.6; // 100 BPM

const BARS: string[] = [
  'Ebmaj7', 'Bb/D', 'Cm7', 'Abadd9',
  'Ebmaj7', 'Bbsus4', 'Cm9', 'Ab',
  'Fm7', 'Bb7', 'Gm7', 'Cm7',
  'Abmaj7', 'Bb', 'Eb', 'Eb',
];

export const demoKey: Key = { tonic: 3, mode: 'major' };
export const demoBeat = BEAT;

export const demoTimeline: ChordEvent[] = BARS.map((label, i) => ({
  start: i * 4 * BEAT,
  end: (i + 1) * 4 * BEAT,
  chord: parseChord(label),
}));
