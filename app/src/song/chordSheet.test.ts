import { parseChord } from '@/music';

import { chordSheet } from './chordSheet';
import type { BeatCell } from './useChart';

const bar = (...labels: string[]): BeatCell[] =>
  labels.map((l, i) => ({ time: i, chord: l === '-' ? null : parseChord(l), change: false }));

const info = {
  title: 'Song',
  artist: 'Band',
  youtubeId: 'abc',
  soundingKey: { tonic: 7, mode: 'major' as const },
  shapeKey: { tonic: 7, mode: 'major' as const },
  capo: 0,
  meter: '4/4',
};

describe('chordSheet', () => {
  test('bars four to a line, changes inside a bar, repeats folded, silence trimmed', () => {
    const loop = [bar('G', 'G', 'G', 'G'), bar('D', 'D', 'D', 'D'), bar('Em', 'Em', 'C', 'C'), bar('C', 'C', 'C', 'C')];
    const bars = [bar('-', '-', '-', '-'), ...loop, ...loop, bar('G', 'G', 'G', 'G'), bar('-', '-', '-', '-')];
    expect(chordSheet(info, bars)).toBe(
      [
        'Song - Band',
        'Key: G · Time: 4/4',
        '',
        '| G    | D    | Em C | C    |  x2',
        '| G    |',
        '',
        'https://youtu.be/abc',
      ].join('\n'),
    );
  });

  test('a capo is named with the key of the shapes; ASCII accidentals', () => {
    const text = chordSheet(
      { ...info, soundingKey: { tonic: 3, mode: 'major' }, shapeKey: { tonic: 0, mode: 'major' }, capo: 3 },
      [bar('C', 'C', 'Bb', 'Bb')],
    );
    expect(text).toContain('Key: Eb · Time: 4/4 · Capo 3 (shapes in C)');
    expect(text).toContain('| C Bb |');
  });
});
