import { type ChordEvent, type Key, noteToPc, parseChord, parseNote } from '@/music';

export interface Song {
  id: string;
  title: string;
  artist: string;
  youtubeId: string;
  duration: number;
  /** Tempo of the tracked beat (an eighth note in compound meters). */
  bpm: number;
  beatsPerBar: number;
  /** For display: "4/4", "3/4", or "6/8" with tempo counted in dotted quarters. */
  meter: string;
  displayBpm: number;
  key: Key | null;
  beats: number[];
  downbeats: number[];
  timeline: ChordEvent[];
  /** Loudness envelope, 0..99 at waveRate points per second. */
  wave: number[];
  waveRate: number;
}

/** Fields shared by the engine output (server/engine/analyze.py) and the bundled compact form. */
export interface EngineCommon {
  duration: number;
  bpm: number;
  timeSignature: number;
  key: { tonic: string; mode: string } | null;
  beats: number[];
  downbeats: number[];
  wave?: { rate: number; values: number[] };
}

/** Full engine output, as stored in the analyses table. */
export interface EngineAnalysis extends EngineCommon {
  chords: { start: number; end: number; label: string }[];
}

export interface SongInfo {
  id: string;
  title: string;
  artist: string;
  youtubeId: string;
}

export function buildSong(info: SongInfo, a: EngineCommon, chords: { start: number; end: number; label: string }[]): Song {
  const tonic = a.key ? parseNote(a.key.tonic) : null;
  const beatsPerBar = a.timeSignature || 4;
  const compound = beatsPerBar > 3 && beatsPerBar % 3 === 0;
  return {
    ...info,
    duration: a.duration,
    bpm: a.bpm,
    beatsPerBar,
    meter: compound ? `${beatsPerBar}/8` : `${beatsPerBar}/4`,
    displayBpm: compound ? a.bpm / 3 : a.bpm,
    key: tonic && a.key ? { tonic: noteToPc(tonic), mode: a.key.mode === 'minor' ? 'minor' : 'major' } : null,
    beats: a.beats,
    downbeats: a.downbeats,
    wave: a.wave?.values ?? [],
    waveRate: a.wave?.rate ?? 10,
    timeline: chords.map((c) => ({ start: c.start, end: c.end, chord: parseChord(c.label) })),
  };
}

export function songFromAnalysis(info: SongInfo, a: EngineAnalysis): Song {
  return buildSong(info, a, a.chords);
}
