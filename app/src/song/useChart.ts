import { useMemo } from 'react';

import type { Song } from '@/demo/songs';
import {
  type Chord,
  type ChordEvent,
  type Difficulty,
  type Key,
  applyCapo,
  sameChord,
  simplifyTimeline,
  suggestCapo,
  transposeKey,
  transposeTimeline,
} from '@/music';

export interface ChartSettings {
  level: Difficulty;
  transpose: number;
  /** null = use the suggested capo on Easy, 0 elsewhere. */
  capo: number | null;
}

export interface BeatCell {
  time: number;
  chord: Chord | null;
  /** True when the chord differs from the previous beat (show its name). */
  change: boolean;
}

export interface Chart {
  /** Key the music sounds in after transposition. */
  soundingKey: Key | null;
  /** Key of the shapes you play (sounding key minus capo). */
  shapeKey: Key | null;
  capo: number;
  suggestedCapo: number;
  /** Chords as they sound (level and key change applied, before the capo). */
  sounding: ChordEvent[];
  /** Chord shapes to play, on the song timeline. */
  shapes: ChordEvent[];
  /** Distinct shapes in order of first appearance. */
  palette: Chord[];
  /** Bars of beat cells for the grid view. */
  bars: BeatCell[][];
}

export function useChart(song: Song, settings: ChartSettings): Chart {
  return useMemo(() => {
    const { level, transpose } = settings;
    const soundingKey = song.key ? transposeKey(song.key, transpose) : null;
    const beat = song.bpm > 0 ? 60 / song.bpm : 0.5;
    const sounding = simplifyTimeline(transposeTimeline(song.timeline, transpose), level, {
      key: soundingKey,
      beatDuration: beat,
    });
    const suggestedCapo = suggestCapo(sounding).capo;
    const capo = settings.capo ?? (level === 'easy' ? suggestedCapo : 0);
    const shapes = applyCapo(sounding, capo);
    const shapeKey = soundingKey ? transposeKey(soundingKey, -capo) : null;

    const palette: Chord[] = [];
    for (const e of shapes) {
      if (e.chord && !palette.some((c) => sameChord(c, e.chord))) palette.push(e.chord);
    }

    return { soundingKey, shapeKey, capo, suggestedCapo, sounding, shapes, palette, bars: buildBars(song, shapes) };
  }, [song, settings]);
}

function chordAt(events: ChordEvent[], t: number): Chord | null {
  // Events are sorted; a linear scan is fine for a few hundred beats.
  for (const e of events) {
    if (t >= e.start && t < e.end) return e.chord;
  }
  return null;
}

function buildBars(song: Song, shapes: ChordEvent[]): BeatCell[][] {
  const bars: BeatCell[][] = [];
  const firstDownbeat = song.downbeats[0] ?? song.beats[0] ?? 0;
  const beats = song.beats.filter((b) => b >= firstDownbeat - 1e-3);
  let prev: Chord | null | undefined;
  for (let i = 0; i < beats.length; i += song.beatsPerBar) {
    const bar = beats.slice(i, i + song.beatsPerBar).map((time) => {
      const chord = chordAt(shapes, time + 0.05);
      const change = prev === undefined || !sameChord(prev, chord);
      prev = chord;
      return { time, chord, change };
    });
    bars.push(bar);
  }
  return bars;
}

/** Index of the event that contains t (or -1). Binary search on start times. */
export function eventIndexAt(events: ChordEvent[], t: number): number {
  let lo = 0;
  let hi = events.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (t < events[mid].start) hi = mid - 1;
    else if (t >= events[mid].end) lo = mid + 1;
    else return mid;
  }
  return -1;
}
