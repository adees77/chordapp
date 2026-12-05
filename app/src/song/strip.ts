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

/** Seconds the strip takes to slide one card over; it arrives exactly when the next chord starts. */
export const GLIDE_SECONDS = 0.45;

const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

/**
 * Where the strip stands at t, in cards: k means card k is centred. The current card stays
 * centred while its chord plays; shortly before the next chord the strip eases over, so the next
 * card arrives in the centre exactly when its chord starts (no jump, no catching up afterwards).
 */
export function stripPosition(items: StripItem[], t: number): number {
  if (items.length === 0) return 0;
  const i = stripIndexAt(items, t);
  const from = i < 0 ? Math.min(0, items[0].start - GLIDE_SECONDS) : items[i].start;
  const next = i + 1 < items.length ? items[i + 1].start : Number.POSITIVE_INFINITY;
  const glide = Math.min(GLIDE_SECONDS, 0.6 * (next - from));
  const u = glide > 0 ? (t - (next - glide)) / glide : 1;
  if (u <= 0) return i;
  return i + easeInOut(Math.min(u, 1));
}
