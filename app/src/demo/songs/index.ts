import { type ChordEvent, type Key, parseChord, parseNote, noteToPc } from '@/music';

import circles from './circles.json';
import lucid from './lucid.json';
import perfect from './perfect.json';
import someone from './someone.json';
import vivalavida from './vivalavida.json';
import wonderwall from './wonderwall.json';

/** Analysis as produced by server/engine (compact form), bundled until the backend exists. */
interface RawSong {
  id: string;
  title: string;
  artist: string;
  youtubeId: string;
  duration: number;
  bpm: number;
  timeSignature: number;
  key: { tonic: string; mode: string } | null;
  beats: number[];
  downbeats: number[];
  chords: (number | string)[][];
  wave?: { rate: number; values: number[] };
}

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

function load(raw: RawSong): Song {
  const tonic = raw.key ? parseNote(raw.key.tonic) : null;
  const beatsPerBar = raw.timeSignature || 4;
  const compound = beatsPerBar > 3 && beatsPerBar % 3 === 0;
  return {
    id: raw.id,
    title: raw.title,
    artist: raw.artist,
    youtubeId: raw.youtubeId,
    duration: raw.duration,
    bpm: raw.bpm,
    beatsPerBar,
    meter: compound ? `${beatsPerBar}/8` : `${beatsPerBar}/4`,
    displayBpm: compound ? raw.bpm / 3 : raw.bpm,
    key: tonic && raw.key ? { tonic: noteToPc(tonic), mode: raw.key.mode === 'minor' ? 'minor' : 'major' } : null,
    beats: raw.beats,
    downbeats: raw.downbeats,
    wave: raw.wave?.values ?? [],
    waveRate: raw.wave?.rate ?? 10,
    timeline: raw.chords.map(([start, end, label]) => ({
      start: start as number,
      end: end as number,
      chord: parseChord(label as string),
    })),
  };
}

export const SONGS: Song[] = [perfect, someone, wonderwall, vivalavida, lucid, circles].map((s) => load(s as RawSong));

export function getSong(id: string): Song | undefined {
  return SONGS.find((s) => s.id === id);
}
