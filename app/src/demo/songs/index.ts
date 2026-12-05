import { type EngineCommon, type Song, buildSong } from '@/song/model';

import circles from './circles.json';
import lucid from './lucid.json';
import perfect from './perfect.json';
import someone from './someone.json';
import vivalavida from './vivalavida.json';
import wonderwall from './wonderwall.json';

export type { Song };

/** Analysis as produced by server/engine in compact form (chords as [start, end, label]). */
interface RawSong extends EngineCommon {
  id: string;
  title: string;
  artist: string;
  youtubeId: string;
  chords: (number | string)[][];
}

function load(raw: RawSong): Song {
  const chords = raw.chords.map(([start, end, label]) => ({ start: start as number, end: end as number, label: label as string }));
  return buildSong({ id: raw.id, title: raw.title, artist: raw.artist, youtubeId: raw.youtubeId }, raw, chords);
}

export const SONGS: Song[] = [perfect, someone, wonderwall, vivalavida, lucid, circles].map((s) => load(s as RawSong));

export function getSong(id: string): Song | undefined {
  return SONGS.find((s) => s.id === id);
}
