import { type Quality, QUALITY_INTERVALS, guitarVoicings, parseChord, requiredTones, voicingPitchClasses } from '..';

import { hasGuitarShapes, suggestFingers } from '../voicings';

const SHAPED: Quality[] = [
  'maj', 'min', '7', 'maj7', 'min7', 'sus2', 'sus4', '7sus4', 'add9',
  '6', 'min6', '9', 'maj9', 'min9', 'dim', 'dim7', 'm7b5', 'aug', '5',
];

describe('guitar voicings', () => {
  test.each(SHAPED)('every root has a correct %s voicing', (quality) => {
    for (let root = 0; root < 12; root++) {
      const voicings = guitarVoicings({ root, quality, bass: null });
      expect(voicings.length).toBeGreaterThan(0);
      for (const v of voicings) {
        const { pcs, bass } = voicingPitchClasses(v.frets);
        const allowed = QUALITY_INTERVALS[quality].map((iv) => (root + iv) % 12);
        // Every sounding note belongs to the chord, the required tones are all there, root in the bass.
        expect(pcs.every((pc) => allowed.includes(pc))).toBe(true);
        expect(requiredTones(root, quality).every((pc) => pcs.includes(pc))).toBe(true);
        expect(bass).toBe(root);
        // Playable: at most a 4-fret stretch outside the barre.
        const pressed = v.frets.filter((f): f is number => f !== null && f > 0);
        if (pressed.length) expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThanOrEqual(4);
        // Four fingers are enough: the barre counts as one.
        const held = v.frets.filter((f, s) => f !== null && f > 0 && !(v.barre && f === v.barre.fret && s >= v.barre.from && s <= v.barre.to));
        expect(held.length + (v.barre ? 1 : 0)).toBeLessThanOrEqual(4);
        // A barre never lies across a muted string.
        if (v.barre) for (let s = v.barre.from; s <= v.barre.to; s++) expect(v.frets[s]).not.toBeNull();
      }
    }
  });

  test('open shapes come first', () => {
    expect(guitarVoicings(parseChord('C')!)[0].frets).toEqual([null, 3, 2, 0, 1, 0]);
    expect(guitarVoicings(parseChord('Am')!)[0].frets).toEqual([null, 0, 2, 2, 1, 0]);
    expect(guitarVoicings(parseChord('G')!)[0].frets).toEqual([3, 2, 0, 0, 0, 3]);
    expect(guitarVoicings(parseChord('E')!)[0].frets).toEqual([0, 2, 2, 1, 0, 0]);
  });

  test('F and Bm are barre chords at the first and second fret', () => {
    const f = guitarVoicings(parseChord('F')!)[0];
    expect(f.frets).toEqual([1, 3, 3, 2, 1, 1]);
    expect(f.barre).toEqual({ fret: 1, from: 0, to: 5 });
    const bm = guitarVoicings(parseChord('Bm')!)[0];
    expect(bm.frets).toEqual([null, 2, 4, 4, 3, 2]);
  });

  test.each(SHAPED)('%s has shapes of its own', (quality) => {
    expect(hasGuitarShapes(quality)).toBe(true);
  });

  test('extended chords fall back to a playable shape', () => {
    expect(guitarVoicings(parseChord('G13')!)[0].frets).toEqual([3, 2, 0, 0, 0, 1]); // G7
  });
});

describe('suggestFingers', () => {
  it('numbers open shapes from the lowest fret', () => {
    expect(suggestFingers({ frets: [null, 3, 2, 0, 1, 0], baseFret: 1 })).toEqual([null, 3, 2, null, 1, null]); // C
    expect(suggestFingers({ frets: [3, 2, 0, 0, 0, 3], baseFret: 1 })).toEqual([2, 1, null, null, null, 3]); // G
  });
  it('gives a barre the index finger', () => {
    const f = suggestFingers({ frets: [1, 3, 3, 2, 1, 1], baseFret: 1, barre: { fret: 1, from: 0, to: 5 } }); // F
    expect(f).toEqual([1, 3, 4, 2, 1, 1]);
  });
});
