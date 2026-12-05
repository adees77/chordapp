import type { Song } from '@/song/model';
import { formatChord, formatKey } from '@/music';

/** What the Saved tab needs to list a song without loading its chart. */
export interface LibraryEntry {
  /** Route id: a bundled song's id or a YouTube video id. */
  id: string;
  title: string;
  artist: string;
  keyLabel: string | null;
  /** First few distinct chords, as a teaser. */
  chords: string[];
  /** When it was saved (saved list) or last opened (recent list), ms since epoch. */
  at: number;
}

export interface Library {
  saved: LibraryEntry[];
  recent: LibraryEntry[];
}

export const EMPTY_LIBRARY: Library = { saved: [], recent: [] };
export const RECENT_LIMIT = 30;

/** First `n` distinct chord names of a song, in the order they are played. */
export function teaserChords(song: Song, n = 4): string[] {
  const names: string[] = [];
  for (const e of song.timeline) {
    if (!e.chord) continue;
    const name = formatChord(e.chord, { key: song.key });
    if (!names.includes(name)) names.push(name);
    if (names.length === n) break;
  }
  return names;
}

export function entryFor(song: Song, at: number): LibraryEntry {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    keyLabel: song.key ? formatKey(song.key) : null,
    chords: teaserChords(song),
    at,
  };
}

export const isSaved = (lib: Library, id: string) => lib.saved.some((e) => e.id === id);

/** Saves a song (newest first) or removes it when already saved. */
export function toggleSaved(lib: Library, entry: LibraryEntry): Library {
  if (isSaved(lib, entry.id)) return { ...lib, saved: lib.saved.filter((e) => e.id !== entry.id) };
  return { ...lib, saved: [entry, ...lib.saved] };
}

export function removeSaved(lib: Library, id: string): Library {
  return { ...lib, saved: lib.saved.filter((e) => e.id !== id) };
}

/** Puts a song at the top of the recent list (once), keeping the newest RECENT_LIMIT. */
export function addRecent(lib: Library, entry: LibraryEntry): Library {
  const recent = [entry, ...lib.recent.filter((e) => e.id !== entry.id)].slice(0, RECENT_LIMIT);
  // A saved song's title or chords may have changed (re-analysed): keep its saved copy fresh.
  const saved = lib.saved.map((e) => (e.id === entry.id ? { ...entry, at: e.at } : e));
  return { saved, recent };
}

export function clearRecent(lib: Library): Library {
  return { ...lib, recent: [] };
}

/** Reads stored JSON, dropping anything malformed instead of failing. */
export function parseLibrary(json: string | null): Library {
  if (!json) return EMPTY_LIBRARY;
  try {
    const raw = JSON.parse(json) as Partial<Library>;
    const ok = (e: unknown): e is LibraryEntry =>
      !!e && typeof e === 'object' && typeof (e as LibraryEntry).id === 'string' && typeof (e as LibraryEntry).title === 'string';
    const list = (x: unknown) => (Array.isArray(x) ? x.filter(ok).map((e) => ({ ...e, chords: Array.isArray(e.chords) ? e.chords : [] })) : []);
    return { saved: list(raw.saved), recent: list(raw.recent).slice(0, RECENT_LIMIT) };
  } catch {
    return EMPTY_LIBRARY;
  }
}
