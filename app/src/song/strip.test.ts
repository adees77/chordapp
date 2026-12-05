import { parseChord } from '@/music';

import { stripIndexAt, stripItems, stripPosition } from './strip';

const ev = (start: number, end: number, label: string | null) => ({ start, end, chord: label ? parseChord(label) : null });

test('merges repeats and drops gaps', () => {
  const items = stripItems([ev(0, 1, null), ev(1, 2, 'C'), ev(2, 3, 'C'), ev(3, 4, null), ev(4, 5, 'G'), ev(5, 6, 'C')]);
  expect(items.map((i) => [i.start, i.end])).toEqual([
    [1, 3],
    [4, 5],
    [5, 6],
  ]);
});

test('current chord index', () => {
  const items = stripItems([ev(1, 3, 'C'), ev(4, 5, 'G'), ev(5, 6, 'Am')]);
  expect(stripIndexAt(items, 0)).toBe(-1);
  expect(stripIndexAt(items, 1)).toBe(0);
  expect(stripIndexAt(items, 3.5)).toBe(0); // gap keeps the last chord
  expect(stripIndexAt(items, 4.2)).toBe(1);
  expect(stripIndexAt(items, 99)).toBe(2);
  expect(stripIndexAt([], 1)).toBe(-1);
});

test('strip position moves continuously and centres each chord as it starts', () => {
  const items = stripItems([ev(2, 4, 'C'), ev(4, 5, 'G'), ev(6, 10, 'Am')]);
  expect(stripPosition(items, 0)).toBe(-1); // first card on its way in
  expect(stripPosition(items, 1)).toBe(-0.5);
  expect(stripPosition(items, 2)).toBe(0); // C starts: centred
  expect(stripPosition(items, 3)).toBe(0.5);
  expect(stripPosition(items, 4)).toBe(1); // G starts
  expect(stripPosition(items, 5)).toBe(1.5); // gap: G keeps sliding until Am at 6
  expect(stripPosition(items, 6)).toBe(2);
  expect(stripPosition(items, 12)).toBe(3); // after the end
  // never goes backwards
  const ts = Array.from({ length: 200 }, (_, k) => k * 0.06);
  const ps = ts.map((t) => stripPosition(items, t));
  expect(ps.every((p, k) => k === 0 || p >= ps[k - 1])).toBe(true);
});
