import { type Chord, type ChordEvent, sameChord } from '@/music';

export interface StripItem {
  start: number;
  end: number;
  chord: Chord;
}

/** Chords in the order you play them: no-chord gaps dropped, repeats of the same chord merged. */
export function stripItems(events: ChordEvent[]): StripItem[] {
  const out: StripItem[] = [];
  for (const e of events) {
    if (!e.chord) continue;
    const last = out[out.length - 1];
    if (last && sameChord(last.chord, e.chord)) last.end = e.end;
    else out.push({ start: e.start, end: e.end, chord: e.chord });
  }
  return out;
}

/** The chord being played at t: the last one that has started (a gap keeps the previous one). -1 before the first. */
export function stripIndexAt(items: StripItem[], t: number): number {
  let lo = 0;
  let hi = items.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid].start <= t) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}
