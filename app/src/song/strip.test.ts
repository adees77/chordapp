import { parseChord } from '@/music';

import { GLIDE_SECONDS, stripIndexAt, stripItems, stripPosition } from './strip';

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

test('strip position: current card holds the centre, next one eases in and lands on its start', () => {
  const items = stripItems([ev(2, 4, 'C'), ev(4, 5, 'G'), ev(6, 10, 'Am')]);
  expect(stripPosition(items, 0)).toBe(-1); // before the first chord
  expect(stripPosition(items, 2)).toBe(0); // C starts: centred
  expect(stripPosition(items, 3)).toBe(0); // C plays: stays centred
  expect(stripPosition(items, 4 - GLIDE_SECONDS / 2)).toBeCloseTo(0.5); // half way, eased
  expect(stripPosition(items, 4)).toBe(1); // G starts: centred
  expect(stripPosition(items, 6)).toBe(2); // gap keeps G until Am
  expect(stripPosition(items, 12)).toBe(2); // after the end
  // the glide starts slowly and never goes backwards
  expect(stripPosition(items, 4 - GLIDE_SECONDS * 0.9)).toBeLessThan(0.01);
  const ps = Array.from({ length: 300 }, (_, k) => stripPosition(items, k * 0.04));
  expect(ps.every((p, k) => k === 0 || p >= ps[k - 1])).toBe(true);
});

test('strip position: very short chords glide over most of their length', () => {
  const items = stripItems([ev(0, 0.3, 'C'), ev(0.3, 0.6, 'G'), ev(0.6, 2, 'Am')]);
  expect(stripPosition(items, 0.3)).toBe(1);
  expect(stripPosition(items, 0.6)).toBe(2);
  expect(stripPosition(items, 0.45)).toBeGreaterThan(1);
});
