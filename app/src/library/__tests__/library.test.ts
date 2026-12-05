import { SONGS } from '@/demo/songs';

import {
  EMPTY_LIBRARY,
  type LibraryEntry,
  RECENT_LIMIT,
  addRecent,
  clearRecent,
  entryFor,
  isSaved,
  parseLibrary,
  removeSaved,
  teaserChords,
  toggleSaved,
} from '../library';

const entry = (id: string, at = 0): LibraryEntry => ({ id, title: id, artist: '', keyLabel: null, chords: [], at });

describe('library', () => {
  test('toggleSaved adds newest first and removes on the second tap', () => {
    let lib = toggleSaved(EMPTY_LIBRARY, entry('a'));
    lib = toggleSaved(lib, entry('b'));
    expect(lib.saved.map((e) => e.id)).toEqual(['b', 'a']);
    expect(isSaved(lib, 'a')).toBe(true);
    lib = toggleSaved(lib, entry('a'));
    expect(lib.saved.map((e) => e.id)).toEqual(['b']);
    expect(removeSaved(lib, 'b').saved).toEqual([]);
  });

  test('addRecent moves a reopened song to the top, once, and caps the list', () => {
    let lib = EMPTY_LIBRARY;
    for (let i = 0; i < RECENT_LIMIT + 5; i++) lib = addRecent(lib, entry(`s${i}`, i));
    expect(lib.recent).toHaveLength(RECENT_LIMIT);
    lib = addRecent(lib, entry('s10', 99));
    expect(lib.recent[0]).toMatchObject({ id: 's10', at: 99 });
    expect(lib.recent.filter((e) => e.id === 's10')).toHaveLength(1);
    expect(clearRecent(lib).recent).toEqual([]);
  });

  test('addRecent refreshes a saved copy but keeps when it was saved', () => {
    let lib = toggleSaved(EMPTY_LIBRARY, entry('a', 1));
    lib = addRecent(lib, { ...entry('a', 5), title: 'New title' });
    expect(lib.saved[0]).toMatchObject({ title: 'New title', at: 1 });
  });

  test('parseLibrary survives bad data', () => {
    expect(parseLibrary(null)).toEqual(EMPTY_LIBRARY);
    expect(parseLibrary('not json')).toEqual(EMPTY_LIBRARY);
    expect(parseLibrary(JSON.stringify({ saved: [entry('a'), { nope: 1 }, null], recent: 'x' }))).toEqual({
      saved: [entry('a')],
      recent: [],
    });
  });

  test('entryFor a bundled song', () => {
    const song = SONGS[0];
    const e = entryFor(song, 7);
    expect(e).toMatchObject({ id: song.id, title: song.title, at: 7 });
    expect(e.chords).toEqual(teaserChords(song));
    expect(e.chords.length).toBeGreaterThan(0);
    expect(new Set(e.chords).size).toBe(e.chords.length);
  });
});
