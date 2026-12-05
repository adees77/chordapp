import { type Quality, QUALITY_INTERVALS, parseChord, requiredTones, suggestFingers, ukuleleVoicings } from '..';
import { UKULELE_TUNING } from '../ukulele';

const first = (name: string) => ukuleleVoicings(parseChord(name)!)[0].frets.join('');

const QUALITIES: Quality[] = [
  'maj', 'min', '7', 'maj7', 'min7', 'sus2', 'sus4', '7sus4', 'add9',
  '6', 'min6', '9', 'maj9', 'min9', 'dim', 'dim7', 'm7b5', 'aug', '5',
];

describe('ukulele voicings', () => {
  test('the shapes every ukulele player learns first', () => {
    expect(first('C')).toBe('0003');
    expect(first('Am')).toBe('2000');
    expect(first('F')).toBe('2010');
    expect(first('G')).toBe('0232');
    expect(first('Dm')).toBe('2210');
    expect(first('Em')).toBe('0432');
    expect(first('E7')).toBe('1202');
    expect(first('D')).toBe('2220');
    expect(first('A')).toBe('2100');
    expect(first('C7')).toBe('0001');
    expect(first('G7')).toBe('0212');
    expect(first('A7')).toBe('0100');
    expect(first('Bb')).toBe('3211');
  });

  test('B flat is a barre on the first fret', () => {
    expect(ukuleleVoicings(parseChord('Bb')!)[0].barre).toEqual({ fret: 1, from: 2, to: 3 });
  });

  test.each(QUALITIES)('every root has correct, playable %s shapes', (quality) => {
    for (let root = 0; root < 12; root++) {
      const vs = ukuleleVoicings({ root, quality, bass: null });
      expect(vs.length).toBeGreaterThan(1);
      for (const v of vs) {
        expect(v.frets).toHaveLength(4);
        const pcs = v.frets.map((f, s) => (UKULELE_TUNING[s] + f!) % 12);
        const allowed = QUALITY_INTERVALS[quality].map((iv) => (root + iv) % 12);
        expect(pcs.every((pc) => allowed.includes(pc))).toBe(true);
        expect(requiredTones(root, quality).every((pc) => pcs.includes(pc))).toBe(true);
        const pressed = v.frets.filter((f): f is number => !!f);
        if (pressed.length) expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThanOrEqual(4);
        // Every pressed string gets a finger.
        const fingers = suggestFingers(v);
        v.frets.forEach((f, s) => f && expect(fingers[s]).not.toBeNull());
        // The diagram window shows every pressed fret (5 frets at most).
        if (pressed.length) expect(Math.max(...pressed) - v.baseFret).toBeLessThan(5);
      }
    }
  });
});
