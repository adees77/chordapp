import { type Chord, type ChordEvent, sameChord } from '@/music';

/** The n chords that sound longest, in order of first appearance: a one-line summary of a song. */
export function mainChords(events: readonly ChordEvent[], n = 4): Chord[] {
  const found: { chord: Chord; time: number; first: number }[] = [];
  events.forEach((e, i) => {
    if (!e.chord) return;
    const hit = found.find((f) => sameChord(f.chord, e.chord));
    if (hit) hit.time += e.end - e.start;
    else found.push({ chord: e.chord, time: e.end - e.start, first: i });
  });
  return found
    .sort((a, b) => b.time - a.time)
    .slice(0, n)
    .sort((a, b) => a.first - b.first)
    .map((f) => f.chord);
}
