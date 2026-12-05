import { formatChord, parseChord } from '@/music';

import { mainChords } from './summary';

const ev = (start: number, end: number, label: string | null) => ({ start, end, chord: label ? parseChord(label) : null });

test('longest chords, in order of first appearance', () => {
  const events = [ev(0, 1, null), ev(1, 2, 'D'), ev(2, 5, 'Bm'), ev(5, 6, 'G'), ev(6, 9, 'Bm'), ev(9, 9.5, 'A'), ev(9.5, 11, 'G')];
  expect(mainChords(events, 2).map((c) => formatChord(c))).toEqual(['Bm', 'G']);
  expect(mainChords(events).map((c) => formatChord(c))).toEqual(['D', 'Bm', 'G', 'A']);
});
